import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../lib/api";
import type { IdeEvent } from "../lib/types";
import { BrowserIde, type WebExample } from "./browserIde";
import { MemoryStore } from "./store";

const EXAMPLES: WebExample[] = [
  { id: "baslangic", profile: "legacy" as const, title: "Dönen üçgen", description: "d", kind: "animasyon" as const,
    files: { "src/main.c": "int main(void){return 0;}" } },
  { id: "sekiller", profile: "legacy" as const, title: "Şekiller", description: "d", kind: "statik" as const,
    files: { "src/main.c": "/* sekiller */" } },
  { id: "resim", profile: "legacy" as const, title: "Resim", description: "d", kind: "statik" as const,
    files: { "src/main.c": "/* resim */", "src/doku.ppm": new Uint8Array([0x50, 0x36, 0x00, 0xc3, 0x28]) } },
  { id: "kup", profile: "modern" as const, title: "Küp", description: "d", kind: "statik" as const,
    files: { "src/main.c": "/* kup */", "shaders/kup.vert": "#version 330 core", "shaders/kup.frag": "#version 330 core" } },
];

function setup(compileOk = true) {
  const compile = vi.fn(async () => ({
    ok: compileOk,
    wasm: compileOk ? new Uint8Array([0, 97, 115, 109]) : undefined,
    output: compileOk ? "" : "src/main.c:1:1: error: kötü\n",
    diagnostics: compileOk ? [] : [{ file: "src/main.c", line: 1, col: 1, severity: "error" as const, message: "kötü" }],
    durationMs: 12,
  }));
  let runnerOpts: { onOutput: (s: "stdout" | "stderr", t: string) => void; onExit: (r: unknown) => void; env?: unknown };
  const stop = vi.fn();
  const createRunner = vi.fn((o: typeof runnerOpts) => {
    runnerOpts = o;
    return { start: vi.fn(), stop };
  });
  const canvas = {} as HTMLCanvasElement;
  const ide = new BrowserIde({
    store: new MemoryStore(),
    examples: EXAMPLES,
    compiler: { compile },
    createRunner: createRunner as never,
    createCanvas: () => canvas,
    rendererInfo: () => "Test GPU",
  });
  const events: IdeEvent[] = [];
  ide.createSocket("p", { onEvent: (e) => events.push(e), onStatus: vi.fn() });
  return { ide, api: ide.api, compile, createRunner, runner: () => runnerOpts, stop, events };
}

describe("BrowserIde", () => {
  it("proje oluşturma örneğin dosyalarını kopyalar ve listelenir", async () => {
    const { api } = setup();
    await api.createProject("p", "legacy", "sekiller");
    expect(await api.listProjects()).toEqual([{ name: "p", profile: "legacy" }]);
    expect((await api.readFile("p", "src/main.c")).content).toBe("/* sekiller */");
    expect(await api.tree("p")).toEqual([
      { path: "src", type: "dir" },
      { path: "src/main.c", type: "file", size: 14 },
    ]);
  });

  it("ikili dosya (doku resmi) saklanır, ağaçta bayt boyutuyla görünür, çalıştırmaya bayt olarak gider; editörde 415", async () => {
    const { api, events, createRunner } = setup();
    await api.createProject("p", "legacy", "resim");
    expect((await api.tree("p")).find((e) => e.path === "src/doku.ppm")).toEqual({ path: "src/doku.ppm", type: "file", size: 5 });
    await expect(api.readFile("p", "src/doku.ppm")).rejects.toMatchObject({ status: 415 });
    await api.build("p", {});
    await vi.waitFor(() => expect(events.at(-1)?.type).toBe("job.exited"));
    await api.run("p", {});
    const files = (createRunner.mock.calls[0][0] as unknown as { files: Record<string, unknown> }).files;
    expect([...(files["src/doku.ppm"] as Uint8Array)]).toEqual([0x50, 0x36, 0x00, 0xc3, 0x28]);
  });

  it("aynı ad 409, geçersiz ad 400", async () => {
    const { api } = setup();
    await api.createProject("p", "legacy");
    await expect(api.createProject("p", "legacy")).rejects.toMatchObject({ status: 409 });
    await expect(api.createProject("../x", "legacy")).rejects.toMatchObject({ status: 400 });
  });

  it("modern profil: shader dosyalarıyla oluşturulur ve çalıştırmaya profil + dosyalar iletilir", async () => {
    const { api, events, createRunner } = setup();
    await api.createProject("p", "modern", "kup"); // olaylar "p" projesine abone
    expect((await api.tree("p")).map((e) => e.path)).toContain("shaders/kup.vert");
    await api.build("p", {});
    await vi.waitFor(() => expect(events.at(-1)?.type).toBe("job.exited"));
    await api.run("p", {});
    expect(createRunner).toHaveBeenCalledWith(expect.objectContaining({
      profile: "modern",
      files: expect.objectContaining({ "shaders/kup.vert": "#version 330 core" }),
    }));
  });

  it("dosya yaz / sil; geçersiz yol reddedilir", async () => {
    const { api } = setup();
    await api.createProject("p", "legacy");
    await api.writeFile("p", "src/util/a.h", "x");
    expect((await api.tree("p")).map((e) => e.path)).toEqual(["src", "src/main.c", "src/util", "src/util/a.h"]);
    await api.deleteFile("p", "src/util/a.h");
    await expect(api.readFile("p", "src/util/a.h")).rejects.toMatchObject({ status: 404 });
    await expect(api.writeFile("p", "src/a.exe", "x")).rejects.toBeInstanceOf(ApiError);
  });

  it("aynı anda iki dosya kaydı birbirini ezmez; silinmiş projeye kayıt onu geri getirmez", async () => {
    const { api } = setup();
    await api.createProject("p", "legacy");
    await Promise.all([api.writeFile("p", "src/a.c", "a"), api.writeFile("p", "src/b.c", "b")]);
    expect((await api.readFile("p", "src/a.c")).content).toBe("a");
    expect((await api.readFile("p", "src/b.c")).content).toBe("b");
    await api.deleteProject("p");
    await expect(api.writeFile("p", "src/a.c", "x")).rejects.toMatchObject({ status: 404 });
    await expect(api.tree("p")).rejects.toMatchObject({ status: 404 });
  });

  it("ZIP yükleme mevcut projeyi ezmez: ad doluysa numara ekler", async () => {
    const { api, ide } = setup();
    await api.createProject("p", "legacy", "resim");
    const zip = await ide.tools.exportZip("p");
    await api.writeFile("p", "src/main.c", "yeni");
    expect((await ide.tools.importZip(zip, "x.zip")).name).toBe("p-2");
    expect((await ide.tools.importZip(zip, "x.zip")).name).toBe("p-3");
    expect((await api.readFile("p", "src/main.c")).content).toBe("yeni");
    expect((await api.readFile("p-2", "src/main.c")).content).toBe("/* resim */");
    expect(await api.tree("p-2")).toContainEqual({ path: "src/doku.ppm", type: "file", size: 5 });
  });

  it("dosya ekleme: var olanın üzerine sormadan yazmaz; toplam sınır aşılırsa 413", async () => {
    const { api, ide } = setup();
    await api.createProject("p", "legacy");
    const data = new TextEncoder().encode("eklenen");
    expect(await ide.tools.addFile("p", "a.h", data)).toEqual({ path: "src/a.h", exists: false });
    expect((await ide.tools.addFile("p", "main.c", data)).exists).toBe(true);
    expect((await api.readFile("p", "src/main.c")).content).not.toBe("eklenen");
    await ide.tools.addFile("p", "main.c", data, true);
    expect((await api.readFile("p", "src/main.c")).content).toBe("eklenen");
    await expect(ide.tools.addFile("p", "b.ppm", new Uint8Array(20_000_000))).rejects.toMatchObject({ status: 413 });
    await expect(ide.tools.addFile("p", "b.png", data)).rejects.toMatchObject({ status: 400 });
  });

  it("dosya ve proje adı değişir; dolu/geçersiz ad reddedilir ve hiçbir şey kaybolmaz", async () => {
    const { api, ide } = setup();
    await api.createProject("p", "legacy", "resim");
    await ide.tools.renameFile("p", "src/main.c", "src/alt/ana.c");
    expect((await api.readFile("p", "src/alt/ana.c")).content).toBe("/* resim */");
    await expect(api.readFile("p", "src/main.c")).rejects.toMatchObject({ status: 404 });
    await ide.tools.renameFile("p", "src/doku.ppm", "src/d.ppm");
    await expect(ide.tools.renameFile("p", "src/d.ppm", "src/d.c")).rejects.toMatchObject({ status: 400 });
    await api.writeFile("p", "src/b.c", "b");
    await expect(ide.tools.renameFile("p", "src/b.c", "src/alt/ana.c")).rejects.toMatchObject({ status: 409 });

    await api.createProject("q", "modern", "kup");
    await expect(ide.tools.renameProject("p", "q")).rejects.toMatchObject({ status: 409 });
    await expect(ide.tools.renameProject("p", "kötü ad")).rejects.toMatchObject({ status: 400 });
    await ide.tools.renameProject("p", "r");
    expect(await api.listProjects()).toEqual([{ name: "r", profile: "legacy" }, { name: "q", profile: "modern" }]);
    expect((await api.readFile("r", "src/b.c")).content).toBe("b");
    await expect(api.tree("p")).rejects.toMatchObject({ status: 404 });
  });

  it("proje silinince dosyaları da silinir", async () => {
    const { api } = setup();
    await api.createProject("p", "legacy");
    await api.deleteProject("p");
    expect(await api.listProjects()).toEqual([]);
    await expect(api.tree("p")).rejects.toMatchObject({ status: 404 });
  });

  it("derleme: started → output → diagnostics → exited(ok) olaylarını yayınlar", async () => {
    const { api, events, compile } = setup();
    await api.createProject("p", "legacy");
    const { jobId } = await api.build("p", { config: "Release" });
    await vi.waitFor(() => expect(events.at(-1)?.type).toBe("job.exited"));
    expect(compile).toHaveBeenCalledWith({ "src/main.c": "int main(void){return 0;}" }, { config: "Release" });
    expect(events.map((e) => e.type)).toEqual(["ready", "job.started", "job.output", "build.diagnostics", "job.exited"]);
    expect(events.at(-1)).toMatchObject({ jobId, kind: "build", ok: true, code: 0, reason: "exit" });
  });

  it("başarısız derleme teşhisleri iletir ve çalıştırmaya izin vermez", async () => {
    const { api, events } = setup(false);
    await api.createProject("p", "legacy");
    await api.build("p", {});
    await vi.waitFor(() => expect(events.at(-1)?.type).toBe("job.exited"));
    expect(events.find((e) => e.type === "build.diagnostics")).toMatchObject({ items: [{ message: "kötü" }] });
    expect(events.at(-1)).toMatchObject({ ok: false, code: 1 });
    await expect(api.run("p", {})).rejects.toMatchObject({ status: 409 });
  });

  it("çalıştırma: runner'a wasm verir, çıktıyı ve çıkışı olay olarak yayınlar", async () => {
    const { api, events, runner, createRunner } = setup();
    await api.createProject("p", "legacy");
    await api.build("p", {});
    await vi.waitFor(() => expect(events.at(-1)?.type).toBe("job.exited"));
    const { jobId } = await api.run("p", { test_frames: 5 });
    expect(createRunner).toHaveBeenCalledWith(expect.objectContaining({ env: { OGLIDE_TEST_FRAMES: "5" } }));
    runner().onOutput("stdout", "GL_RENDERER: x\n");
    runner().onExit({ code: 0, reason: "exit", durationMs: 40, outputTruncated: false });
    expect(events.slice(-3)).toEqual([
      { type: "job.started", jobId, kind: "run" },
      { type: "job.output", jobId, stream: "stdout", data: "GL_RENDERER: x\n" },
      { type: "job.exited", jobId, kind: "run", code: 0, reason: "exit", durationMs: 40, outputTruncated: false, limit: null },
    ]);
  });

  it("çalışırken ikinci iş 409; stop runner'ı durdurur", async () => {
    const { api, events, stop } = setup();
    await api.createProject("p", "legacy");
    await api.build("p", {});
    await vi.waitFor(() => expect(events.at(-1)?.type).toBe("job.exited"));
    const { jobId } = await api.run("p", {});
    await expect(api.build("p", {})).rejects.toMatchObject({ status: 409 });
    await api.stop(jobId);
    expect(stop).toHaveBeenCalled();
  });

  it("sağlık: derleyici tarayıcıda, araç zinciri eksik değil", async () => {
    const { api } = setup();
    expect(await api.health()).toMatchObject({ toolchain: { ok: true, missing: [] }, mode: "web" });
  });

  it("örnek listesi iki profili de verir (dosya içerikleri olmadan)", async () => {
    const { api } = setup();
    const list = await api.examples();
    expect(list.map((e) => `${e.profile}/${e.id}`)).toEqual(["legacy/baslangic", "legacy/sekiller", "legacy/resim", "modern/kup"]);
    expect(list[0]).not.toHaveProperty("files");
  });
});
