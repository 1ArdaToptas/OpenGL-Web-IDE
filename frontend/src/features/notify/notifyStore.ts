// Merkezi bildirim deposu (docs/UI-VIEWER-NOTIFICATIONS-REPORT.md). React'tan bağımsız: süre, tekrar birleştirme
// ve üst sınır burada; görünüm (Toaster) yalnız listeyi çizer.

export type NoticeKind = "success" | "info" | "warning" | "error";

export interface NoticeInput {
  kind: NoticeKind;
  title: string;
  detail?: string;
  /** Aynı anahtarlı bildirim yenisiyle değiştirilir (ör. bağlantı durumu). Yoksa tür + metin aynıysa sayaç artar. */
  key?: string;
  /** Kullanıcı kapatana dek kalır. Varsayılan: hata ve uyarı kalır, başarı ve bilgi kaybolur. */
  sticky?: boolean;
}

export interface Notice extends Required<Pick<NoticeInput, "kind" | "title">> {
  id: number;
  detail?: string;
  key: string;
  sticky: boolean;
  /** Aynı bildirim kaç kez geldi (tekrar eden hata spam'i yerine sayaç). */
  count: number;
}

/** Kendiliğinden kapanma süreleri (ms). */
export const DURATION: Record<NoticeKind, number> = { success: 3000, info: 4000, warning: 6000, error: 0 };
/** Ekranda en çok bu kadar bildirim; taşarsa en eski kalıcı olmayan (yoksa en eski) düşer. */
export const MAX_VISIBLE = 4;

interface Timers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
}

const defaultTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export class NotifyStore {
  private items: Notice[] = [];
  private nextId = 1;
  private listeners = new Set<() => void>();
  private timers = new Map<number, unknown>();

  constructor(private readonly clock: Timers = defaultTimers) {}

  /** useSyncExternalStore için: liste değişmedikçe aynı dizi döner. */
  readonly getSnapshot = (): readonly Notice[] => this.items;

  readonly subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  push(input: NoticeInput): number {
    const key = input.key ?? `${input.kind}|${input.title}|${input.detail ?? ""}`;
    const sticky = input.sticky ?? (input.kind === "error" || input.kind === "warning");
    const existing = this.items.find((n) => n.key === key);
    if (existing) {
      // Aynı anahtar: içerik güncellenir; tamamen aynı mesajsa sayaç artar (yeni kart açılmaz)
      const same = existing.kind === input.kind && existing.title === input.title && existing.detail === input.detail;
      const updated: Notice = {
        ...existing,
        kind: input.kind,
        title: input.title,
        detail: input.detail,
        sticky,
        count: same ? existing.count + 1 : 1,
      };
      this.items = this.items.map((n) => (n.id === existing.id ? updated : n));
      this.arm(updated);
      this.emit();
      return existing.id;
    }
    const notice: Notice = { id: this.nextId++, kind: input.kind, title: input.title, detail: input.detail, key, sticky, count: 1 };
    this.items = [...this.items, notice];
    while (this.items.length > MAX_VISIBLE) {
      const drop = this.items.find((n) => !n.sticky) ?? this.items[0];
      this.remove(drop.id);
    }
    this.arm(notice);
    this.emit();
    return notice.id;
  }

  dismiss(id: number): void {
    if (this.remove(id)) this.emit();
  }

  /** Anahtarla kapatır (ör. bağlantı geri gelince "bağlantı koptu" uyarısı). */
  dismissKey(key: string): void {
    const n = this.items.find((x) => x.key === key);
    if (n) this.dismiss(n.id);
  }

  clear(): void {
    for (const h of this.timers.values()) this.clock.clear(h);
    this.timers.clear();
    this.items = [];
    this.emit();
  }

  private remove(id: number): boolean {
    const h = this.timers.get(id);
    if (h !== undefined) this.clock.clear(h);
    this.timers.delete(id);
    const before = this.items.length;
    this.items = this.items.filter((n) => n.id !== id);
    return this.items.length !== before;
  }

  private arm(n: Notice) {
    const old = this.timers.get(n.id);
    if (old !== undefined) this.clock.clear(old);
    this.timers.delete(n.id);
    const ms = DURATION[n.kind];
    if (n.sticky || ms <= 0) return;
    this.timers.set(n.id, this.clock.set(() => this.dismiss(n.id), ms));
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }
}
