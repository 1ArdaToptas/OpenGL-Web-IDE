import { describe, expect, it } from "vitest";
import {
  TX, applyBase, baseCode, baseFormat, envCode, gluMipmaps, halve, imageBytes, isComplete, mipChain, nearestPower,
  scaleImage, unpackRGBA, wrapToWebGL,
} from "./texture";

describe("iç biçim (glTexImage2D internalformat)", () => {
  it("eski sayılar (1..4) ve adlı/boyutlu biçimler temel biçime çevrilir", () => {
    expect([1, 2, 3, 4].map(baseFormat)).toEqual(["L", "LA", "RGB", "RGBA"]);
    expect(baseFormat(TX.RGB)).toBe("RGB");
    expect(baseFormat(0x8051)).toBe("RGB"); // GL_RGB8
    expect(baseFormat(0x8058)).toBe("RGBA"); // GL_RGBA8
    expect(baseFormat(TX.LUMINANCE)).toBe("L");
    expect(baseFormat(TX.ALPHA)).toBe("A");
    expect(baseFormat(TX.BGR)).toBeNull(); // BGR yalnız kaynak biçimi olabilir
    expect(baseFormat(5)).toBeNull();
  });

  it("gölgelendirici kodları", () => {
    expect(["RGB", "L", "RGBA", "LA", "A"].map((b) => baseCode(b as never))).toEqual([0, 0, 1, 1, 2]);
    expect([TX.MODULATE, TX.REPLACE, TX.DECAL, TX.BLEND, TX.ADD, 0x1234].map(envCode)).toEqual([0, 1, 2, 3, 4, -1]);
  });
});

describe("piksel aktarımı", () => {
  it("GL_UNPACK_ALIGNMENT: 3 piksellik RGB satırı 9 bayt; hizalama 4'te satır 12 bayttan başlar", () => {
    // 3x2 RGB; satır 0: kırmızılar, satır 1: mavi, yeşil, beyaz
    const row0 = [255, 0, 0, 255, 0, 0, 255, 0, 0];
    const row1 = [0, 0, 255, 0, 255, 0, 255, 255, 255]; // mavi, yeşil, beyaz
    const aligned4 = new Uint8Array([...row0, 7, 7, 7, ...row1]); // 3 bayt dolgu
    const aligned1 = new Uint8Array([...row0, ...row1]);
    expect(imageBytes(3, 2, TX.RGB, 4)).toBe(21);
    expect(imageBytes(3, 2, TX.RGB, 1)).toBe(18);
    const a = unpackRGBA(aligned4, 3, 2, TX.RGB, 4);
    const b = unpackRGBA(aligned1, 3, 2, TX.RGB, 1);
    expect([...a]).toEqual([...b]);
    expect([...a.slice(12, 16)]).toEqual([0, 0, 255, 255]); // satır 1'in ilk pikseli mavi
    // Yanlış hizalama (programcı glPixelStorei çağırmamış): 2. satır kayar — masaüstü GL ile aynı bozulma
    expect([...unpackRGBA(aligned1, 3, 2, TX.RGB, 4).slice(12, 16)]).not.toEqual([0, 0, 255, 255]);
  });

  it("BGR / BGRA (BMP yükleyicileri) yer değiştirir; LUMINANCE ve ALPHA OpenGL kuralıyla açılır", () => {
    expect([...unpackRGBA(new Uint8Array([1, 2, 3]), 1, 1, TX.BGR, 1)]).toEqual([3, 2, 1, 255]);
    expect([...unpackRGBA(new Uint8Array([1, 2, 3, 4]), 1, 1, TX.BGRA, 1)]).toEqual([3, 2, 1, 4]);
    expect([...unpackRGBA(new Uint8Array([9]), 1, 1, TX.LUMINANCE, 1)]).toEqual([9, 9, 9, 255]);
    expect([...unpackRGBA(new Uint8Array([9, 5]), 1, 1, TX.LUMINANCE_ALPHA, 1)]).toEqual([9, 9, 9, 5]);
    expect([...unpackRGBA(new Uint8Array([9]), 1, 1, TX.ALPHA, 1)]).toEqual([0, 0, 0, 9]);
  });

  it("iç biçim uygulanır: RGB'de alfa 1, L = R, A'da renk yok", () => {
    expect([...applyBase(new Uint8Array([10, 20, 30, 40]), "RGB")]).toEqual([10, 20, 30, 255]);
    expect([...applyBase(new Uint8Array([10, 20, 30, 40]), "RGBA")]).toEqual([10, 20, 30, 40]);
    expect([...applyBase(new Uint8Array([10, 20, 30, 40]), "L")]).toEqual([10, 10, 10, 255]);
    expect([...applyBase(new Uint8Array([10, 20, 30, 40]), "LA")]).toEqual([10, 10, 10, 40]);
    expect([...applyBase(new Uint8Array([10, 20, 30, 40]), "A")]).toEqual([0, 0, 0, 40]);
  });
});

describe("doku tamlığı (masaüstü OpenGL kuralı)", () => {
  const lv = (w: number, h: number, base = "RGB" as const) => ({ w, h, base });

  it("varsayılan küçültme süzgeci (GL_NEAREST_MIPMAP_LINEAR) mipmap ister: tek düzeyli doku eksiktir", () => {
    expect(isComplete([lv(4, 4)], TX.NEAREST_MIPMAP_LINEAR)).toBe(false);
    expect(isComplete([lv(4, 4)], TX.LINEAR)).toBe(true);
    expect(isComplete([lv(4, 4)], TX.NEAREST)).toBe(true);
  });

  it("mipmap zinciri 1x1'e kadar doğru boyut ve aynı biçimde olmalı (NPOT ve dikdörtgen dahil)", () => {
    expect(isComplete([lv(4, 4), lv(2, 2), lv(1, 1)], TX.LINEAR_MIPMAP_LINEAR)).toBe(true);
    expect(isComplete([lv(4, 4), lv(2, 2)], TX.LINEAR_MIPMAP_LINEAR)).toBe(false);
    expect(isComplete([lv(4, 4), lv(2, 1), lv(1, 1)], TX.LINEAR_MIPMAP_LINEAR)).toBe(false);
    expect(isComplete([lv(4, 4), lv(2, 2, "RGBA" as never), lv(1, 1)], TX.LINEAR_MIPMAP_LINEAR)).toBe(false);
    expect(isComplete([lv(8, 2), lv(4, 1), lv(2, 1), lv(1, 1)], TX.NEAREST_MIPMAP_NEAREST)).toBe(true);
    expect(isComplete([lv(5, 3), lv(2, 1), lv(1, 1)], TX.LINEAR_MIPMAP_NEAREST)).toBe(true); // floor(5/2)=2
  });

  it("düzey 0 yoksa ya da boşsa doku kapalı", () => {
    expect(isComplete([], TX.LINEAR)).toBe(false);
    expect(isComplete([lv(0, 0)], TX.LINEAR)).toBe(false);
  });
});

describe("GLU mipmap üretimi", () => {
  it("nearestPower GLU (SGI) gibi yuvarlar", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 12, 40, 64, 100, 300].map(nearestPower)).toEqual([1, 2, 4, 4, 4, 8, 8, 16, 32, 64, 128, 256]);
  });

  it("halve: 2x2 kutu ortalaması (yuvarlamalı); tek boyutluda 2x1", () => {
    const px = (...v: number[]) => v.flatMap((c) => [c, c, c, 255]);
    expect([...halve(new Uint8Array(px(0, 255, 255, 255)), 2, 2).data]).toEqual(px(191));
    expect([...halve(new Uint8Array(px(10, 21)), 2, 1).data]).toEqual(px(16));
    expect([...halve(new Uint8Array(px(10, 21)), 1, 2).data]).toEqual(px(16));
  });

  it("zincir 1x1'e iner; NPOT girdi önce 2'nin kuvvetine ölçeklenir", () => {
    expect(mipChain(new Uint8Array(8 * 2 * 4), 8, 2).map((l) => [l.w, l.h])).toEqual([[8, 2], [4, 1], [2, 1], [1, 1]]);
    const levels = gluMipmaps(new Uint8Array(40 * 40 * 4).fill(200), 40, 40, 4096);
    expect(levels[0]).toMatchObject({ w: 32, h: 32 });
    expect(levels.length).toBe(6);
    expect(levels.every((l) => l.data.every((v) => v === 200))).toBe(true); // tek renk ölçeklemede korunur
    expect(gluMipmaps(new Uint8Array(64 * 64 * 4), 64, 64, 16)[0]).toMatchObject({ w: 16, h: 16 }); // en büyük boyut
  });

  it("scaleImage alan ağırlıklı ortalama alır", () => {
    const src = new Uint8Array([0, 0, 0, 0, 100, 100, 100, 100, 200, 200, 200, 200, 255, 255, 255, 255]); // 4x1
    expect([...scaleImage(src, 4, 1, 2, 1)]).toEqual([50, 50, 50, 50, 228, 228, 228, 228]);
  });
});

it("GL_CLAMP ve GL_CLAMP_TO_BORDER WebGL'de GL_CLAMP_TO_EDGE'e çevrilir; bilinmeyen kip reddedilir", () => {
  expect(wrapToWebGL(TX.REPEAT)).toBe(TX.REPEAT);
  expect(wrapToWebGL(TX.MIRRORED_REPEAT)).toBe(TX.MIRRORED_REPEAT);
  expect(wrapToWebGL(TX.CLAMP)).toBe(TX.CLAMP_TO_EDGE);
  expect(wrapToWebGL(TX.CLAMP_TO_BORDER)).toBe(TX.CLAMP_TO_EDGE);
  expect(wrapToWebGL(0x1234)).toBeNull();
});
