import { describe, expect, it } from "vitest";
import { PALETTES, type Palette, contrast, cssVariables } from "./palettes";

const ids = Object.keys(PALETTES);

describe("tema paletleri (tek kaynak)", () => {
  it("on bir tema; eski kimlikler ve sıraları aynı", () => {
    expect(ids).toEqual(["standart", "sakura", "acik", "orman", "gokyuzu", "matrix", "valve", "lila", "yakut", "lagun", "win98"]);
  });

  it("kontrast hesabı WCAG formülüyle", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });

  describe.each(ids)("%s", (id) => {
    const p: Palette = PALETTES[id as keyof typeof PALETTES];
    const u = p.ui;

    it("metin renkleri her zeminde ≥ 4.5:1 (WCAG AA)", () => {
      for (const bg of [u.bg, u.surface, u.surface2]) {
        for (const [name, fg] of Object.entries({ fg: u.fg, fgMuted: u.fgMuted, danger: u.danger, warning: u.warning, info: u.info })) {
          expect(contrast(fg, bg), `${name} ${fg} / ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it("buton yazıları kendi zeminlerinde ≥ 4.5:1", () => {
      expect(contrast(u.onAccent, u.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(u.onDanger, u.danger)).toBeGreaterThanOrEqual(4.5);
    });

    it("odak halkası zemine karşı ≥ 3:1 (metin dışı öğe)", () => {
      expect(contrast(u.ring, u.bg)).toBeGreaterThanOrEqual(3);
    });

    it("editör: metin ve bütün sözdizimi renkleri editör zemininde ≥ 4.5:1", () => {
      expect(contrast(p.editor.fg, p.editor.bg)).toBeGreaterThanOrEqual(4.5);
      for (const [token, color] of Object.entries(p.syntax)) {
        expect(contrast(`#${color}`, p.editor.bg), `${token} #${color}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("terminal: yazı ve ANSI renkleri terminal zemininde ≥ 4.5:1", () => {
      for (const [k, v] of Object.entries(p.terminal)) {
        if (["background", "cursor", "selectionBackground", "black"].includes(k) || k.startsWith("scrollbar")) continue;
        expect(contrast(v, p.terminal.background), `${k} ${v}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  });

  it("eski sekiz temada yeni roller vurgu rengine düşer (görünüm değişmez)", () => {
    for (const id of ["standart", "sakura", "acik", "orman", "gokyuzu", "matrix", "valve", "lila"] as const) {
      const p: Palette = PALETTES[id];
      expect(cssVariables(p.ui)).toMatchObject({ "--color-success": p.ui.accent, "--color-accent-fg": p.ui.accent });
      expect(p.widgets).toBeUndefined();
      expect(p.skin).toBeUndefined();
    }
  });

  describe.each(["yakut", "lagun", "win98"] as const)("yeni tema: %s", (id) => {
    const p: Palette = PALETTES[id];
    const v = cssVariables(p.ui);

    it("başarı ve vurgu yazısı her panelde, seçili satır yazısı kendi zemininde ≥ 4.5:1", () => {
      for (const bg of [p.ui.bg, p.ui.surface, p.ui.surface2]) {
        expect(contrast(v["--color-success"], bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(v["--color-accent-fg"], bg)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(p.widgets!.onSelection, p.widgets!.selection)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.editor.fg, p.editor.selection)).toBeGreaterThanOrEqual(4.5);
    });

    it("hata, uyarı, başarı ve vurgu birbirinden farklı renkler", () => {
      const colors = [p.ui.danger, p.ui.warning, v["--color-success"], p.ui.accent];
      const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      for (const [i, a] of colors.entries()) {
        for (const b of colors.slice(i + 1)) {
          expect(Math.hypot(...rgb(a).map((x, k) => x - rgb(b)[k])), `${a} ~ ${b}`).toBeGreaterThan(60);
        }
      }
    });
  });

  it("Windows 98: başlık çubuğu yazısı geçişin iki ucunda da okunur", () => {
    const s = PALETTES.win98.skin;
    for (const end of [s["--w98-title-from"], s["--w98-title-to"]]) expect(contrast(s["--w98-title-text"], end)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(s["--w98-select-text"], s["--w98-select"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", PALETTES.win98.ui.stage)).toBeGreaterThanOrEqual(4.5);
  });
});
