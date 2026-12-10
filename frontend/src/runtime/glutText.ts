// GLUT yazı fonksiyonları (FreeGLUT 3.8 fg_font.c davranışı): bitmap yazı glBitmap ile, vektör (stroke) yazı
// GL_LINE_STRIP + glTranslatef ile çizilir — tıpkı FreeGLUT gibi; bu yüzden display list'e de aynen kaydedilir.
// Yazı tipi verisi gerçek FreeGLUT çıktısından yakalanmıştır (glutFontData.ts, scripts/glut-fonts).
import type { BitmapGlyph, StrokeGlyph } from "./glutFontData";

export interface FontData {
  BITMAP_FONTS: { id: number; height: number; glyphs: BitmapGlyph[] }[];
  STROKE_FONTS: { id: number; height: number; glyphs: StrokeGlyph[] }[];
}

/** Yazının çizim için kullandığı OpenGL çağrıları (LegacyGL bunları exec üzerinden verir). */
export interface TextHost {
  /** bits: genişlik×yükseklik, alttan üste satırlar, 1 = çiz */
  bitmap(width: number, height: number, xorig: number, yorig: number, xmove: number, ymove: number, bits: Uint8Array): void;
  lineStrip(points: number[]): void;
  translate(x: number, y: number): void;
  /** C dizesinin baytları (sonlandırıcı hariç) */
  bytes(ptr: number): Uint8Array;
  warn(message: string): void;
}

const LINE_FEED = 10;

/** Onaltılık satır verisini piksel dizisine açar (satır başına ceil(w/8) bayt, yüksek bit = sol). */
export function decodeGlyph(hex: string, width: number, height: number): Uint8Array {
  const bits = new Uint8Array(width * height);
  const rowBytes = Math.ceil(width / 8);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const byte = parseInt(hex.substr((y * rowBytes + (x >> 3)) * 2, 2), 16);
      if (byte & (0x80 >> (x & 7))) bits[y * width + x] = 1;
    }
  }
  return bits;
}

export function glutTextImports(fonts: FontData, host: TextHost) {
  const bitmapFonts = new Map(fonts.BITMAP_FONTS.map((f) => [f.id, f]));
  const strokeFonts = new Map(fonts.STROKE_FONTS.map((f) => [f.id, f]));
  const decoded = new Map<string, Uint8Array>();
  const warned = new Set<number>();
  const EMPTY = new Uint8Array(0);

  const bitmapFont = (id: number) => {
    const f = bitmapFonts.get(id);
    if (!f && !warned.has(id)) {
      warned.add(id);
      host.warn(`glutBitmap*: tanınmayan yazı tipi (${id}); GLUT_BITMAP_* sabitlerinden birini verin`);
    }
    return f;
  };
  const strokeFont = (id: number) => {
    const f = strokeFonts.get(id);
    if (!f && !warned.has(id)) {
      warned.add(id);
      host.warn(`glutStroke*: tanınmayan yazı tipi (${id}); GLUT_STROKE_ROMAN ya da GLUT_STROKE_MONO_ROMAN verin`);
    }
    return f;
  };

  /** Tek bitmap karakter; ilerlemeyi döndürür (FreeGLUT: 1..255, 0 yok sayılır) */
  const bitmapChar = (font: NonNullable<ReturnType<typeof bitmapFont>>, c: number): number => {
    if (c < 1 || c > 255) return 0;
    const g = font.glyphs[c];
    const advance = g[0];
    if (g.length === 1) {
      host.bitmap(0, 0, 0, 0, advance, 0, EMPTY);
    } else {
      const [, x, y, w, h, hex] = g;
      const key = `${font.id}:${c}`;
      let bits = decoded.get(key);
      if (!bits) decoded.set(key, (bits = decodeGlyph(hex, w, h)));
      host.bitmap(w, h, -x || 0, -y || 0, advance, 0, bits); // -0 değil 0
    }
    return advance;
  };

  const strokeChar = (font: NonNullable<ReturnType<typeof strokeFont>>, c: number): number => {
    const g = c >= 0 && c < font.glyphs.length ? font.glyphs[c] : undefined;
    if (!g) return 0;
    for (const strip of g[2]) host.lineStrip(strip);
    host.translate(g[0], 0);
    return g[0];
  };

  /** Satırların en uzununun genişliği ('\n' satır sonu) */
  const longestLine = (bytes: Uint8Array, width: (c: number) => number): number => {
    let longest = 0;
    let line = 0;
    for (const c of bytes) {
      if (c === LINE_FEED) {
        longest = Math.max(longest, line);
        line = 0;
      } else line += width(c);
    }
    return Math.max(longest, line);
  };

  return {
    glutBitmapCharacter: (id: number, c: number) => {
      const f = bitmapFont(id);
      if (f) bitmapChar(f, c);
    },
    glutBitmapString: (id: number, ptr: number) => {
      const f = bitmapFont(id);
      if (!f || !ptr) return;
      let x = 0;
      for (const c of host.bytes(ptr)) {
        if (c === LINE_FEED) {
          host.bitmap(0, 0, 0, 0, -x, -f.height, EMPTY); // satır başına dön, bir satır aşağı
          x = 0;
        } else x += bitmapChar(f, c);
      }
    },
    glutBitmapWidth: (id: number, c: number) => {
      const f = bitmapFont(id);
      return f && c >= 1 && c <= 255 ? f.glyphs[c][0] : 0;
    },
    glutBitmapLength: (id: number, ptr: number) => {
      const f = bitmapFont(id);
      if (!f || !ptr) return 0;
      return longestLine(host.bytes(ptr), (c) => (c >= 1 && c <= 255 ? f.glyphs[c][0] : 0));
    },
    glutBitmapHeight: (id: number) => bitmapFont(id)?.height ?? 0,

    glutStrokeCharacter: (id: number, c: number) => {
      const f = strokeFont(id);
      if (f) strokeChar(f, c);
    },
    glutStrokeString: (id: number, ptr: number) => {
      const f = strokeFont(id);
      if (!f || !ptr) return;
      let length = 0;
      for (const c of host.bytes(ptr)) {
        if (c >= f.glyphs.length) continue;
        if (c === LINE_FEED) {
          host.translate(-length, -f.height);
          length = 0;
        } else length += strokeChar(f, c);
      }
    },
    glutStrokeWidth: (id: number, c: number) => {
      const f = strokeFont(id);
      return f && c >= 0 && c < f.glyphs.length ? f.glyphs[c][1] : 0;
    },
    glutStrokeWidthf: (id: number, c: number) => {
      const f = strokeFont(id);
      return f && c >= 0 && c < f.glyphs.length ? f.glyphs[c][0] : 0;
    },
    glutStrokeLength: (id: number, ptr: number) => {
      const f = strokeFont(id);
      if (!f || !ptr) return 0;
      return Math.floor(longestLine(host.bytes(ptr), (c) => (c < f.glyphs.length ? f.glyphs[c][0] : 0)) + 0.5);
    },
    glutStrokeLengthf: (id: number, ptr: number) => {
      const f = strokeFont(id);
      if (!f || !ptr) return 0;
      return longestLine(host.bytes(ptr), (c) => (c < f.glyphs.length ? f.glyphs[c][0] : 0));
    },
    glutStrokeHeight: (id: number) => strokeFont(id)?.height ?? 0,
  };
}

/** Programın içe aktardığı adlardan biri yazı fonksiyonuysa yazı tipi verisi yüklenmeli. */
export const TEXT_FUNCTIONS = [
  "glutBitmapCharacter", "glutBitmapString", "glutBitmapWidth", "glutBitmapLength", "glutBitmapHeight",
  "glutStrokeCharacter", "glutStrokeString", "glutStrokeWidth", "glutStrokeWidthf", "glutStrokeLength",
  "glutStrokeLengthf", "glutStrokeHeight",
] as const;
