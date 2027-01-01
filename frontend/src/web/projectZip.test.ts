import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ImportRejected, MAX_PROJECT_BYTES, exportZip, importZip, prepareFile, safeSegment } from "./projectZip";

const MAIN = "#include <GL/freeglut.h>\r\nint main(void){return 0;} // çğıöşü\n";
const PPM = new Uint8Array([0x50, 0x36, 0x00, 0xff, 0x0a]);

describe("projectZip", () => {
  it("dışa aktarılan proje geri yüklenince birebir aynı (metin, satır sonları, ikili, boş dosya, profil)", () => {
    const files = { "src/main.c": MAIN, "src/alt/a.h": "", "shaders/a.vert": "#version 330 core\n", "src/doku.ppm": PPM };
    const r = importZip(exportZip("odev", "modern", files), "baska-ad.zip");
    expect(r).toEqual({ name: "odev", profile: "modern", files, skipped: [], renamed: [] });
  });

  it("ZIP kökte proje klasörleri + oglide.json içerir (başka araçla da okunur)", () => {
    expect(Object.keys(unzipSync(exportZip("p", "legacy", { "src/main.c": "x" }))).sort()).toEqual(["oglide.json", "src/main.c"]);
  });

  it("yabancı ZIP: üst klasör atılır, kaynaklar src/, shader'lar shaders/ altına; desteklenmeyen listelenir; çöp sessiz", () => {
    const zip = zipSync({
      "Ödev 1/main.cpp": strToU8("#include <GLFW/glfw3.h>\nint main(){}"),
      "Ödev 1/kedi resmi.bmp": PPM,
      "Ödev 1/a.frag": strToU8("void main(){}"),
      "Ödev 1/CMakeLists.txt": strToU8("x"),
      "Ödev 1/odev.exe": PPM,
      "__MACOSX/Ödev 1/._main.cpp": PPM,
      "Ödev 1/.DS_Store": PPM,
    });
    const r = importZip(zip, "Ödev 1.zip");
    expect(r.name).toBe("Odev_1");
    expect(r.profile).toBe("modern");
    expect(Object.keys(r.files).sort()).toEqual(["shaders/a.frag", "src/CMakeLists.txt", "src/kedi_resmi.bmp", "src/main.cpp"]);
    expect(r.skipped).toEqual(["odev.exe"]);
    expect(r.renamed).toEqual([{ from: "kedi resmi.bmp", to: "src/kedi_resmi.bmp" }]);
  });

  it("Windows ters bölüsü ve 1254 kodlu Türkçe metin okunur", () => {
    const r = importZip(zipSync({ "src\\main.c": new Uint8Array([0x2f, 0x2f, 0xfe, 0xf0]) }), "a.zip");
    expect(r.files).toEqual({ "src/main.c": "//şğ" });
  });

  it("dışarı çıkan yollar alınmaz", () => {
    const r = importZip(zipSync({ "src/main.c": strToU8("x"), "../kacak.c": strToU8("x"), "src/../../k.c": strToU8("x") }), "a.zip");
    expect(Object.keys(r.files)).toEqual(["src/main.c"]);
    expect(r.skipped).toHaveLength(2);
  });

  it("bozuk ZIP, kaynaksız ZIP ve sıkıştırma bombası anlaşılır hatayla reddedilir", () => {
    expect(() => importZip(strToU8("zip değil"), "a.zip")).toThrow(/açılamadı/);
    expect(() => importZip(zipSync({ "oku.txt": strToU8("x") }), "a.zip")).toThrow(/kaynak dosyası/);
    const bomb = zipSync({ "src/main.c": strToU8("x"), "src/b.ppm": new Uint8Array(MAX_PROJECT_BYTES) });
    expect(bomb.length).toBeLessThan(100_000);
    expect(() => importZip(bomb, "a.zip")).toThrow(/çok büyük/);
  });

  it("tek dosya: ad düzeltilir, 1 MB üstü metin ve yabancı tür reddedilir, resim kabul edilir", () => {
    expect(prepareFile("Doku Resmi.BMP", PPM)).toEqual({ path: "src/Doku_Resmi.BMP", content: PPM });
    expect(() => prepareFile("a.c", new Uint8Array(1_000_001).fill(65))).toThrow(ImportRejected);
    expect(prepareFile("MAIN.C", strToU8("x")).path).toBe("src/MAIN.c");
    expect(() => prepareFile("a.png", PPM)).toThrow(/uzantı/);
    expect(safeSegment("main.c")).toBe("main.c");
  });
});
