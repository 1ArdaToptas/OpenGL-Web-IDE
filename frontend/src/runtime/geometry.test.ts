import { describe, expect, it } from "vitest";
import { GL, primitiveToGeometry, stippleDistances, thickSegment, type Vertex } from "./geometry";
import * as M from "./matrix";

const v = (x: number, y: number): Vertex => [x, y, 0, 1, 1, 1, 1, 1];

describe("matrix", () => {
  it("ortho(-1,1,-1,1,-1,1) birim matristir (z dışında)", () => {
    const m = [...M.ortho(-1, 1, -1, 1, -1, 1)].map((x) => x + 0); // -0 → 0
    expect(m).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1]);
  });

  it("z ekseninde 90° dönüş (1,0)→(0,1)", () => {
    const [x, y] = M.transform(M.rotate(90, 0, 0, 1), 1, 0, 0);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
  });

  it("çarpım sırası OpenGL ile aynı: T*R noktayı önce döndürür sonra taşır", () => {
    const m = M.multiply(M.translate(5, 0, 0), M.rotate(90, 0, 0, 1));
    const [x, y] = M.transform(m, 1, 0, 0);
    expect(x).toBeCloseTo(5);
    expect(y).toBeCloseTo(1);
  });

  it("ölçekleme", () => {
    expect(M.transform(M.scale(2, 3, 1), 1, 1, 0).slice(0, 2)).toEqual([2, 3]);
  });
});

describe("primitiveToGeometry", () => {
  const quad = [v(0, 0), v(1, 0), v(1, 1), v(0, 1)];

  it("GL_QUADS dolu: 2 üçgen", () => {
    const g = primitiveToGeometry(GL.QUADS, quad, GL.FILL);
    expect(g.triangles).toHaveLength(6);
    expect(g.lines).toHaveLength(0);
  });

  it("GL_QUADS + glPolygonMode(GL_LINE): 4 kenar, üçgen yok", () => {
    const g = primitiveToGeometry(GL.QUADS, quad, GL.LINE);
    expect(g.triangles).toHaveLength(0);
    expect(g.lines).toHaveLength(4);
  });

  it("GL_POLYGON altıgen: fan üçgenleme (4 üçgen), tel kafeste 6 kenar", () => {
    const hex = Array.from({ length: 6 }, (_, i) => v(Math.cos(i), Math.sin(i)));
    expect(primitiveToGeometry(GL.POLYGON, hex, GL.FILL).triangles).toHaveLength(12);
    expect(primitiveToGeometry(GL.POLYGON, hex, GL.LINE).lines).toHaveLength(6);
  });

  it("GL_TRIANGLE_FAN ve GL_TRIANGLE_STRIP", () => {
    const five = [v(0, 0), v(1, 0), v(1, 1), v(0, 1), v(-1, 1)];
    expect(primitiveToGeometry(GL.TRIANGLE_FAN, five, GL.FILL).triangles).toHaveLength(9);
    expect(primitiveToGeometry(GL.TRIANGLE_STRIP, five, GL.FILL).triangles).toHaveLength(9);
  });

  it("GL_LINE_LOOP kapanır, GL_LINE_STRIP kapanmaz", () => {
    expect(primitiveToGeometry(GL.LINE_LOOP, quad, GL.FILL).lines).toHaveLength(4);
    expect(primitiveToGeometry(GL.LINE_STRIP, quad, GL.FILL).lines).toHaveLength(3);
  });

  it("GL_LINES tek sayıda köşede artanı yok sayar", () => {
    expect(primitiveToGeometry(GL.LINES, [v(0, 0), v(1, 0), v(2, 0)], GL.FILL).lines).toHaveLength(1);
  });

  it("GL_POINTS ve glPolygonMode(GL_POINT)", () => {
    expect(primitiveToGeometry(GL.POINTS, quad, GL.FILL).points).toHaveLength(4);
    expect(primitiveToGeometry(GL.QUADS, quad, GL.POINT).points).toHaveLength(4);
  });

  it("eksik köşeli GL_TRIANGLES hata vermez", () => {
    expect(primitiveToGeometry(GL.TRIANGLES, [v(0, 0), v(1, 0)], GL.FILL).triangles).toHaveLength(0);
  });
});

describe("thickSegment", () => {
  it("yatay 4 px çizgi viewport'ta tam 4 piksel kalınlığındadır", () => {
    const tris = thickSegment(v(-0.5, 0), v(0.5, 0), 4, [800, 600]);
    expect(tris).toHaveLength(6);
    const ys = tris.map((p) => p[1]);
    const thicknessPx = ((Math.max(...ys) - Math.min(...ys)) * 600) / 2;
    expect(thicknessPx).toBeCloseTo(4);
  });

  it("OpenGL kuralı: çizgi yan eksende genişler — 45° çizgi dikey yönde tam 4 px (parallelkenar), uçlar dik değil", () => {
    // (0,0)→(0.5,0.5), 800x800: x-ana eksen sayılır (|dx| = |dy|) → yalnız y'de ±2 px
    const tris = thickSegment(v(0, 0), v(0.5, 0.5), 4, [800, 800]);
    const xs = [...new Set(tris.map((p) => +p[0].toFixed(6)))].sort();
    expect(xs).toEqual([0, 0.5]); // x hiç kaymaz
    const ysAt0 = tris.filter((p) => Math.abs(p[0]) < 1e-9).map((p) => (p[1] * 800) / 2);
    expect(Math.max(...ysAt0) - Math.min(...ysAt0)).toBeCloseTo(4);
  });

  it("dik çizgi x yönünde genişler", () => {
    const tris = thickSegment(v(0, -0.5), v(0, 0.5), 6, [600, 600]);
    const xs = tris.map((p) => (p[0] * 600) / 2);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(6);
    expect(new Set(tris.map((p) => +p[1].toFixed(6)))).toEqual(new Set([-0.5, 0.5]));
  });

  it("renkleri uçlardan taşır", () => {
    const a: Vertex = [0, 0, 0, 1, 1, 0, 0, 1];
    const b: Vertex = [1, 0, 0, 1, 0, 0, 1, 1];
    const tris = thickSegment(a, b, 3, [100, 100]);
    expect(tris[0].slice(4)).toEqual([1, 0, 0, 1]);
    expect(tris[2].slice(4)).toEqual([0, 0, 1, 1]);
  });
});

// Renkli köşe: rengi id'den (kırmızı kanalı = id/10) — hangi köşenin rengi kullanıldı anlaşılsın
const cv = (id: number, x = id, y = 0): Vertex => [x, y, 0, 1, id / 10, 0, 0, 1];
const red = (p: Vertex) => Math.round(p[4] * 10);

describe("glShadeModel(GL_FLAT): ilkel, belirleyici (provoking) köşenin rengini alır", () => {
  const flat = { flat: true };

  it("GL_TRIANGLES: her üçgen son köşesinin rengiyle", () => {
    const g = primitiveToGeometry(GL.TRIANGLES, [cv(1), cv(2), cv(3), cv(4), cv(5), cv(6)], GL.FILL, flat);
    expect(g.triangles.map(red)).toEqual([3, 3, 3, 6, 6, 6]);
    expect(g.triangles.map((p) => p[0])).toEqual([1, 2, 3, 4, 5, 6]); // konumlar değişmez
  });

  it("GL_TRIANGLE_STRIP ve GL_TRIANGLE_FAN: i. üçgen i+2. köşenin rengiyle", () => {
    expect(primitiveToGeometry(GL.TRIANGLE_STRIP, [cv(1), cv(2), cv(3), cv(4)], GL.FILL, flat).triangles.map(red))
      .toEqual([3, 3, 3, 4, 4, 4]);
    expect(primitiveToGeometry(GL.TRIANGLE_FAN, [cv(1), cv(2), cv(3), cv(4)], GL.FILL, flat).triangles.map(red))
      .toEqual([3, 3, 3, 4, 4, 4]);
  });

  it("GL_QUADS son, GL_POLYGON ilk köşenin rengiyle", () => {
    expect(new Set(primitiveToGeometry(GL.QUADS, [cv(1), cv(2), cv(3), cv(4)], GL.FILL, flat).triangles.map(red)))
      .toEqual(new Set([4]));
    expect(new Set(primitiveToGeometry(GL.POLYGON, [cv(1), cv(2), cv(3), cv(4), cv(5)], GL.FILL, flat).triangles.map(red)))
      .toEqual(new Set([1]));
  });

  it("çizgiler: GL_LINES ikinci köşe; şerit i+1; döngünün kapanış parçası ilk köşe", () => {
    const seg = (mode: number, n: number) =>
      primitiveToGeometry(mode, [...Array(n)].map((_, i) => cv(i + 1)), GL.FILL, flat).lines.map((s) => s.map(red));
    expect(seg(GL.LINES, 4)).toEqual([[2, 2], [4, 4]]);
    expect(seg(GL.LINE_STRIP, 3)).toEqual([[2, 2], [3, 3]]);
    expect(seg(GL.LINE_LOOP, 3)).toEqual([[2, 2], [3, 3], [1, 1]]);
  });

  it("tel kafes (GL_LINE) kenarları da çokgenin rengini alır", () => {
    const g = primitiveToGeometry(GL.TRIANGLES, [cv(1), cv(2), cv(3)], GL.LINE, flat);
    expect(g.lines.flat().map(red)).toEqual([3, 3, 3, 3, 3, 3]);
  });

  it("varsayılan (GL_SMOOTH) renkleri köşe köşe korur", () => {
    expect(primitiveToGeometry(GL.TRIANGLES, [cv(1), cv(2), cv(3)], GL.FILL).triangles.map(red)).toEqual([1, 2, 3]);
  });
});

describe("stippleDistances (glLineStipple sayacı, piksel)", () => {
  // NDC'de 0.5 birim, 200 px genişlikte 50 px
  const a = cv(1, -0.5), b = cv(2, 0), c = cv(3, 0.5);

  it("şeritte sayaç parçalar boyunca sürer", () => {
    expect(stippleDistances([[a, b], [b, c]], [200, 200], true)).toEqual([[0, 50], [50, 100]]);
  });

  it("GL_LINES'ta her parça sıfırdan başlar", () => {
    expect(stippleDistances([[a, b], [b, c]], [200, 200], false)).toEqual([[0, 50], [0, 50]]);
  });

  it("çapraz çizgide sayaç ana eksen boyunca piksel sayısıdır (OpenGL: parça başına bir), Öklid uzunluğu değil", () => {
    const p0 = cv(1, 0, 0), p1 = cv(2, 0.5, 0.5); // 200x200'de 50 px sağa, 50 px yukarı
    expect(stippleDistances([[p0, p1]], [200, 200], true)).toEqual([[0, 50]]); // 70.7 değil
  });

  it("w ile bölünmüş (NDC) konumu kullanır", () => {
    const far: Vertex = [0, 0, 0, 2, 1, 1, 1, 1];
    const far2: Vertex = [1, 0, 0, 2, 1, 1, 1, 1]; // NDC x = 0.5 → 50 px
    expect(stippleDistances([[far, far2]], [200, 200], true)).toEqual([[0, 50]]);
  });
});

describe("glEdgeFlag: tel kafeste gizli kenarlar", () => {
  const e = (x: number, flag: number): Vertex => [x, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, flag];
  it("bayrağı 0 olan köşeden başlayan kenar çizilmez (GL_POLYGON)", () => {
    const g = primitiveToGeometry(GL.POLYGON, [e(1, 1), e(2, 0), e(3, 1), e(4, 1)], GL.LINE);
    expect(g.lines.map(([a, b]) => [a[0], b[0]])).toEqual([[1, 2], [3, 4], [4, 1]]); // 2→3 gizli
  });
  it("şerit ve yelpazelerde kenar bayrağı yok sayılır (OpenGL kuralı)", () => {
    const g = primitiveToGeometry(GL.TRIANGLE_FAN, [e(1, 0), e(2, 0), e(3, 0)], GL.LINE);
    expect(g.lines).toHaveLength(3);
  });
  it("ekler (göz konumu) üçgenlemede korunur", () => {
    const g = primitiveToGeometry(GL.TRIANGLES, [e(1, 1), e(2, 1), e(3, 1)], GL.FILL, { flat: true });
    expect(g.triangles[0]).toHaveLength(13);
  });
});
