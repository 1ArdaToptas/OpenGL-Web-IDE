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

export function monacoTheme(id: ThemeId): string {
  return id === "sakura" ? "oglide-sakura" : "oglide-dark";
}
