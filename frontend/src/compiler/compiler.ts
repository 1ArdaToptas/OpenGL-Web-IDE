// Tarayıcıda C/C++ → WebAssembly derleme istemcisi. Derleyici (clang, ~19 MB sıkıştırılmış) ayrı bir
// Worker'da çalışır ve yalnızca ilk kullanımda indirilir; sonra tarayıcı önbelleğinden gelir.
import type { BuildSettings, Diagnostic } from "../lib/types";
import { parseDiagnostics } from "./diagnostics";

export interface CompileResult {
  ok: boolean;
  wasm?: Uint8Array;
  output: string;
  diagnostics: Diagnostic[];
  durationMs: number;
}

type Tree = { [name: string]: Tree | string };

const SOURCE = /^src\/.+\.(c|cpp)$/;

/** Derleyici argümanları (yalnızca beyaz listedeki ayarlar; kullanıcı serbest bayrak veremez). */
export const MAX_PROGRAM_MEMORY = 1024 * 1024 * 1024;

export function compileArgs(paths: string[], s: BuildSettings): string[] {
  const sources = paths.filter((p) => SOURCE.test(p)).sort();
  const cxx = sources.some((p) => p.endsWith(".cpp"));
  const warnings = s.warnings === "default" ? [] : s.warnings === "all" ? ["-Wall"] : ["-Wall", "-Wextra"];
  return [
    cxx ? "clang++" : "clang",
    "--target=wasm32-wasip1",
    s.config === "Release" ? "-O2" : "-O0",
    cxx ? `-std=c++${s.cxx_std ?? "17"}` : `-std=c${s.c_std ?? "17"}`,
    // g++ ile aynı: {} içinde daraltma (double→float) uyarı olsun, hata değil (eski ders kodları buna dayanır)
    ...(cxx ? ["-fno-exceptions", "-Wno-error=c++11-narrowing"] : []),
    ...warnings,
    "-fdiagnostics-color=never",
    "-Ioglide/include",
    "-Isrc",
    ...sources,
    "-o",
    "app.wasm",
    "-Wl,--allow-undefined", // gl*/glut* fonksiyonları JavaScript taklidinden içe aktarılır
    "-Wl,--export-table", // geri çağırma işaretçileri için fonksiyon tablosu
    "-Wl,--export=malloc", // glGetString dizeleri için bellek
    // Program belleği en çok 1 GB (yerel moddaki Job Object sınırıyla aynı, engine/run.py RUN_LIMITS). Yoksa
    // wasm32 4 GB'a dek büyür; ölçüm: bellek sızıntısı tarayıcıyı 6,3 GB'a çıkarıyordu. Aşınca malloc NULL döner.
    `-Wl,--max-memory=${MAX_PROGRAM_MEMORY}`,
  ];
}

function toTree(files: Record<string, string | Uint8Array>): Tree {
  const root: Tree = {};
  for (const [path, content] of Object.entries(files)) {
    if (typeof content !== "string") continue; // ikili dosyalar (doku resimleri) derleyiciye gitmez
    const parts = path.split("/");
    let node = root;
    for (const dir of parts.slice(0, -1)) node = (node[dir] ??= {}) as Tree;
    node[parts.at(-1)!] = content;
  }
  return root;
}

const defaultWorker = () => new Worker(new URL("./compiler-worker.ts", import.meta.url), { type: "module" });

export class BrowserCompiler {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, (r: CompileResult) => void>();
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * idleMs: son derlemeden bu kadar sonra derleyici Worker'ı kapatılır; clang'ın tuttuğu bellek tarayıcıya geri
   * döner (ölçüm: docs/MEMORY-PERFORMANCE-AUDIT.md). Sonraki derleme Worker'ı önbellekteki dosyalardan yeniden açar.
   */
  constructor(
    private createWorker: () => Worker = defaultWorker,
    private onProgress?: (done: number, total: number) => void,
    private idleMs = 180_000,
  ) {}

  private armIdle() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    if (this.pending.size > 0 || !this.worker) return;
    this.idleTimer = setTimeout(() => {
      if (this.pending.size > 0) return;
      this.worker?.terminate();
      this.worker = null;
      this.idleTimer = null;
    }, this.idleMs);
  }

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = this.createWorker();
      this.worker.onmessage = (e: MessageEvent) => {
        const m = e.data as { id?: number; progress?: { done: number; total: number }; ok?: boolean; wasm?: Uint8Array; output?: string; ms?: number };
        if (m.progress) return this.onProgress?.(m.progress.done, m.progress.total);
        const resolve = this.pending.get(m.id!);
        if (!resolve) return;
        this.pending.delete(m.id!);
        const output = m.output ?? "";
        resolve({ ok: !!m.ok, wasm: m.wasm, output, diagnostics: parseDiagnostics(output), durationMs: Math.round(m.ms ?? 0) });
        this.armIdle();
      };
    }
    return this.worker;
  }

  compile(files: Record<string, string | Uint8Array>, settings: BuildSettings): Promise<CompileResult> {
    const id = this.nextId++;
    const args = compileArgs(Object.keys(files).filter((p) => typeof files[p] === "string"), settings);
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      if (this.idleTimer) clearTimeout(this.idleTimer);
      this.idleTimer = null;
      this.ensureWorker().postMessage({ id, files: toTree(files), args });
    });
  }
}
