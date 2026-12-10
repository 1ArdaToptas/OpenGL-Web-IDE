// Eski OpenGL doku kaplamasının (glTexImage2D, glTexParameter, gluBuild2DMipmaps) WebGL'siz, saf kısmı:
// piksel aktarımı (GL_UNPACK_ALIGNMENT, kaynak biçimi → RGBA), iç biçim (GL_RGB, 3, GL_LUMINANCE...), masaüstü GL'in
// doku tamlığı (texture completeness) kuralı ve GLU'nun mipmap üretimi. legacyGL.ts bunları WebGL2'ye bağlar.

export const TX = {
  TEXTURE_1D: 0x0de0, TEXTURE_2D: 0x0de1, TEXTURE: 0x1702,
  TEXTURE_MAG_FILTER: 0x2800, TEXTURE_MIN_FILTER: 0x2801, TEXTURE_WRAP_S: 0x2802, TEXTURE_WRAP_T: 0x2803,
  TEXTURE_BORDER_COLOR: 0x1004, GENERATE_MIPMAP: 0x8191,
  NEAREST: 0x2600, LINEAR: 0x2601,
  NEAREST_MIPMAP_NEAREST: 0x2700, LINEAR_MIPMAP_NEAREST: 0x2701, NEAREST_MIPMAP_LINEAR: 0x2702, LINEAR_MIPMAP_LINEAR: 0x2703,
  CLAMP: 0x2900, REPEAT: 0x2901, CLAMP_TO_BORDER: 0x812d, CLAMP_TO_EDGE: 0x812f, MIRRORED_REPEAT: 0x8370,
  TEXTURE_ENV: 0x2300, TEXTURE_ENV_MODE: 0x2200, TEXTURE_ENV_COLOR: 0x2201,
  MODULATE: 0x2100, DECAL: 0x2101, REPLACE: 0x1e01, BLEND: 0x0be2, ADD: 0x0104,
  RED: 0x1903, ALPHA: 0x1906, RGB: 0x1907, RGBA: 0x1908, LUMINANCE: 0x1909, LUMINANCE_ALPHA: 0x190a,
  BGR: 0x80e0, BGRA: 0x80e1, UNSIGNED_BYTE: 0x1401,
  TEXTURE_BINDING_2D: 0x8069, MAX_TEXTURE_SIZE: 0x0d33,
} as const;

/** Dokunun temel iç biçimi: doku ortamı (glTexEnv) denklemi buna göre seçilir. */
export type Base = "L" | "LA" | "RGB" | "RGBA" | "A";

/** glTexImage2D'nin internalformat argümanı → temel biçim (eski 1..4 sayıları ve boyutlu biçimler dahil); bilinmiyorsa null. */
export function baseFormat(internal: number): Base | null {
  if (internal === 1 || internal === TX.LUMINANCE || (internal >= 0x803f && internal <= 0x8042)) return "L";
  if (internal === 2 || internal === TX.LUMINANCE_ALPHA || (internal >= 0x8043 && internal <= 0x8048)) return "LA";
  if (internal === 3 || internal === TX.RGB || internal === 0x2a10 || (internal >= 0x804f && internal <= 0x8054)) return "RGB";
  if (internal === 4 || internal === TX.RGBA || (internal >= 0x8055 && internal <= 0x805b)) return "RGBA";
  if (internal === TX.ALPHA || (internal >= 0x803b && internal <= 0x803e)) return "A";
  return null;
}

/** Kaynak (format) piksel başına bileşen sayısı; desteklenmiyorsa 0. */
export function components(format: number): number {
  switch (format) {
    case TX.RED: case TX.ALPHA: case TX.LUMINANCE: return 1;
    case TX.LUMINANCE_ALPHA: return 2;
    case TX.RGB: case TX.BGR: return 3;
    case TX.RGBA: case TX.BGRA: return 4;
    default: return 0;
  }
}

/** GL_UNSIGNED_BYTE görüntünün bellekte kapladığı bayt (satırlar GL_UNPACK_ALIGNMENT'e hizalı; son satır dolgusuz). */
export function imageBytes(w: number, h: number, format: number, alignment: number): number {
  const c = components(format);
  if (w <= 0 || h <= 0 || !c) return 0;
  const stride = Math.ceil((w * c) / alignment) * alignment;
  return stride * (h - 1) + w * c;
}

/**
 * Piksel aktarımı: bellekteki görüntü (satır 0 = alt) → sıkı RGBA8. OpenGL kuralı: LUMINANCE → (L, L, L, 1),
 * ALPHA → (0, 0, 0, A), RED → (R, 0, 0, 1); BGR/BGRA yer değiştirir. Satır adımı GL_UNPACK_ALIGNMENT'e göre.
 */
export function unpackRGBA(src: Uint8Array, w: number, h: number, format: number, alignment: number): Uint8Array {
  const c = components(format);
  const out = new Uint8Array(w * h * 4);
  const stride = Math.ceil((w * c) / alignment) * alignment;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = y * stride + x * c;
      const d = (y * w + x) * 4;
      let r = 0, g = 0, b = 0, a = 255;
      switch (format) {
        case TX.RGB: [r, g, b] = [src[s], src[s + 1], src[s + 2]]; break;
        case TX.RGBA: [r, g, b, a] = [src[s], src[s + 1], src[s + 2], src[s + 3]]; break;
        case TX.BGR: [r, g, b] = [src[s + 2], src[s + 1], src[s]]; break;
        case TX.BGRA: [r, g, b, a] = [src[s + 2], src[s + 1], src[s], src[s + 3]]; break;
        case TX.LUMINANCE: r = g = b = src[s]; break;
        case TX.LUMINANCE_ALPHA: r = g = b = src[s]; a = src[s + 1]; break;
        case TX.ALPHA: a = src[s]; break;
        case TX.RED: r = src[s]; break;
      }
      out[d] = r; out[d + 1] = g; out[d + 2] = b; out[d + 3] = a;
    }
  }
  return out;
}

/**
 * RGBA → iç biçim (yerinde): L = R, RGB'de alfa yok (1), A'da renk yok. WebGL'e her zaman RGBA8 yüklenir;
 * gölgelendirici temel biçime göre doku ortamı denklemini seçer.
 */
export function applyBase(rgba: Uint8Array, base: Base): Uint8Array {
  for (let i = 0; i < rgba.length; i += 4) {
    if (base === "L" || base === "LA") rgba[i + 1] = rgba[i + 2] = rgba[i];
    if (base === "L" || base === "RGB") rgba[i + 3] = 255;
    if (base === "A") rgba[i] = rgba[i + 1] = rgba[i + 2] = 0;
  }
  return rgba;
}

export interface Level {
  w: number;
  h: number;
  base: Base;
}

export const isMipmapFilter = (min: number) => min >= TX.NEAREST_MIPMAP_NEAREST && min <= TX.LINEAR_MIPMAP_LINEAR;

/**
 * Masaüstü OpenGL doku tamlığı: küçültme süzgeci mipmap istiyorsa (varsayılan GL_NEAREST_MIPMAP_LINEAR!) 0..log2(max)
 * düzeylerinin hepsi doğru boyut ve aynı biçimde tanımlı olmalı. Tam olmayan dokuda OpenGL dokuyu kapalı sayar
 * (çokgen dokusuz, kendi rengiyle çizilir) — WebGL ise siyah örnekler; bu yüzden tamlığı kendimiz sınarız.
 */
export function isComplete(levels: readonly (Level | undefined)[], minFilter: number): boolean {
  const l0 = levels[0];
  if (!l0 || l0.w <= 0 || l0.h <= 0) return false;
  if (!isMipmapFilter(minFilter)) return true;
  const n = Math.floor(Math.log2(Math.max(l0.w, l0.h)));
  for (let i = 1; i <= n; i++) {
    const l = levels[i];
    if (!l || l.w !== Math.max(1, l0.w >> i) || l.h !== Math.max(1, l0.h >> i) || l.base !== l0.base) return false;
  }
  return true;
}

/** GLU (SGI) nearestPower: en yakın 2'nin kuvveti — üst iki bit "11" ise yukarı yuvarlar (3 → 4, 6 → 8, 5 → 4). */
export function nearestPower(value: number): number {
  if (value <= 0) return 1;
  let i = 1;
  let v = value;
  for (;;) {
    if (v === 1) return i;
    if (v === 3) return i * 4;
    v >>= 1;
    i *= 2;
  }
}

/** gluScaleImage benzeri alan ağırlıklı (kutu) yeniden örnekleme; RGBA8. */
export function scaleImage(src: Uint8Array, w: number, h: number, nw: number, nh: number): Uint8Array {
  const out = new Uint8Array(nw * nh * 4);
  const sx = w / nw;
  const sy = h / nh;
  for (let y = 0; y < nh; y++) {
    const y0 = y * sy, y1 = y0 + sy;
    for (let x = 0; x < nw; x++) {
      const x0 = x * sx, x1 = x0 + sx;
      const acc = [0, 0, 0, 0];
      let area = 0;
      for (let j = Math.floor(y0); j < Math.min(h, Math.ceil(y1)); j++) {
        const wy = Math.min(y1, j + 1) - Math.max(y0, j);
        for (let i = Math.floor(x0); i < Math.min(w, Math.ceil(x1)); i++) {
          const wgt = wy * (Math.min(x1, i + 1) - Math.max(x0, i));
          const s = (j * w + i) * 4;
          for (let k = 0; k < 4; k++) acc[k] += src[s + k] * wgt;
          area += wgt;
        }
      }
      for (let k = 0; k < 4; k++) out[(y * nw + x) * 4 + k] = Math.round(acc[k] / area);
    }
  }
  return out;
}

/** Bir alt mipmap düzeyi: 2x2 (tek boyutluysa 2x1) kutu ortalaması, GLU'daki gibi yuvarlamalı. */
export function halve(src: Uint8Array, w: number, h: number): { w: number; h: number; data: Uint8Array } {
  const nw = Math.max(1, w >> 1);
  const nh = Math.max(1, h >> 1);
  const out = new Uint8Array(nw * nh * 4);
  const px = (x: number, y: number, k: number) => src[(Math.min(y, h - 1) * w + Math.min(x, w - 1)) * 4 + k];
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      const [x0, y0] = [w > 1 ? 2 * x : x, h > 1 ? 2 * y : y];
      for (let k = 0; k < 4; k++) {
        if (w > 1 && h > 1) out[(y * nw + x) * 4 + k] = (px(x0, y0, k) + px(x0 + 1, y0, k) + px(x0, y0 + 1, k) + px(x0 + 1, y0 + 1, k) + 2) >> 2;
        else if (w > 1) out[(y * nw + x) * 4 + k] = (px(x0, y0, k) + px(x0 + 1, y0, k) + 1) >> 1;
        else out[(y * nw + x) * 4 + k] = (px(x0, y0, k) + px(x0, y0 + 1, k) + 1) >> 1;
      }
    }
  }
  return { w: nw, h: nh, data: out };
}

/** Düzey 0'dan 1x1'e kadar tüm mipmap zinciri. */
export function mipChain(data: Uint8Array, w: number, h: number): { w: number; h: number; data: Uint8Array }[] {
  const levels = [{ w, h, data }];
  while (levels.at(-1)!.w > 1 || levels.at(-1)!.h > 1) {
    const l = levels.at(-1)!;
    levels.push(halve(l.data, l.w, l.h));
  }
  return levels;
}

/**
 * gluBuild2DMipmaps: boyutlar 2'nin kuvveti değilse (ya da en büyük doku boyutunu aşıyorsa) GLU gibi en yakın
 * 2'nin kuvvetine ölçeklenir, sonra 1x1'e kadar küçültülür.
 */
export function gluMipmaps(rgba: Uint8Array, w: number, h: number, maxSize: number) {
  let nw = nearestPower(w);
  let nh = nearestPower(h);
  while (nw > maxSize) nw >>= 1;
  while (nh > maxSize) nh >>= 1;
  const base = nw === w && nh === h ? rgba : scaleImage(rgba, w, h, nw, nh);
  return mipChain(base, nw, nh);
}

/**
 * Sarma kipi → WebGL. GL_CLAMP ve GL_CLAMP_TO_BORDER WebGL'de yok: GL_CLAMP_TO_EDGE gibi davranır (kenarlık rengi
 * karışmaz; masaüstünde GL_LINEAR + GL_CLAMP kenarda kenarlık rengine — varsayılan siyah — doğru yarı yarıya karışır).
 */
export function wrapToWebGL(mode: number): number | null {
  if (mode === TX.REPEAT || mode === TX.MIRRORED_REPEAT || mode === TX.CLAMP_TO_EDGE) return mode;
  if (mode === TX.CLAMP || mode === TX.CLAMP_TO_BORDER) return TX.CLAMP_TO_EDGE;
  return null;
}

/** glTexEnv kipi → gölgelendiricideki kod (0 MODULATE, 1 REPLACE, 2 DECAL, 3 BLEND, 4 ADD); bilinmiyorsa -1. */
export function envCode(mode: number): number {
  return ([TX.MODULATE, TX.REPLACE, TX.DECAL, TX.BLEND, TX.ADD] as number[]).indexOf(mode);
}

/** Temel biçim → gölgelendiricideki kod: 0 renk (L, RGB), 1 renk + alfa (LA, RGBA), 2 yalnız alfa (A). */
export const baseCode = (b: Base) => (b === "L" || b === "RGB" ? 0 : b === "A" ? 2 : 1);
