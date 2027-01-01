import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore, openStore, requestPersistence } from "./store";

beforeEach(() => localStorage.clear());

describe("openStore", () => {
  it("açılırsa kalıcı; hata verirse ya da yanıt vermezse bellekteki geçici depo", async () => {
    const real = new MemoryStore();
    expect(await openStore(async () => real)).toEqual({ store: real, persistent: true });
    const failed = await openStore(async () => Promise.reject(new Error("engelli")));
    expect(failed.persistent).toBe(false);
    await failed.store.set("a", 1);
    expect(await failed.store.get("a")).toBe(1);
    expect((await openStore(() => new Promise(() => {}), 5)).persistent).toBe(false);
  });
});

describe("requestPersistence", () => {
  const storage = (persisted: boolean) => ({ persisted: vi.fn(async () => persisted), persist: vi.fn(async () => true) });

  it("izin yoksa ister ama bir hafta içinde yeniden sormaz; izin varsa hiç sormaz", async () => {
    const s = storage(false);
    await requestPersistence(s as never);
    await requestPersistence(s as never);
    expect(s.persist).toHaveBeenCalledTimes(1);
    const granted = storage(true);
    localStorage.clear();
    await requestPersistence(granted as never);
    expect(granted.persist).not.toHaveBeenCalled();
  });
});
