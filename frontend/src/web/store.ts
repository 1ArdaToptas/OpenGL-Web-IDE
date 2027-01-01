// Tarayıcı modunda kalıcı depo: projeler ziyaretçinin tarayıcısında (IndexedDB). Sunucuya hiçbir şey gitmez.

export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  /** Oku-değiştir-yaz, tek işlemde: aynı anda başka kayıt (başka sekme dahil) araya giremez.
   *  `change` hata fırlatırsa hiçbir şey yazılmaz ve o hata döner. */
  update<T>(key: string, change: (old: T | undefined) => T): Promise<void>;
  delete(key: string): Promise<void>;
}

/** Testler ve IndexedDB kullanılamayan ortamlar (ör. gizli pencere kısıtları) için. */
export class MemoryStore implements KeyValueStore {
  private data = new Map<string, unknown>();
  async get<T>(key: string) {
    return structuredClone(this.data.get(key)) as T | undefined;
  }
  async set<T>(key: string, value: T) {
    this.data.set(key, structuredClone(value));
  }
  async update<T>(key: string, change: (old: T | undefined) => T) {
    this.data.set(key, structuredClone(change(structuredClone(this.data.get(key)) as T | undefined)));
  }
  async delete(key: string) {
    this.data.delete(key);
  }
}

function friendly(e: unknown): unknown {
  return e instanceof DOMException && e.name === "QuotaExceededError"
    ? new Error("Tarayıcının depolama alanı doldu. Kullanmadığın projeleri sil ya da diskte yer aç.")
    : e;
}

export class IdbStore implements KeyValueStore {
  private constructor(private db: IDBDatabase) {}

  static open(name = "opengl-web-ide"): Promise<IdbStore> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("kv");
      req.onsuccess = () => resolve(new IdbStore(req.result));
      req.onerror = () => reject(req.error);
    });
  }

  /** İşlem diske yazılınca (complete) çözülür: "kaydedildi" denince gerçekten kaydedilmiştir. */
  private tx<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore, fail: (e: unknown) => void) => IDBRequest): Promise<T> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction("kv", mode);
      let failure: unknown;
      const req = op(tx.objectStore("kv"), (e) => {
        failure = e;
        tx.abort();
      });
      tx.oncomplete = () => resolve(req.result as T);
      tx.onabort = () => reject(friendly(failure ?? tx.error));
    });
  }

  get<T>(key: string) {
    return this.tx<T | undefined>("readonly", (s) => s.get(key));
  }
  async set<T>(key: string, value: T) {
    await this.tx("readwrite", (s) => s.put(value, key));
  }
  async update<T>(key: string, change: (old: T | undefined) => T) {
    await this.tx("readwrite", (s, fail) => {
      const req = s.get(key);
      req.onsuccess = () => {
        try {
          s.put(change(req.result as T | undefined), key);
        } catch (e) {
          fail(e);
        }
      };
      return req;
    });
  }
  async delete(key: string) {
    await this.tx("readwrite", (s) => s.delete(key));
  }
}

/** Kalıcı depoyu açar; tarayıcı izin vermezse (ya da yanıt vermezse) bellekteki geçici depoya düşer. */
export async function openStore(
  open: () => Promise<KeyValueStore> = () => IdbStore.open(),
  timeoutMs = 4000,
): Promise<{ store: KeyValueStore; persistent: boolean }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("depo yanıt vermedi")), timeoutMs);
    });
    return { store: await Promise.race([open(), timeout]), persistent: true };
  } catch {
    return { store: new MemoryStore(), persistent: false };
  } finally {
    clearTimeout(timer);
  }
}

const ASKED_KEY = "oglide.kalici-depo";
const ASK_AGAIN_MS = 7 * 24 * 3600_000;

/** Tarayıcıdan projeleri yer açmak için silmemesini ister. Firefox kullanıcıya sorar: haftada birden sık sorulmaz. */
export async function requestPersistence(storage: StorageManager | undefined = navigator.storage): Promise<void> {
  try {
    if (!storage?.persist || (await storage.persisted())) return;
    if (Date.now() - Number(localStorage.getItem(ASKED_KEY) ?? 0) < ASK_AGAIN_MS) return;
    localStorage.setItem(ASKED_KEY, String(Date.now()));
    await storage.persist();
  } catch {
    /* izin yoksa da çalışır; yalnız tarayıcı yer açarken projeleri silebilir */
  }
}
