/// <reference lib="webworker" />
// Programın çalıştığı Worker: WebAssembly + OpenGL/GLUT ya da GLFW taklidi + WASI, OffscreenCanvas üzerinde.
// Ana iş parçacığı (runner.ts) gerektiğinde bu Worker'ı terminate() ile anında öldürür.
import { Glfw } from "./glfw";
import { Glut, type InputEvent, MainLoopStarted } from "./glut";
import { TEXT_FUNCTIONS } from "./glutText";
import { LegacyGL } from "./legacyGL";
import { ModernGL } from "./modernGL";
import { OutputBatcher } from "./outputBatch";
import { Exit, createWasi } from "./wasi";

declare const self: DedicatedWorkerGlobalScope;

// JSPI (JavaScript Promise Integration): Chrome/Edge 137+. Modern profilde glfwSwapBuffers programı bir kare
// askıya almak için gerekir; tip tanımları henüz TypeScript'te yok.
type Jspi = typeof WebAssembly & {
  Suspending?: new (fn: (...args: never[]) => Promise<unknown>) => unknown;
  promising?: (fn: () => void) => () => Promise<void>;
};
const jspi = WebAssembly as Jspi;

let input: ((e: InputEvent) => void) | null = null;
let stopLoop: (() => void) | null = null;
let done = false;

const post = (m: unknown) => self.postMessage(m);
// Çıktı toplu ve sınırlı gönderilir (outputBatch.ts); sınır start mesajıyla gelir
let output = new OutputBatcher({ send: (type, text) => post({ type, text }), onTruncated: () => post({ type: "truncated" }) });
const out = (type: "stdout" | "stderr") => (text: string) => output.write(type, text);

function exit(code: number, reason: "exit" | "error") {
  if (done) return;
  done = true;
  stopLoop?.();
  output.flush();
  post({ type: "exit", code, reason });
}

function programError(e: unknown) {
  if (e instanceof Exit) return exit(e.code, "exit");
  if (e instanceof MainLoopStarted) return;
  // Bellek dışı erişim, sıfıra bölme vb. WebAssembly tuzakları
  out("stderr")(`\nÇalışma hatası: ${e instanceof Error ? e.message : String(e)}\n`);
  exit(1, "error");
}

interface Start {
  wasm: ArrayBuffer;
  canvas: OffscreenCanvas;
  env: Record<string, string>;
  profile: "legacy" | "modern";
  files: Record<string, string | Uint8Array>;
  maxOutputBytes?: number;
}

async function start({ wasm, canvas, env, profile, files, maxOutputBytes }: Start) {
  output = new OutputBatcher({
    send: (type, text) => post({ type, text }),
    onTruncated: () => post({ type: "truncated" }),
    limitBytes: maxOutputBytes,
  });
  let instance: WebAssembly.Instance;
  const exports = () => instance.exports as unknown as {
    memory: WebAssembly.Memory;
    __indirect_function_table: WebAssembly.Table;
    malloc: (n: number) => number;
    _start: () => void;
  };
  const memory = () => exports().memory;
  const table = () => exports().__indirect_function_table;
  const malloc = (n: number) => exports().malloc(n);
  const onTitle = (text: string) => post({ type: "title", text });
  const wasi = createWasi({ args: ["program"], env, stdout: out("stdout"), stderr: out("stderr"), memory, files });

  let env_: Record<string, unknown>;
  let suspending: string[] = [];
  let legacy: LegacyGL | null = null;
  if (profile === "modern") {
    if (!jspi.Suspending || !jspi.promising) {
      throw new Error("Modern (GLFW) profil bu tarayıcıda çalışmıyor: WebAssembly JSPI gerekir (Chrome/Edge 137+).");
    }
    const gl = new ModernGL(canvas, { memory, malloc });
    const glfw = new Glfw(canvas, {
      memory, table, onTitle,
      onResize: (width, height) => {
        gl.resize(width, height);
        post({ type: "size", width, height });
      },
    });
    input = (e) => glfw.input(e);
    env_ = { ...gl.imports(), ...glfw.imports() };
    suspending = ["glfwSwapBuffers"];
  } else {
    let gl: LegacyGL | null = null;
    const glut = new Glut(canvas, {
      memory, table, onTitle,
      onResize: (width, height) => {
        gl?.resize(width, height);
        post({ type: "size", width, height });
      },
      onCallbackError: programError,
      onLeave: () => exit(0, "exit"),
    });
    gl = new LegacyGL(canvas, { memory, malloc, onWarning: (m) => out("stderr")(`uyarı: ${m}\n`) });
    legacy = gl;
    input = (e) => glut.input(e);
    stopLoop = () => glut.stop();
    env_ = { ...gl.imports(), ...glut.imports() };
  }

  // Görüntü alanının zemini programın glClearColor rengiyle boyansın (tema rengi değil): değişince bildir
  const glClearColor = env_.glClearColor as ((r: number, g: number, b: number, a: number) => void) | undefined;
  if (glClearColor) {
    let last = "";
    env_.glClearColor = (r: number, g: number, b: number, a: number) => {
      glClearColor(r, g, b, a);
      const rgb = [r, g, b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
      const key = rgb.join(",");
      if (key !== last) {
        last = key;
        post({ type: "clear", rgb });
      }
    };
  }

  // Sleep (Windows; eski GLAUX/GLUT örneklerinde main'de çiz → glFlush → Sleep(3000) → çık):
  // main sırasında JSPI ile gerçekten bekler — kare ekranda görünür ve süre kadar kalır. GLUT geri çağırmalarının
  // içinde askıya alınamaz (JS'ten çağrılırlar): orada en çok 5 sn meşgul bekleme (kare bekleme bitince görünür).
  let inMain = false;
  const busyWait = (ms: number) => {
    const end = performance.now() + Math.min(Math.max(ms, 0), 5000);
    while (performance.now() < end) {
      /* bekle */
    }
  };
  const canSuspend = !!(jspi.Suspending && jspi.promising);
  env_.Sleep = (ms: number) => (inMain && canSuspend ? new Promise((r) => setTimeout(r, ms >>> 0)) : busyWait(ms >>> 0));
  if (canSuspend) suspending = [...suspending, "Sleep"];

  const module = await WebAssembly.compile(wasm);
  const usesSleep = WebAssembly.Module.imports(module).some((i) => i.module === "env" && i.name === "Sleep");
  // GLUT yazı tipleri (~110 KB) yalnız program yazı fonksiyonu kullanıyorsa yüklenir
  const usesText = WebAssembly.Module.imports(module).some((i) => i.module === "env" && (TEXT_FUNCTIONS as readonly string[]).includes(i.name));
  if (legacy && usesText) Object.assign(env_, legacy.textImports(await import("./glutFontData")));
  // Taklit edilmeyen bir fonksiyon çağrılırsa açık hata ver (bağlama başarısız olmasın).
  for (const imp of WebAssembly.Module.imports(module)) {
    if (imp.module === "env" && !(imp.name in env_)) {
      env_[imp.name] = () => {
        throw new Error(`${imp.name} bu ortamda desteklenmiyor`);
      };
    }
  }
  for (const name of suspending) {
    if (name in env_) env_[name] = new jspi.Suspending!(env_[name] as (...a: never[]) => Promise<unknown>);
  }
  instance = await WebAssembly.instantiate(module, { env: env_ as WebAssembly.ModuleImports, wasi_snapshot_preview1: wasi });

  try {
    if (profile === "modern") await jspi.promising!(exports()._start)();
    else if (usesSleep && canSuspend) {
      inMain = true;
      try {
        await jspi.promising!(exports()._start)();
      } finally {
        inMain = false; // glutMainLoop'a girildiyse geri çağırmalar artık JS'ten
      }
    } else exports()._start();
    exit(0, "exit"); // main döndü (GLFW döngüsü bitti ya da GLUT glutMainLoop çağırmadı)
  } catch (e) {
    programError(e);
  }
}

self.onmessage = (e: MessageEvent) => {
  const m = e.data as ({ type: "start" } & Start) | { type: "input"; event: InputEvent };
  if (m.type === "start") {
    start({ ...m, profile: m.profile ?? "legacy", files: m.files ?? {} }).catch((err) => {
      output.flush();
      post({ type: "error", message: err instanceof Error ? err.message : String(err) });
    });
  } else if (m.type === "input" && !done) {
    input?.(m.event);
  }
};
