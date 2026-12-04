import { describe, expect, it } from "vitest";
import { PALETTES, contrast } from "./palettes";

const ids = Object.keys(PALETTES);

describe("tema paletleri (tek kaynak)", () => {
  it("yedi tema: iki mevcut + beş yeni", () => {
    expect(ids).toEqual(["standart", "sakura", "acik", "orman", "gokyuzu", "matrix", "valve"]);
  });

  it("kontrast hesabı WCAG formülüyle", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });

  describe.each(ids)("%s", (id) => {
    const p = PALETTES[id as keyof typeof PALETTES];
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
        if (["background", "cursor", "selectionBackground", "black"].includes(k)) continue;
        expect(contrast(v, p.terminal.background), `${k} ${v}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
});
