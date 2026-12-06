"""Yerel mod servisinin bellek ölçümü (docs/MEMORY-PERFORMANCE-AUDIT.md). Tekrarlanabilir, geçici workspace kullanır.

Kullanım:  .venv/Scripts/python perf/measure_backend.py [etiket]
Ölçüt: servis sürecinin (venv başlatıcısı + Python çocuğu) özel belleği, Windows PrivatePageCount toplamı (MB).
Senaryolar: boşta · 200 WS bağlan/doğrula/kopar · 5 derle+çalıştır (GPU penceresi 3 sn açılır) ·
kimlik doğrulama ÖNCESİ 8 eşzamanlı WS bağlantısında 15 MB'lık ilk mesaj (yerel başka bir sürecin yapabileceği).
"""
import asyncio
import json
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx
import websockets

ROOT = Path(__file__).resolve().parents[1]
PORT = 8791
BASE = f"http://127.0.0.1:{PORT}"
ORIGIN = {"Origin": BASE}
VERBOSE = "--ayrinti" in sys.argv


def tree_private_mb(root_pid: int) -> float:
    ps = f"""
$all = Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,PrivatePageCount
$ids = New-Object System.Collections.Generic.HashSet[int]; [void]$ids.Add({root_pid})
do {{ $n = $ids.Count; foreach ($p in $all) {{ if ($ids.Contains([int]$p.ParentProcessId)) {{ [void]$ids.Add([int]$p.ProcessId) }} }} }} while ($ids.Count -ne $n)
$sum = 0; foreach ($p in $all) {{ if ($ids.Contains([int]$p.ProcessId)) {{ $sum += [int64]$p.PrivatePageCount }} }}
[int64]($sum / 1KB)"""
    out = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True).stdout.strip()
    return round(int(out) / 1024, 1)


async def ws_cycle(token: str, project: str) -> None:
    async with websockets.connect(f"ws://127.0.0.1:{PORT}/ws?project={project}", origin=BASE) as ws:
        await ws.send(json.dumps({"type": "auth", "token": token}))
        await ws.recv()


async def big_preauth(n: int, size: int) -> list[str]:
    async def one():
        try:
            async with websockets.connect(f"ws://127.0.0.1:{PORT}/ws", origin=BASE, max_size=None) as ws:
                await ws.send("x" * size)
                await asyncio.wait_for(ws.recv(), 10)
                return "yanıt"
        except Exception as e:  # sunucu kapatırsa / reddederse
            return type(e).__name__
    return await asyncio.gather(*(one() for _ in range(n)))


def main() -> int:
    label = sys.argv[1] if len(sys.argv) > 1 else "olcum"
    ws_dir = Path(tempfile.mkdtemp(prefix="oglide-perf-ws-"))
    proc = subprocess.Popen([str(ROOT / ".venv/Scripts/python"), "-m", "backend", "--port", str(PORT), "--workspace", str(ws_dir)],
                            cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8")
    token = None
    for line in proc.stdout:
        if m := re.search(r"#token=([A-Za-z0-9_\-]+)", line):
            token = m.group(1)
            break
    assert token, "token okunamadı"
    import threading
    server_log: list[str] = []
    threading.Thread(target=lambda: [server_log.append(line) for line in proc.stdout], daemon=True).start()
    h = {"Authorization": f"Bearer {token}", **ORIGIN}
    c = httpx.Client(base_url=BASE, headers=h, timeout=120)
    for _ in range(50):
        try:
            c.get("/api/health"); break
        except httpx.HTTPError:
            time.sleep(0.2)
    try:
        return _scenarios(c, proc, token, label)
    except Exception:
        print("SERVIS GUNLUGU (son 30 satir):\n" + "".join(server_log[-30:]), flush=True)
        raise
    finally:
        c.close()
        subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True)


def _scenarios(c: httpx.Client, proc: subprocess.Popen, token: str, label: str) -> int:
    rows = []

    def sample(step: str, **extra):
        time.sleep(1.5)
        row = {"adim": step, "servisMB": tree_private_mb(proc.pid), **extra}
        rows.append(row)
        print(json.dumps(row, ensure_ascii=False), flush=True)

    sample("1 boşta")
    c.post("/api/projects", json={"name": "perf", "profile": "legacy"}).raise_for_status()
    t = time.time()
    for _ in range(200):
        asyncio.run(ws_cycle(token, "perf"))
    sample("2 200 WS bağlan/kopar", sure_sn=round(time.time() - t, 1))

    for _ in range(5):
        _job(c, token, "/api/projects/perf/build", {})
        _job(c, token, "/api/projects/perf/run", {"timeout_s": 3})  # başlangıç şablonu kare sınırını okumaz: Job Object 3 sn sonra sonlandırır
    sample("3 5 derle+çalıştır")

    peak = 0.0
    async def big():
        task = asyncio.create_task(big_preauth(8, 15 * 1024 * 1024))
        nonlocal peak
        while not task.done():
            peak = max(peak, await asyncio.to_thread(tree_private_mb, proc.pid))
            await asyncio.sleep(0.3)
        return await task
    results = asyncio.run(big())
    sample("4 kimlik öncesi 8×15 MB WS mesajı sonrası", tepeMB=peak, sonuc=sorted(set(results)))

    print("TABLO " + label + " " + json.dumps(rows, ensure_ascii=False))
    return 0


def _job(c: httpx.Client, token: str, path: str, body: dict) -> dict:
    """İşi başlatır ve aynı WS bağlantısında job.exited olayını bekler (sorgu döngüsü yok)."""
    async def go():
        async with websockets.connect(f"ws://127.0.0.1:{PORT}/ws?project=perf", origin=BASE, max_size=None) as ws:
            await ws.send(json.dumps({"type": "auth", "token": token}))
            await ws.recv()  # ready
            c.post(path, json=body).raise_for_status()
            while True:
                ev = json.loads(await asyncio.wait_for(ws.recv(), 120))
                if VERBOSE:
                    print("  olay:", ev.get("type"), ev.get("kind", ""), str(ev.get("data", ""))[:80].strip(), flush=True)
                if ev.get("type") == "job.exited":
                    return ev
    return asyncio.run(go())


if __name__ == "__main__":
    sys.exit(main())
