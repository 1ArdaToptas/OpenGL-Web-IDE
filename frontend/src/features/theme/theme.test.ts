import { describe, expect, it } from "vitest";
import { THEMES, applyTheme, loadTheme, monacoTheme, saveTheme, terminalColors } from "./theme";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("temalar", () => {
  it("on bir tema; Türkçe adları ve açık/koyu bilgisiyle", () => {
    expect(THEMES.map((t) => [t.id, t.label, t.dark])).toEqual([
      ["standart", "Standart (koyu)", true],
      ["sakura", "Sakura (toz pembe)", false],
      ["acik", "Standart açık", false],
      ["orman", "Orman", false],
      ["gokyuzu", "Gökyüzü", false],
      ["matrix", "Koyu yeşil", true],
      ["valve", "Endüstri", true],
      ["lila", "Lila", false],
      ["yakut", "Yakut", true],
      ["lagun", "Lagün", true],
      ["win98", "Windows 98 Klasik", false],
    ]);
    // Seçicide küçük önizleme: zemin, panel, vurgu
    expect(THEMES.find((t) => t.id === "matrix")!.preview).toEqual(["#020a04", "#1d6b37", "#00e63b"]);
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

  it("tema, paletin bütün değişkenlerini sayfaya yazar ve tarayıcıya açık/koyu olduğunu söyler", () => {
    applyTheme("valve");
    const st = document.documentElement.style;
    expect(st.getPropertyValue("--color-bg")).toBe("#1a1c1e");
    expect(st.getPropertyValue("--color-accent")).toBe("#f28c28");
    expect(st.getPropertyValue("--color-stage")).toBe("#0d0e0f");
    expect(st.colorScheme).toBe("dark");
    applyTheme("orman");
    expect(st.getPropertyValue("--color-bg")).toBe("#dfecdb");
    expect(st.colorScheme).toBe("light");
    expect(monacoTheme("orman")).toBe("oglide-orman");
  });

  it("Windows 98'in kabartma değişkenleri başka temaya geçince silinir", () => {
    const st = document.documentElement.style;
    applyTheme("win98");
    expect(st.getPropertyValue("--w98-face")).toBe("#c0c0c0");
    applyTheme("lagun");
    expect(st.getPropertyValue("--w98-face")).toBe("");
    expect(st.getPropertyValue("--color-bg")).toBe("#06262f");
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
