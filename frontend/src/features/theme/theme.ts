// Arayüz temaları. Renklerin tek kaynağı palettes.ts; burası seçimi saklar ve uygular:
// CSS değişkenleri (Tailwind araçları bunları kullanır), Monaco tema adı ve terminal renkleri.
import { PALETTES, type Palette, type ThemeId, cssVariables } from "./palettes";

export type { ThemeId };

export const THEMES: { id: ThemeId; label: string; dark: boolean; preview: [string, string, string] }[] = (
  Object.keys(PALETTES) as ThemeId[]
).map((id) => {
  const p = PALETTES[id];
  return { id, label: p.label, dark: p.dark, preview: [p.ui.bg, p.ui.borderStrong, p.ui.accent] };
});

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

/** Misafir (hesap yok) tercihi bu tarayıcıda saklanır. */
export function saveTheme(id: ThemeId, storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(KEY, id);
  } catch {
    /* kaydedilemezse yalnız bu oturumda geçerli */
  }
}

/** Yalnız bazı temalarda bulunan biçim değişkenleri: temadan çıkınca silinir, sonrakine taşınmaz. */
const SKIN_KEYS = new Set(Object.values<Palette>(PALETTES).flatMap((p) => Object.keys(p.skin ?? {})));

/**
 * Seçilen temanın bütün değişkenlerini sayfaya yazar. color-scheme: tarayıcının kendi denetimleri (seçim listesi,
 * kaydırma çubuğu) temaya uysun; işletim sisteminin açık/koyu ayarı temayı değiştirmez.
 */
export function applyTheme(id: ThemeId): void {
  const root = document.documentElement;
  const p: Palette = PALETTES[id] ?? PALETTES.standart;
  root.dataset.theme = id;
  for (const [k, v] of Object.entries(cssVariables(p.ui))) root.style.setProperty(k, v);
  for (const k of SKIN_KEYS) root.style.removeProperty(k);
  for (const [k, v] of Object.entries(p.skin ?? {})) root.style.setProperty(k, v);
  root.style.colorScheme = p.dark ? "dark" : "light";
}

/** Terminal (xterm) renkleri. CSS'ten okunmaz: React çocuk etkisi ebeveynden önce çalışır, bir önceki temada kalırdı. */
export function terminalColors(id: ThemeId): Record<string, string> {
  return (PALETTES[id] ?? PALETTES.standart).terminal;
}

export function monacoTheme(id: ThemeId): string {
  return id === "standart" ? "oglide-dark" : `oglide-${id}`;
}
