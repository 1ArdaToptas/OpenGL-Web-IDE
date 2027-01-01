import { describe, expect, it, vi } from "vitest";
import { isOpenElsewhere, openProjectSession } from "./projectSession";

/** Web Locks'un kullandığımız kısmı: ifAvailable, signal, steal. */
function fakeEnv() {
  const held = new Map<string, { reject: (e: unknown) => void; done: Promise<unknown> }>();
  const channels = new Set<{ name: string; onmessage: ((e: MessageEvent) => void) | null }>();
  const locks = {
    async request(name: string, o: LockOptions, cb: (l: unknown) => unknown) {
      while (held.has(name)) {
        if (o.ifAvailable) return cb(null);
        if (o.steal) {
          held.get(name)!.reject(new DOMException("çalındı", "AbortError"));
          held.delete(name);
          break;
        }
        await Promise.race([
          held.get(name)!.done,
          new Promise((_, rej) => o.signal?.addEventListener("abort", () => rej(new DOMException("süre", "TimeoutError")))),
        ]);
      }
      let reject!: (e: unknown) => void;
      const stolen = new Promise((_, r) => (reject = r));
      const work = Promise.resolve(cb({ name }));
      const entry = { reject, done: work };
      held.set(name, entry);
      try {
        return await Promise.race([work, stolen]);
      } finally {
        if (held.get(name) === entry) held.delete(name);
      }
    },
    query: async () => ({ held: [...held.keys()].map((name) => ({ name })) }),
  } as unknown as LockManager;
  return {
    locks,
    handoverMs: 30,
    retryMs: 5,
    channel: (name: string) => {
      const c = {
        name,
        onmessage: null as ((e: MessageEvent) => void) | null,
        postMessage: (data: unknown) => {
          for (const other of channels) if (other !== c && other.name === name) setTimeout(() => other.onmessage?.({ data } as MessageEvent));
        },
        close: () => void channels.delete(c),
      };
      channels.add(c);
      return c as never;
    },
  };
}

function tab(env: ReturnType<typeof fakeEnv>, flush: () => Promise<unknown> = async () => {}) {
  const log: string[] = [];
  const s = openProjectSession("p", {
    onEditable: (e) => log.push(e ? "yaz" : "oku"),
    flush: async () => {
      log.push("kaydet");
      await flush();
    },
    onRemoteChange: () => log.push("tazele"),
  }, env);
  return { s, log };
}

describe("openProjectSession", () => {
  it("ilk sekme yazar, ikincisi okur; devralmada önce kaydedilir sonra geçer", async () => {
    const env = fakeEnv();
    const a = tab(env);
    await vi.waitFor(() => expect(a.log).toEqual(["yaz"]));
    const b = tab(env);
    await vi.waitFor(() => expect(b.log).toEqual(["oku", "tazele"]));
    await b.s.takeOver();
    expect(a.log).toEqual(["yaz", "oku", "kaydet"]);
    expect(b.log).toEqual(["oku", "tazele", "tazele", "yaz"]);
  });

  it("düzenleyen sekme yanıt vermezse kilit zorla alınır ve o sekme salt okunura düşer", async () => {
    const env = fakeEnv();
    const a = tab(env, () => new Promise(() => {})); // kayıt hiç bitmiyor
    await vi.waitFor(() => expect(a.log).toEqual(["yaz"]));
    const b = tab(env);
    await vi.waitFor(() => expect(b.log).toContain("oku"));
    await b.s.takeOver();
    expect(b.log.at(-1)).toBe("yaz");
    expect(a.log).toContain("oku");
  });

  it("sekme kapanınca proje serbest kalır; kaydedilen değişiklik yalnız okuyan sekmeye bildirilir", async () => {
    const env = fakeEnv();
    const a = tab(env);
    await vi.waitFor(() => expect(a.log).toEqual(["yaz"]));
    expect(await isOpenElsewhere("p", env)).toBe(true);
    expect(await isOpenElsewhere("baska", env)).toBe(false);
    const b = tab(env);
    await vi.waitFor(() => expect(b.log).toEqual(["oku", "tazele"]));
    a.s.changed();
    await vi.waitFor(() => expect(b.log).toEqual(["oku", "tazele", "tazele"]));
    b.s.close();
    a.s.close();
    expect(await isOpenElsewhere("p", env)).toBe(false);
  });

  it("Web Locks yoksa düzenlemeyi engellemez", async () => {
    const env = { ...fakeEnv(), locks: undefined };
    const onEditable = vi.fn();
    openProjectSession("p", { onEditable, flush: async () => {}, onRemoteChange: () => {} }, env);
    expect(onEditable).not.toHaveBeenCalledWith(false);
  });
});
