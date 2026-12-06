// Program çıktısını Worker'da toplayıp seyrek gönderir ve sınırı Worker'da uygular.
// Neden: her printf ayrı postMessage olunca sonsuz printf döngüsü ana iş parçacığını mesajlarla boğuyordu
// (ölçüm: 20 sn'de 17,5 sn ana iş CPU'su, Durdur düğmesine 30 sn tıklanamadı). Sınır aşılınca Worker artık hiç
// mesaj göndermez; sayfa bir kez "kesildi" haberi alır. Program (yerel moddaki gibi) çalışmayı sürdürür.
// Seyrek çıktı beklemeden gönderilir (50 ms'lik pencerede ilk `burst` mesaj): printf ardından meşgul döngüye giren
// programda zamanlayıcı hiç çalışamaz, birleştirme yalnız sel durumunda devreye girmeli.

export type Stream = "stdout" | "stderr";

export function utf8Length(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      n += 4; // vekil çift: tek kod noktası
      i++;
    } else n += 3;
  }
  return n;
}

/** s'nin UTF-8'de en çok `room` bayt tutan, karakter ortasından bölünmemiş baş kısmı. */
function fitPrefix(s: string, room: number): string {
  let n = 0;
  let i = 0;
  while (i < s.length) {
    const c = s.charCodeAt(i);
    const pair = c >= 0xd800 && c <= 0xdbff;
    const w = c < 0x80 ? 1 : c < 0x800 ? 2 : pair ? 4 : 3;
    if (n + w > room) break;
    n += w;
    i += pair ? 2 : 1;
  }
  return s.slice(0, i);
}

export interface BatcherOptions {
  send: (stream: Stream, text: string) => void;
  onTruncated: () => void;
  limitBytes?: number;
  flushBytes?: number;
  flushMs?: number;
  /** Pencere (flushMs) başına bekletmeden gönderilecek mesaj sayısı; aşılınca birleştirilir. */
  burst?: number;
  now?: () => number;
  schedule?: (f: () => void) => void;
}

export class OutputBatcher {
  private queue: [Stream, string][] = [];
  private pending = 0;
  private total = 0;
  private dropped = false;
  private scheduled = false;
  private windowStart: number;
  private sentInWindow = 0;
  private readonly burst: number;
  private readonly limit: number;
  private readonly flushBytes: number;
  private readonly flushMs: number;
  private readonly now: () => number;
  private readonly schedule: (f: () => void) => void;

  constructor(private o: BatcherOptions) {
    this.limit = o.limitBytes ?? 1_000_000;
    this.flushBytes = o.flushBytes ?? 64 * 1024;
    this.flushMs = o.flushMs ?? 50;
    this.burst = o.burst ?? 64;
    this.now = o.now ?? (() => performance.now());
    this.schedule = o.schedule ?? ((f) => setTimeout(f, 0));
    this.windowStart = this.now();
  }

  write(stream: Stream, text: string): void {
    if (this.dropped || !text) return;
    let n = utf8Length(text);
    if (this.total + n > this.limit) {
      text = fitPrefix(text, this.limit - this.total);
      n = utf8Length(text);
      this.dropped = true;
    }
    this.total += n;
    this.pending += n;
    if (text) {
      const tail = this.queue[this.queue.length - 1];
      if (tail && tail[0] === stream) tail[1] += text;
      else this.queue.push([stream, text]);
    }
    if (this.dropped) {
      this.flush();
      this.o.onTruncated();
      return;
    }
    // Program meşgul döngüdeyse zamanlayıcı çalışamaz: seyrekse hemen, selde boyut ya da yeni pencere gelince gönder
    const t = this.now();
    const newWindow = t - this.windowStart >= this.flushMs;
    if (newWindow) {
      this.windowStart = t;
      this.sentInWindow = 0;
    }
    if (newWindow || this.pending >= this.flushBytes || this.sentInWindow < this.burst) this.flush();
    else if (!this.scheduled) {
      this.scheduled = true;
      this.schedule(() => {
        this.scheduled = false;
        this.flush();
      });
    }
  }

  flush(): void {
    for (const [s, t] of this.queue) this.o.send(s, t);
    this.sentInWindow += this.queue.length;
    this.queue = [];
    this.pending = 0;
  }
}
