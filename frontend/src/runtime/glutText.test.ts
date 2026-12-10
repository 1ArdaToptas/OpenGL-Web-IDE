import { describe, expect, it, vi } from "vitest";
import { BITMAP_FONTS, STROKE_FONTS } from "./glutFontData";
import { TEXT_FUNCTIONS, type TextHost, decodeGlyph, glutTextImports } from "./glutText";

const FONTS = { BITMAP_FONTS, STROKE_FONTS };
const HELVETICA_18 = 8;
const FIXED_8x13 = 3;
const ROMAN = 0;
const MONO = 1;

function setup(strings: Record<number, string> = {}) {
  const calls: (string | number[] | number)[][] = [];
  const host: TextHost = {
    bitmap: (w, h, xo, yo, xm, ym, bits) => calls.push(["bitmap", [w, h, xo, yo, xm, ym], bits.reduce((s, b) => s + b, 0)]),
    lineStrip: (pts) => calls.push(["strip", pts]),
    translate: (x, y) => calls.push(["translate", [x, y]]),
    bytes: (ptr) => new TextEncoder().encode(strings[ptr] ?? ""),
    warn: vi.fn(),
  };
  return { api: glutTextImports(FONTS, host), calls, host };
}

describe("GLUT yazı tipleri (gerçek FreeGLUT'tan yakalanan veri)", () => {
  it("7 bitmap (256 karakter) ve 2 stroke (128 karakter) yazı tipi; Windows sabitleriyle", () => {
    expect(BITMAP_FONTS.map((f) => f.id)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(BITMAP_FONTS.every((f) => f.glyphs.length === 256)).toBe(true);
    expect(STROKE_FONTS.map((f) => f.id)).toEqual([ROMAN, MONO]);
    expect(STROKE_FONTS.every((f) => f.glyphs.length === 128)).toBe(true);
    // Yazdırılabilir ASCII'nin hepsi çizilir (boşluk hariç)
    for (const f of BITMAP_FONTS) for (let c = 33; c < 127; c++) expect(f.glyphs[c].length, `${f.id}:${c}`).toBe(6);
  });

  it("8x13 'A' bitmap'i doğru biçimde çözülür", () => {
    const [adv, x, y, w, h, hex] = BITMAP_FONTS.find((f) => f.id === FIXED_8x13)!.glyphs[65] as [number, number, number, number, number, string];
    expect([adv, w, h]).toEqual([8, 6, 9]);
    expect([x, y]).toEqual([1, 0]);
    const bits = decodeGlyph(hex, w, h);
    const row = (r: number) => Array.from(bits.slice(r * w, r * w + w)).map((b) => (b ? "#" : ".")).join("");
    expect(row(h - 1)).toBe("..##..");
    expect(row(3)).toBe("######");
    expect(row(0)).toBe("#....#");
  });

  it("glutBitmapCharacter: glBitmap(genişlik, yükseklik, -x, -y, ilerleme, 0); boşluk boş bitmap ile ilerler; 0 yok sayılır", () => {
    const { api, calls } = setup();
    api.glutBitmapCharacter(FIXED_8x13, 65);
    expect(calls[0]).toEqual(["bitmap", [6, 9, -1, 0, 8, 0], expect.any(Number)]);
    api.glutBitmapCharacter(FIXED_8x13, 32);
    expect(calls[1]).toEqual(["bitmap", [0, 0, 0, 0, 8, 0], 0]);
    api.glutBitmapCharacter(FIXED_8x13, 0);
    expect(calls).toHaveLength(2);
  });

  it("glutBitmapString: '\\n' satır başına döner ve bir yazı tipi yüksekliği iner; uzunluk en uzun satır", () => {
    const { api, calls } = setup({ 100: "AB\nC" });
    api.glutBitmapString(FIXED_8x13, 100);
    expect(calls.map((c) => (c[1] as number[])[4])).toEqual([8, 8, -16, 8]);
    expect((calls[2][1] as number[])[5]).toBe(-14); // 8x13 yazı tipi yüksekliği
    expect(api.glutBitmapLength(FIXED_8x13, 100)).toBe(16);
    expect(api.glutBitmapWidth(FIXED_8x13, 65)).toBe(8);
    expect(api.glutBitmapHeight(HELVETICA_18)).toBe(23);
    expect(api.glutBitmapWidth(HELVETICA_18, 0)).toBe(0);
  });

  it("glutStrokeCharacter: her şerit GL_LINE_STRIP, sonra ilerleme kadar glTranslatef (FreeGLUT gibi)", () => {
    const { api, calls } = setup();
    api.glutStrokeCharacter(ROMAN, 65);
    expect(calls.filter((c) => c[0] === "strip")).toHaveLength(3);
    expect(calls[0][1]).toEqual([40.595, 100, 2.5, 0]);
    expect(calls.at(-1)).toEqual(["translate", [80.4905, 0]]);
    expect(api.glutStrokeWidth(ROMAN, 65)).toBe(80);
    expect(api.glutStrokeWidthf(ROMAN, 65)).toBeCloseTo(80.4905);
    expect(api.glutStrokeHeight(MONO)).toBeCloseTo(152.381);
  });

  it("glutStrokeString: '\\n' geri ve aşağı taşır; 128 üstü atlanır; uzunluk en uzun satır (int yuvarlanır)", () => {
    const { api, calls } = setup({ 7: "AA\nA" });
    api.glutStrokeString(MONO, 7);
    const moves = calls.filter((c) => c[0] === "translate").map((c) => c[1]);
    expect(moves).toEqual([[104.762, 0], [104.762, 0], [-209.524, -152.381], [104.762, 0]]);
    expect(api.glutStrokeLengthf(MONO, 7)).toBeCloseTo(209.524);
    expect(api.glutStrokeLength(MONO, 7)).toBe(210);
    const { api: api2, calls: calls2 } = setup({ 9: "ç" });
    api2.glutStrokeString(ROMAN, 9); // UTF-8 baytları ≥ 128: FreeGLUT çizmez
    expect(calls2).toHaveLength(0);
  });

  it("tanınmayan yazı tipi bir kez uyarır, çizmez", () => {
    const { api, calls, host } = setup({ 1: "x" });
    api.glutBitmapString(99, 1);
    api.glutBitmapCharacter(99, 65);
    expect(calls).toHaveLength(0);
    expect(host.warn).toHaveBeenCalledTimes(1);
  });

  it("tüm yazı fonksiyonları içe aktarma listesinde (veri tembel yüklenir)", () => {
    expect(Object.keys(setup().api).sort()).toEqual([...TEXT_FUNCTIONS].sort());
  });
});
