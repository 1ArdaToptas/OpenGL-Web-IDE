import { describe, expect, it } from "vitest";
import { THEMES, applyTheme, loadTheme, monacoTheme, saveTheme, terminalColors } from "./theme";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("temalar", () => {
  it("standart ve sakura temaları var; Türkçe adlarıyla", () => {
    expect(THEMES.map((t) => [t.id, t.label])).toEqual([
      ["standart", "Standart (koyu)"],
      ["sakura", "Sakura (toz pembe)"],
    ]);
  });

  it("seçim saklanır; yoksa, bozuksa ya da depo kapalıysa standart", () => {
    const s = memory();
    expect(loadTheme(s)).toBe("standart");
    saveTheme("sakura", s);
    expect(loadTheme(s)).toBe("sakura");
    s.setItem("oglide.theme", "yok-boyle-tema");
    expect(loadTheme(s)).toBe("standart");
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(loadTheme(blocked)).toBe("standart");
    expect(() => saveTheme("sakura", blocked)).not.toThrow();
  });

  it("sayfanın renk değişkenleri data-theme ile, editör kendi temasıyla değişir", () => {
    applyTheme("sakura");
    expect(document.documentElement.dataset.theme).toBe("sakura");
    expect(monacoTheme("sakura")).toBe("oglide-sakura");
    applyTheme("standart");
    expect(document.documentElement.dataset.theme).toBe("standart");
    expect(monacoTheme("standart")).toBe("oglide-dark");
  });
});

describe("terminalColors (DOM sırasına bağlı değil)", () => {
  it("terminal renkleri temanın kendi değerlerinden gelir", () => {
    expect(terminalColors("standart")).toEqual({ background: "#0f172a", foreground: "#f8fafc" });
    expect(terminalColors("sakura")).toMatchObject({ background: "#fff4f8", foreground: "#3d0f27", cyan: "#00695c" });
  });
});
