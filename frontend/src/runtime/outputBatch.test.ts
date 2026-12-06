import { describe, expect, it } from "vitest";
import { OutputBatcher, utf8Length } from "./outputBatch";

function setup(limit = 100, flushBytes = 20, flushMs = 50, burst = 0) {
  const sent: [string, string][] = [];
  let truncated = 0;
  let t = 0;
  const timers: (() => void)[] = [];
  const b = new OutputBatcher({
    send: (s, text) => sent.push([s, text]),
    onTruncated: () => truncated++,
    limitBytes: limit,
    flushBytes,
    flushMs,
    burst,
    now: () => t,
    schedule: (f) => void timers.push(f),
  });
  return {
    b, sent,
    truncated: () => truncated,
    advance: (ms: number) => (t += ms),
    runTimers: () => timers.splice(0).forEach((f) => f()),
  };
}

describe("utf8Length", () => {
  it("Türkçe karakterler ve emojide UTF-8 bayt sayısı", () => {
    for (const s of ["abc", "çğışöü", "€", "😀x", ""]) expect(utf8Length(s)).toBe(new TextEncoder().encode(s).length);
  });
});

describe("OutputBatcher", () => {
  it("seyrek çıktı hemen gönderilir: printf ardından meşgul döngü (zamanlayıcı hiç çalışmaz) çıktıyı yutmaz", () => {
    const o = setup(1000, 1000, 50, 64);
    o.b.write("stdout", "basladi\n");
    expect(o.sent).toEqual([["stdout", "basladi\n"]]);
    o.b.write("stdout", "ikinci satir\n");
    expect(o.sent.length).toBe(2);
  });

  it("pencere başına izin verilen anlık mesaj aşılınca birleştirir; yeni pencerede birikeni gönderir", () => {
    const o = setup(100_000, 100_000, 50, 3);
    for (let i = 0; i < 10; i++) o.b.write("stdout", `${i}`);
    expect(o.sent.map(([, t]) => t)).toEqual(["0", "1", "2"]); // 3 anlık, kalanı kuyrukta
    o.advance(50);
    o.b.write("stdout", "x");
    expect(o.sent.map(([, t]) => t)).toEqual(["0", "1", "2", "3456789x"]);
  });

  it("küçük yazımları tek mesajda birleştirir; olay döngüsüne dönünce gönderir", () => {
    const o = setup();
    o.b.write("stdout", "a\n");
    o.b.write("stdout", "b\n");
    expect(o.sent).toEqual([]);
    o.runTimers();
    expect(o.sent).toEqual([["stdout", "a\nb\n"]]);
  });

  it("stdout/stderr sırası korunur", () => {
    const o = setup();
    o.b.write("stdout", "1");
    o.b.write("stderr", "2");
    o.b.write("stdout", "3");
    o.b.flush();
    expect(o.sent).toEqual([["stdout", "1"], ["stderr", "2"], ["stdout", "3"]]);
  });

  it("meşgul döngüde (zamanlayıcı çalışamazken) boyut ya da süre dolunca kendisi gönderir", () => {
    const o = setup(1000, 20, 50);
    for (let i = 0; i < 5; i++) o.b.write("stdout", "12345"); // 25 bayt ≥ 20
    expect(o.sent.length).toBe(1);
    o.b.write("stdout", "x");
    o.advance(60);
    o.b.write("stdout", "y"); // 50 ms geçti
    expect(o.sent.length).toBe(2);
  });

  it("sınır aşılınca tam sınıra kadar gönderir, kesildiğini bir kez bildirir, sonra hiçbir şey göndermez", () => {
    const o = setup(10, 1000);
    o.b.write("stdout", "0123456");
    o.b.write("stdout", "789ABCDEF");
    o.b.write("stdout", "daha");
    o.b.flush();
    o.runTimers();
    expect(o.sent.map(([, t]) => t).join("")).toBe("0123456789");
    expect(o.truncated()).toBe(1);
    for (let i = 0; i < 1000; i++) o.b.write("stdout", "sel\n");
    o.b.flush();
    expect(o.sent.map(([, t]) => t).join("")).toBe("0123456789");
    expect(o.truncated()).toBe(1);
  });

  it("çok baytlı karakteri ortadan bölmez", () => {
    const o = setup(5, 1000);
    o.b.write("stdout", "ab");
    o.b.write("stdout", "çğı"); // 6 bayt; 3 bayt yer var → yalnız "ç" (2 bayt) sığar
    o.b.flush();
    expect(o.sent.map(([, t]) => t).join("")).toBe("abç");
  });
});
