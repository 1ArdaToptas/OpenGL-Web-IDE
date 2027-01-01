// Aynı proje iki sekmede açılırsa yalnız biri düzenler; diğeri salt okunur kalır, yoksa son kaydeden ötekini ezer.
// Web Locks: kilit sekme kapanınca ya da çökünce tarayıcı tarafından kendiliğinden bırakılır.
// BroadcastChannel: düzenlemeyi isteyen sekme, düzenleyenden önce kaydetmesini ister.

export interface SessionHandlers {
  /** Düzenleme hakkı değişti. false gelince editör salt okunur olmalı. */
  onEditable: (editable: boolean) => void;
  /** Düzenleme başka sekmeye geçmeden önce bekleyen değişiklikleri kaydeder. */
  flush: () => Promise<unknown>;
  /** İçerik başka sekmede değişti: buradaki görünüm depodan tazelenir. */
  onRemoteChange: () => unknown;
}

export interface ProjectSession {
  /** "Burada düzenle" */
  takeOver(): Promise<void>;
  /** Diğer sekmelere proje içeriğinin değiştiğini bildirir. */
  changed(): void;
  close(): void;
}

type Channel = Pick<BroadcastChannel, "postMessage" | "close" | "onmessage">;

interface Env {
  locks: LockManager | undefined;
  channel: (name: string) => Channel;
  /** Düzenleyen sekme bu sürede bırakmazsa (donmuş olabilir) kilit zorla alınır. */
  handoverMs: number;
  /** Yenilenen sayfanın eski kilidi bırakılana dek kısa bekleme. */
  retryMs: number;
}

const defaultEnv = (): Env => ({
  locks: navigator.locks,
  channel: (name) => new BroadcastChannel(name),
  handoverMs: 3000,
  retryMs: 200,
});

const lockName = (project: string) => `oglide:proje:${project}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Proje başka bir sekmede düzenleniyor mu? (Yenilemede kendi eski kilidimiz bir an daha görünebilir: iki kez bakılır.) */
export async function isOpenElsewhere(project: string, env: Env = defaultEnv()): Promise<boolean> {
  if (!env.locks) return false;
  const held = async () => (await env.locks!.query()).held?.some((l) => l.name === lockName(project)) ?? false;
  if (!(await held())) return false;
  await sleep(env.retryMs);
  return held();
}

export function openProjectSession(project: string, h: SessionHandlers, env: Env = defaultEnv()): ProjectSession {
  const { locks } = env;
  // Web Locks olmayan (çok eski) tarayıcı: koruma yok, önceki gibi düzenlenir
  if (!locks) return { takeOver: async () => h.onEditable(true), changed: () => {}, close: () => {} };

  let release: (() => void) | null = null;
  let closed = false;

  /** Kilidi alınca true; sonradan zorla alınırsa (steal) salt okunura düşer. */
  const acquire = (options: LockOptions) =>
    new Promise<boolean>((resolve, reject) => {
      let mine: (() => void) | null = null;
      locks
        .request(lockName(project), options, (lock) => {
          if (!lock || closed) return resolve(false);
          const held = new Promise<void>((r) => (mine = r));
          release = mine;
          resolve(true);
          return held;
        })
        .catch((e) => {
          if (!mine) return reject(e);
          if (release !== mine) return; // zaten bırakılmıştı
          release = null;
          if (!closed) h.onEditable(false);
        });
    });

  const channel = env.channel(lockName(project));
  channel.onmessage = async (e: MessageEvent) => {
    if (e.data === "degisti" && !release) h.onRemoteChange();
    if (e.data === "devret" && release) {
      const mine = release;
      h.onEditable(false); // önce yazmayı durdur, sonra bekleyeni kaydet
      await h.flush().catch(() => {});
      if (release === mine) release = null;
      mine();
    }
  };

  void (async () => {
    let ok = await acquire({ ifAvailable: true });
    if (!ok && !closed) {
      await sleep(env.retryMs);
      if (!closed && !release) ok = await acquire({ ifAvailable: true });
    }
    if (closed || (release && !ok)) return; // beklerken "Burada düzenle"ye basıldı
    h.onEditable(ok);
    if (!ok) await h.onRemoteChange();
  })().catch(() => {});

  return {
    async takeOver() {
      if (release || closed) return;
      channel.postMessage("devret");
      let ok: boolean;
      try {
        ok = await acquire({ signal: AbortSignal.timeout(env.handoverMs) });
      } catch {
        ok = await acquire({ steal: true });
      }
      if (closed) return;
      await h.onRemoteChange(); // önce diğer sekmenin son kaydı gelsin, sonra yazmaya açılsın
      h.onEditable(ok);
    },
    changed: () => channel.postMessage("degisti"),
    close() {
      closed = true;
      channel.close();
      release?.();
      release = null;
    },
  };
}
