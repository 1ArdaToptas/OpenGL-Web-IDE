import { describe, expect, it } from "vitest";
import type { Diagnostic } from "../../lib/types";
import { MarkerSeverity, includeDecorations, languageFor, lineDecorations, toMarkers } from "./editorLogic";

describe("languageFor", () => {
  it.each([
    ["src/main.c", "oglide-c"],
    ["src/a.cpp", "oglide-cpp"],
    ["src/a.hpp", "oglide-cpp"],
    ["src/a.h", "oglide-cpp"],
    ["shaders/basic.vert", "oglide-glsl"],
    ["shaders/basic.frag", "oglide-glsl"],
    ["shaders/x.geom", "oglide-glsl"],
    ["shaders/x.glsl", "oglide-glsl"],
    ["src/notlar.txt", "plaintext"],
  ])("%s → %s", (path, lang) => expect(languageFor(path)).toBe(lang));
});

describe("toMarkers", () => {
  const diags: Diagnostic[] = [
    { file: "src/main.c", line: 12, col: 5, severity: "error", message: "'x' undeclared" },
    { file: "src/main.c", line: 3, col: 0, severity: "warning", message: "unused" },
    { file: "src/main.c", line: 12, col: 5, severity: "note", message: "each undeclared…" },
    { file: "src/util.h", line: 1, col: 1, severity: "error", message: "başka dosya" },
    { file: "", line: 0, col: 0, severity: "error", message: "ld returned 1 exit status" },
  ];

  it("yalnızca ilgili dosyanın teşhislerini işaretler", () => {
    expect(toMarkers(diags, "src/main.c")).toHaveLength(3);
    expect(toMarkers(diags, "src/util.h")).toHaveLength(1);
  });

  it("şiddeti Monaco seviyesine çevirir", () => {
    const m = toMarkers(diags, "src/main.c");
    expect(m.map((x) => x.severity)).toEqual([MarkerSeverity.Error, MarkerSeverity.Warning, MarkerSeverity.Info]);
  });

  it("sütun varsa o noktadan, yoksa satır başından işaretler", () => {
    const [err, warn] = toMarkers(diags, "src/main.c");
    expect(err).toMatchObject({ startLineNumber: 12, startColumn: 5, endLineNumber: 12, message: "'x' undeclared" });
    expect(err.endColumn).toBeGreaterThan(5);
    expect(warn).toMatchObject({ startLineNumber: 3, startColumn: 1 });
  });

  it("üzerine gelince Türkçe açıklama + özgün ileti gösterir; tanınmayan ileti olduğu gibi kalır", () => {
    const [m] = toMarkers(
      [{ file: "a.c", line: 1, col: 1, severity: "error", message: "use of undeclared identifier 'x'" }],
      "a.c",
    );
    expect(m.message).toMatch(/^'x' adı tanınmıyor.*\(Düzeltmek için: .*\)\nDerleyicinin özgün iletisi: use of undeclared identifier 'x'$/);
    expect(toMarkers(diags, "src/main.c")[0].message).toBe("'x' undeclared");
  });
});

describe("lineDecorations: hatalı satır belirgin", () => {
  const m = (line: number, severity: number) => ({
    severity, message: "m", startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 9, source: "gcc",
  });

  it("hatalı satırı tüm satır boyunca vurgular, kenar boşluğuna işaret ve satır sonuna 'N. satırda hata' koyar", () => {
    const [d] = lineDecorations([m(12, MarkerSeverity.Error)], (line) => (line === 12 ? 30 : 1));
    // Not satır sonunda (kodun önünde değil): 12. satırın son sütunu 30
    expect(d.range).toEqual({ startLineNumber: 12, startColumn: 30, endLineNumber: 12, endColumn: 30 });
    expect(d.options).toMatchObject({
      isWholeLine: true,
      className: "oglide-line-error",
      glyphMarginClassName: "oglide-glyph-error",
      lineNumberClassName: "oglide-linenum-error",
    });
    expect(d.options.after?.content).toContain("12. satırda hata");
  });

  it("aynı satırda hem hata hem uyarı varsa tek vurgu (hata) ve sayısı", () => {
    const ds = lineDecorations([m(3, MarkerSeverity.Warning), m(3, MarkerSeverity.Error), m(3, MarkerSeverity.Error)]);
    expect(ds).toHaveLength(1);
    expect(ds[0].options.after?.content).toContain("2 hata");
  });

  it("uyarı sarı; not (bilgi) vurgulanmaz", () => {
    const ds = lineDecorations([m(5, MarkerSeverity.Warning), m(6, MarkerSeverity.Info)]);
    expect(ds.map((d) => d.options.className)).toEqual(["oglide-line-warning"]);
    expect(ds[0].options.after?.content).toContain("5. satırda uyarı");
  });
});

describe("includeDecorations: kütüphane IDE'de var mı", () => {
  it("#include satırının sonuna Türkçe durum yazar (tarayıcı modu)", () => {
    const ds = includeDecorations('#include <GL/glut.h>\n#include <GL/glew.h>\n', ["src/main.c"], true);
    expect(ds.map((d) => d.options.after?.content)).toEqual([
      "  ✓ IDE'de var — GLUT: pencere, klavye, fare ve zamanlayıcı",
      "  ✗ IDE'de yok — modern OpenGL için <glad/gl.h> kullanın (GLEW ile aynı işi yapar)",
    ]);
    expect(ds.map((d) => d.options.after?.inlineClassName)).toEqual(["oglide-inc-ok", "oglide-inc-missing"]);
    expect(ds[0].range.startLineNumber).toBe(1);
  });

  it("yerel modda (gerçek kütüphaneler) yalnız projedeki dosya eksikse uyarır", () => {
    const ds = includeDecorations('#include <GL/glew.h>\n#include "yok.h"\n', ["src/main.c"], false);
    expect(ds).toHaveLength(1);
    expect(ds[0].options.after?.content).toContain("projede bulunamadı");
  });
});

describe("toMarkers: moda göre açıklama", () => {
  it("tarayıcı modunda eksik komut için 'tarayıcı sürümünde yok' der; yerel modda demez", () => {
    const d = [{ file: "a.c", line: 1, col: 1, severity: "error" as const, message: "call to undeclared function 'glutSolidSphere'" }];
    expect(toMarkers(d, "a.c", { web: true })[0].message).toContain("yerel modda");
    expect(toMarkers(d, "a.c", { web: false })[0].message).not.toContain("tarayıcı sürümünde");
  });
});
