// Öğrenme ilerlemesi: tamamlanan dersler ve kalınan ders, bu tarayıcıda saklanır (hesap yok).
import { LESSONS } from "./lessons";

export interface Progress {
  completed: string[];
  last: string | null;
}

const KEY = "oglide.learn";
type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;
const known = new Set(LESSONS.map((l) => l.example));
const empty = (): Progress => ({ completed: [], last: null });

function defaultStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadProgress(storage: Storage | undefined = defaultStorage()): Progress {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return empty();
    const v = JSON.parse(raw) as Partial<Progress>;
    return {
      completed: Array.isArray(v.completed) ? [...new Set(v.completed.filter((id) => known.has(id)))] : [],
      last: typeof v.last === "string" && known.has(v.last) ? v.last : null,
    };
  } catch {
    return empty();
  }
}

export function saveProgress(p: Progress, storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(p));
  } catch {
    /* kaydedilemezse yalnız bu oturumda */
  }
}

export const markComplete = (p: Progress, id: string): Progress =>
  p.completed.includes(id) ? p : { ...p, completed: [...p.completed, id] };

export const toggleComplete = (p: Progress, id: string): Progress =>
  p.completed.includes(id) ? { ...p, completed: p.completed.filter((x) => x !== id) } : markComplete(p, id);

export const setLast = (p: Progress, id: string): Progress => ({ ...p, last: id });

/** "8 dersten 3'ü tamamlandı", %37,5 */
export function summary(p: Progress): { done: number; total: number; percent: number; text: string } {
  const total = LESSONS.length;
  const done = p.completed.length;
  return { done, total, percent: (done / total) * 100, text: `${total} dersten ${done}${suffix(done)} tamamlandı` };
}

/** Türkçe belirtme eki (tek basamaklı sayılar ve sıfır): 0'ı 1'i 2'si 3'ü 4'ü 5'i 6'sı 7'si 8'i 9'u */
function suffix(n: number): string {
  return ["'ı", "'i", "'si", "'ü", "'ü", "'i", "'sı", "'si", "'i", "'u"][n % 10];
}
