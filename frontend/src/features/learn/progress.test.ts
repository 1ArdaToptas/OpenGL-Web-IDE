import { describe, expect, it } from "vitest";
import { LESSONS } from "./lessons";
import { loadProgress, markComplete, saveProgress, setLast, summary, toggleComplete } from "./progress";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("öğrenme yolu", () => {
  it("8 ders, kolaydan zora, istenen sırada; her dersin bilgileri tam", () => {
    expect(LESSONS.map((l) => l.title)).toEqual([
      "Nokta ve çizgi", "Üçgen ve renkler", "Öteleme ve döndürme", "Ölçekleme ve matris yığını",
      "3B şekiller ve kamera", "Işıklandırma ve malzeme", "Display list", "Klavye, fare ve animasyon",
    ]);
    expect(LESSONS.map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const l of LESSONS) {
      expect(l.example).toMatch(/^[a-z0-9-]+$/);
      expect(["Kolay", "Orta", "Zor"]).toContain(l.difficulty);
      expect(l.topic.length).toBeGreaterThan(3);
      for (const k of ["summary", "learn", "expected", "tip"] as const) expect(l[k].length).toBeGreaterThan(10);
      expect(l.functions.length).toBeGreaterThan(1);
    }
  });
});

describe("ilerleme", () => {
  it("başta boş; tamamlanan saklanır ve özet yüzdesi doğru (8'de 3 → %37,5)", () => {
    const s = memory();
    let p = loadProgress(s);
    expect(summary(p)).toEqual({ done: 0, total: 8, percent: 0, text: "8 dersten 0'ı tamamlandı" });
    for (const id of [LESSONS[0].example, LESSONS[1].example, LESSONS[4].example]) p = markComplete(p, id);
    saveProgress(p, s);
    const again = loadProgress(s);
    expect(summary(again)).toEqual({ done: 3, total: 8, percent: 37.5, text: "8 dersten 3'ü tamamlandı" });
    expect(again.completed).toContain(LESSONS[4].example);
  });

  it("işaret geri alınabilir; aynı ders iki kez sayılmaz", () => {
    let p = loadProgress(memory());
    p = markComplete(markComplete(p, LESSONS[0].example), LESSONS[0].example);
    expect(summary(p).done).toBe(1);
    p = toggleComplete(p, LESSONS[0].example);
    expect(summary(p).done).toBe(0);
  });

  it("kaldığı ders hatırlanır; bozuk/erişilemeyen depoda boş ilerleme", () => {
    const s = memory();
    saveProgress(setLast(loadProgress(s), LESSONS[3].example), s);
    expect(loadProgress(s).last).toBe(LESSONS[3].example);
    s.setItem("oglide.learn", "{bozuk");
    expect(loadProgress(s)).toEqual({ completed: [], last: null });
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(loadProgress(blocked)).toEqual({ completed: [], last: null });
    expect(() => saveProgress({ completed: [], last: null }, blocked)).not.toThrow();
  });

  it("bilinmeyen ders kimlikleri yok sayılır (eski kayıtlar)", () => {
    const s = memory();
    s.setItem("oglide.learn", JSON.stringify({ completed: ["yok-boyle", LESSONS[2].example], last: "yok" }));
    expect(loadProgress(s)).toEqual({ completed: [LESSONS[2].example], last: null });
  });
});
