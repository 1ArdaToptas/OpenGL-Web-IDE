// FreeGLUT taklidi. Pencere = (Offscreen)Canvas yüzeyi; olay döngüsü = tarayıcı (setTimeout + kare zamanlayıcı).
// glutMainLoop() çağrıldığında WebAssembly yığını MainLoopStarted istisnasıyla bırakılır; programın belleği ve
// global değişkenleri kalır, geri çağırmalar fonksiyon tablosu üzerinden çalışır. DOM'a dokunmaz:
// girdi olayları input() ile verilir (program Worker içinde çalışabilsin diye).

export class MainLoopStarted extends Error {}

/** KeyboardEvent.key → ASCII (glutKeyboardFunc) */
const NAMED_ASCII: Record<string, number> = { Escape: 27, Enter: 13, Backspace: 8, Tab: 9, Delete: 127 };
/** KeyboardEvent.key → GLUT_KEY_* (glutSpecialFunc) */
const SPECIAL_KEYS: Record<string, number> = {
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, i + 1])),
  ArrowLeft: 100, ArrowUp: 101, ArrowRight: 102, ArrowDown: 103, PageUp: 104, PageDown: 105, Home: 106, End: 107,
  Insert: 108,
};

/** Ana iş parçacığından gelen girdi; key/keyup tarayıcı `KeyboardEvent.key` değerini taşır, state: 0 bas, 1 bırak. */
export type InputEvent =
  | { type: "key" | "keyup"; key: string; x: number; y: number }
  | { type: "mouse"; button: number; state: number; x: number; y: number }
  | { type: "move"; x: number; y: number }
  /** Pencere yeniden göründü/taşındı/boyutlandı: tarayıcı son kareyi atmış olabilir → GLUT gibi yeniden çiz. */
  | { type: "expose" };

interface Surface {
  width: number;
  height: number;
}

interface Options {
  memory: () => WebAssembly.Memory;
  table: () => WebAssembly.Table;
  onTitle: (title: string) => void;
  onResize: (width: number, height: number) => void;
  onCallbackError: (error: unknown) => void;
  onLeave: () => void;
  requestFrame?: (cb: () => void) => number;
  cancelFrame?: (id: number) => void;
}

const GLUT_WINDOW_WIDTH = 0x66;
const GLUT_WINDOW_HEIGHT = 0x67;
const GLUT_ELAPSED_TIME = 0x2bc;

type Callback = "display" | "reshape" | "idle" | "keyboard" | "mouse" | "special" | "motion" | "passive";

export class Glut {
  private cb: Partial<Record<Callback, number>> = {};
  private sizeSet = false;
  private buttons = new Set<number>(); // basılı fare tuşları (glutMotionFunc ile glutPassiveMotionFunc ayrımı)
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private frame = 0;
  private redisplay = false;
  private running = false;
  private window = 0;
  private readonly started = performance.now();
  private readonly requestFrame: (cb: () => void) => number;
  private readonly cancelFrame: (id: number) => void;

  constructor(
    private surface: Surface,
    private o: Options,
  ) {
    const hasRaf = typeof requestAnimationFrame === "function";
    this.requestFrame = o.requestFrame ?? (hasRaf ? (cb) => requestAnimationFrame(cb) : (cb) => setTimeout(cb, 16) as unknown as number);
    this.cancelFrame = o.cancelFrame ?? (hasRaf ? (id) => cancelAnimationFrame(id) : (id) => clearTimeout(id));
  }

  private string(ptr: number): string {
    const mem = new Uint8Array(this.o.memory().buffer);
    let end = ptr;
    while (mem[end]) end++;
    return new TextDecoder().decode(mem.subarray(ptr, end));
  }

  /** C geri çağırmasını çalıştırır; programın hatası (exit, tuzak) bildirilir. */
  private call(fn: number | undefined, ...args: number[]) {
    if (!this.running || !fn) return;
    try {
      (this.o.table().get(fn) as (...a: number[]) => void)(...args);
    } catch (e) {
      this.o.onCallbackError(e);
    }
  }

  private schedule() {
    if (this.frame || !this.running) return;
    this.frame = this.requestFrame(() => {
      this.frame = 0;
      if (this.redisplay) {
        this.redisplay = false;
        this.call(this.cb.display);
      }
      if (this.cb.idle) {
        this.call(this.cb.idle);
        this.schedule();
      }
    });
  }

  /** Ana iş parçacığından gelen klavye/fare olayı (pencere koordinatlarında). */
  input(e: InputEvent) {
    if (e.type === "key") {
      // Yazdırılabilir karakterler ve ASCII kodu olan adlı tuşlar (Esc = 27 …) glutKeyboardFunc'a,
      // ok/F/sayfa tuşları GLUT_KEY_* koduyla glutSpecialFunc'a
      const ascii = e.key.length === 1 ? e.key.charCodeAt(0) & 0xff : NAMED_ASCII[e.key];
      if (ascii !== undefined) this.call(this.cb.keyboard, ascii, e.x, e.y);
      else if (e.key in SPECIAL_KEYS) this.call(this.cb.special, SPECIAL_KEYS[e.key], e.x, e.y);
    } else if (e.type === "mouse") {
      if (e.state === 0) this.buttons.add(e.button);
      else this.buttons.delete(e.button);
      this.call(this.cb.mouse, e.button, e.state, e.x, e.y);
    } else if (e.type === "move") {
      this.call(this.buttons.size ? this.cb.motion : this.cb.passive, e.x, e.y);
    } else if (e.type === "expose") {
      this.redisplay = true; // gerçek GLUT'ta da pencere açığa çıkınca display çağrılır
      this.schedule();
    }
  }

  stop() {
    this.running = false;
    this.window = 0;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    if (this.frame) this.cancelFrame(this.frame);
    this.frame = 0;
  }

  imports() {
    const noop = () => {};
    return {
      glutInit: noop,
      glutInitDisplayMode: noop,
      glutInitWindowPosition: noop,
      glutInitContextVersion: noop,
      glutInitContextProfile: noop,
      glutSetOption: noop,
      glutInitWindowSize: (w: number, h: number) => {
        this.sizeSet = true;
        this.surface.width = w;
        this.surface.height = h;
        this.o.onResize(w, h);
      },
      glutCreateWindow: (titlePtr: number) => {
        // FreeGLUT'un varsayılan pencere boyutu 300x300 (glutInitWindowSize çağrılmadıysa)
        if (!this.sizeSet) {
          this.surface.width = 300;
          this.surface.height = 300;
          this.o.onResize(300, 300);
        }
        this.o.onTitle(this.string(titlePtr));
        this.window = 1;
        return 1;
      },
      glutGetWindow: () => this.window,
      glutGet: (what: number) =>
        what === GLUT_WINDOW_WIDTH ? this.surface.width
          : what === GLUT_WINDOW_HEIGHT ? this.surface.height
            : what === GLUT_ELAPSED_TIME ? Math.round(performance.now() - this.started) : 0,

      glutDisplayFunc: (fn: number) => void (this.cb.display = fn),
      glutReshapeFunc: (fn: number) => void (this.cb.reshape = fn),
      glutIdleFunc: (fn: number) => void (this.cb.idle = fn),
      glutKeyboardFunc: (fn: number) => void (this.cb.keyboard = fn),
      glutMouseFunc: (fn: number) => void (this.cb.mouse = fn),
      glutSpecialFunc: (fn: number) => void (this.cb.special = fn),
      glutMotionFunc: (fn: number) => void (this.cb.motion = fn),
      glutPassiveMotionFunc: (fn: number) => void (this.cb.passive = fn),
      glutTimerFunc: (ms: number, fn: number, value: number) => {
        const t = setTimeout(() => {
          this.timers.delete(t);
          this.call(fn, value);
        }, ms);
        this.timers.add(t);
      },

      glutPostRedisplay: () => {
        this.redisplay = true;
        this.schedule();
      },
      glutSwapBuffers: noop, // WebGL kareyi kendisi gösterir

      glutMainLoop: (): void => {
        this.running = true;
        if (this.cb.reshape) this.call(this.cb.reshape, this.surface.width, this.surface.height);
        this.redisplay = true;
        this.schedule();
        throw new MainLoopStarted();
      },
      glutLeaveMainLoop: () => {
        this.stop();
        this.o.onLeave();
      },
    };
  }
}
