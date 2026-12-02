// Arayüz temaları. Renkler index.css'teki değişkenlerde (data-theme ile değişir); editör ve terminal
// kendi temalarını buradan alır. Sakura renkleri WCAG AA (metin ≥ 4.5:1) ile denetlendi (2026-12-02).
export type ThemeId = "standart" | "sakura";

export const THEMES: { id: ThemeId; label: string }[] = [
  { id: "standart", label: "Standart (koyu)" },
  { id: "sakura", label: "Sakura (toz pembe)" },
];

const KEY = "oglide.theme";
type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

function defaultStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadTheme(storage: Storage | undefined = defaultStorage()): ThemeId {
  try {
    const v = storage?.getItem(KEY);
    return THEMES.some((t) => t.id === v) ? (v as ThemeId) : "standart";
  } catch {
    return "standart";
  }
}

export function saveTheme(id: ThemeId, storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(KEY, id);
  } catch {
    /* kaydedilemezse yalnız bu oturumda geçerli */
  }
}

/** Sayfanın renk değişkenlerini seçilen temaya geçirir. */
export function applyTheme(id: ThemeId): void {
  document.documentElement.dataset.theme = id;
}

/** Terminal (xterm) renkleri — index.css'teki --color-bg / --color-fg ile aynı. CSS'ten okunmaz: React çocuk
 *  bileşenin etkisini ebeveynden (data-theme'i değiştiren) önce çalıştırır, terminal bir önceki temada kalırdı. */
export function terminalColors(id: ThemeId): Record<string, string> {
  if (id !== "sakura") return { background: "#0f172a", foreground: "#f8fafc" };
  // Açık zeminde xterm'in varsayılan ANSI renkleri soluk kalır: temanın ölçülmüş (≥ 4.5:1) renkleri
  return {
    background: "#fff4f8", foreground: "#3d0f27", cursor: "#c2185b", selectionBackground: "#f6c1d8",
    black: "#3d0f27", red: "#a8102a", green: "#0f6a2c", yellow: "#8c4a00", blue: "#08588c", magenta: "#b4136b",
    cyan: "#00695c", white: "#7a3558",
    brightBlack: "#7a3558", brightRed: "#a8102a", brightGreen: "#0f6a2c", brightYellow: "#8c4a00", brightBlue: "#08588c",
    brightMagenta: "#b4136b", brightCyan: "#00695c", brightWhite: "#3d0f27",
  };
}

export function monacoTheme(id: ThemeId): string {
  return id === "sakura" ? "oglide-sakura" : "oglide-dark";
}
