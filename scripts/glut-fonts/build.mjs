// capture.exe çıktısından tarayıcı verisini üretir:
//   fonts.json → frontend/src/runtime/glutFontData.ts (tembel yüklenen veri modülü)
//   yazi.ppm   → frontend/e2e-web/fixtures/yazi-referans.png (E2E: gerçek OpenGL referansı)
// Kullanım: node build.mjs <capture çıktı klasörü>   (bkz. build.ps1)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const dir = process.argv[2];
if (!dir) throw new Error("kullanım: node build.mjs <klasör>");

const fonts = JSON.parse(readFileSync(join(dir, "fonts.json"), "utf8"));
// FreeGLUT lisansı aynen eklenir (MSYS2 paketinin COPYING dosyası)
const copying = readFileSync("C:/msys64/ucrt64/share/licenses/freeglut/COPYING", "utf8")
  .split(/\r?\n/)
  .map((l) => `//${l.trim() ? " " + l.replace(/^ {2}/, "").trimEnd() : ""}`)
  .join("\n")
  .trimEnd();
const header = `// ÜRETİLDİ — elle düzenlemeyin: scripts/glut-fonts (capture.c + build.mjs), kaynak MSYS2 FreeGLUT 3.8.0.
// GLUT bitmap ve stroke yazı tipleri; veri gerçek FreeGLUT çıktısından yakalanmıştır ve FreeGLUT'a aittir:
${copying}
//
// Bitmap glif: [ilerleme, x, y, genişlik, yükseklik, onaltılık satırlar] (x, y: raster konumuna göre sol alt köşe;
//   satırlar alttan üste, satır başına ceil(genişlik/8) bayt, yüksek bit = sol). Boş glif: [ilerleme].
// Stroke glif: [ilerleme (float), glutStrokeWidth (int), şeritler (x0,y0,x1,y1,… GL_LINE_STRIP)].
`;
writeFileSync(
  join(root, "frontend", "src", "runtime", "glutFontData.ts"),
  `${header}\nexport type BitmapGlyph = [number] | [number, number, number, number, number, string];\n` +
    `export type StrokeGlyph = [number, number, number[][]];\n` +
    `export const BITMAP_FONTS: { id: number; height: number; glyphs: BitmapGlyph[] }[] = ${JSON.stringify(fonts.bitmap)};\n` +
    `export const STROKE_FONTS: { id: number; height: number; glyphs: StrokeGlyph[] }[] = ${JSON.stringify(fonts.stroke)};\n`,
);

// PPM (P6) → PNG
const ppm = readFileSync(join(dir, "yazi.ppm"));
const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(ppm.subarray(0, 32).toString("latin1"));
const [w, h] = [Number(m[1]), Number(m[2])];
const pix = ppm.subarray(m[0].length);
const raw = Buffer.alloc((w * 3 + 1) * h);
for (let y = 0; y < h; y++) pix.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(w, 0);
ihdr.writeUInt32BE(h, 4);
ihdr.set([8, 2, 0, 0, 0], 8); // 8 bit RGB
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
mkdirSync(join(root, "frontend", "e2e-web", "fixtures"), { recursive: true });
writeFileSync(join(root, "frontend", "e2e-web", "fixtures", "yazi-referans.png"), png);
console.log(`glutFontData.ts + yazi-referans.png (${w}x${h}) yazıldı`);
