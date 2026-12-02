// glBegin/glEnd ilkellerinin WebGL'e çevrilmesi (saf, WebGL'siz test edilebilir).
// Köşeler kırpma uzayındadır: [x, y, z, w, r, g, b, a] (+ isteğe bağlı ekler: [8..11] göz uzayı konumu
// — glClipPlane için, [12] kenar bayrağı — glEdgeFlag için). Ekler dönüşümlerde korunur.
export type Vertex = number[];
export type Segment = [Vertex, Vertex];

export const GL = {
  POINTS: 0, LINES: 1, LINE_LOOP: 2, LINE_STRIP: 3, TRIANGLES: 4, TRIANGLE_STRIP: 5, TRIANGLE_FAN: 6,
  QUADS: 7, QUAD_STRIP: 8, POLYGON: 9,
  POINT: 0x1b00, LINE: 0x1b01, FILL: 0x1b02,
} as const;

export interface Geometry {
  triangles: Vertex[];
  lines: Segment[];
  points: Vertex[];
}

/** Köşenin rengini başka bir köşeninkiyle değiştirir (konum aynı kalır). */
const paint = (p: Vertex, from: Vertex): Vertex => [p[0], p[1], p[2], p[3], from[4], from[5], from[6], from[7], ...p.slice(8)];
/** glEdgeFlag(GL_FALSE) ile işaretlenen köşeden başlayan kenar tel kafeste çizilmez (yalnız bağımsız ilkellerde). */
const edgeOn = (p: Vertex) => p[12] !== 0;

/**
 * Bir ilkeli (glBegin kipi + glPolygonMode) çizilecek üçgen / çizgi / noktaya çevirir.
 * `flat` (glShadeModel(GL_FLAT)): her ilkel, OpenGL'in belirleyici (provoking) köşesinin rengini alır —
 * çizgi/üçgen/dörtgen için ilkelin son köşesi, GL_POLYGON için ilk köşe, döngünün kapanış parçası için ilk köşe.
 */
export function primitiveToGeometry(mode: number, v: Vertex[], polygonMode: number, o: { flat?: boolean } = {}): Geometry {
  const g: Geometry = { triangles: [], lines: [], points: [] };
  const flat = !!o.flat;
  const seg = (a: number, b: number, p: number): Segment => (flat ? [paint(v[a], v[p]), paint(v[b], v[p])] : [v[a], v[b]]);
  if (mode === GL.POINTS) {
    g.points = v;
    return g;
  }
  if (mode === GL.LINES) {
    for (let i = 0; i + 1 < v.length; i += 2) g.lines.push(seg(i, i + 1, i + 1));
    return g;
  }
  if (mode === GL.LINE_STRIP || mode === GL.LINE_LOOP) {
    for (let i = 0; i + 1 < v.length; i++) g.lines.push(seg(i, i + 1, i + 1));
    if (mode === GL.LINE_LOOP && v.length > 2) g.lines.push(seg(v.length - 1, 0, 0));
    return g;
  }

  // Dolu ilkeller: üçgenler ve (tel kafes için) çokgen kenarları birlikte üretilir.
  // p = ilkelin belirleyici köşesi (yalnız GL_FLAT'ta kullanılır).
  const tris: Vertex[] = [];
  const edges: Segment[] = [];
  const tri = (a: number, b: number, c: number, p: number) =>
    tris.push(...(flat ? [paint(v[a], v[p]), paint(v[b], v[p]), paint(v[c], v[p])] : [v[a], v[b], v[c]]));
  const flags = mode === GL.TRIANGLES || mode === GL.QUADS || mode === GL.POLYGON; // kenar bayrağı yalnız bunlarda
  const loop = (idx: number[], p: number) =>
    idx.forEach((i, k) => (!flags || edgeOn(v[i])) && edges.push(seg(i, idx[(k + 1) % idx.length], p)));
  if (mode === GL.TRIANGLES) {
    for (let i = 0; i + 2 < v.length; i += 3) {
      tri(i, i + 1, i + 2, i + 2);
      loop([i, i + 1, i + 2], i + 2);
    }
  } else if (mode === GL.TRIANGLE_STRIP) {
    for (let i = 0; i + 2 < v.length; i++) {
      if (i % 2) tri(i + 1, i, i + 2, i + 2);
      else tri(i, i + 1, i + 2, i + 2);
      loop([i, i + 1, i + 2], i + 2);
    }
  } else if (mode === GL.TRIANGLE_FAN) {
    for (let i = 1; i + 1 < v.length; i++) {
      tri(0, i, i + 1, i + 1);
      loop([0, i, i + 1], i + 1);
    }
  } else if (mode === GL.QUADS) {
    for (let i = 0; i + 3 < v.length; i += 4) {
      tri(i, i + 1, i + 2, i + 3);
      tri(i, i + 2, i + 3, i + 3);
      loop([i, i + 1, i + 2, i + 3], i + 3);
    }
  } else if (mode === GL.QUAD_STRIP) {
    for (let i = 0; i + 3 < v.length; i += 2) {
      tri(i, i + 1, i + 3, i + 3);
      tri(i, i + 3, i + 2, i + 3);
      loop([i, i + 1, i + 3, i + 2], i + 3);
    }
  } else if (mode === GL.POLYGON && v.length >= 3) {
    for (let i = 1; i + 1 < v.length; i++) tri(0, i, i + 1, 0);
    loop([...v.keys()], 0);
  }

  if (polygonMode === GL.LINE) g.lines = edges;
  else if (polygonMode === GL.POINT) g.points = v;
  else g.triangles = tris;
  return g;
}

/**
 * glLineStipple sayacı: her parçanın iki ucunun, çizginin başından itibaren piksel cinsinden uzaklığı.
 * `continuous`: şerit/döngü/kenarlarda sayaç parçalar boyunca sürer; GL_LINES'ta her parça sıfırdan başlar.
 */
export function stippleDistances(segments: Segment[], viewport: [number, number], continuous: boolean): [number, number][] {
  const [vw, vh] = viewport;
  let d = 0;
  return segments.map(([a, b]) => {
    if (!continuous) d = 0;
    // OpenGL sayacı her üretilen parçada (ana eksendeki her pikselde) bir artar: max(|dx|, |dy|), Öklid değil
    const len = Math.max(Math.abs(((b[0] / b[3] - a[0] / a[3]) * vw) / 2), Math.abs(((b[1] / b[3] - a[1] / a[3]) * vh) / 2));
    const out: [number, number] = [d, d + len];
    d += len;
    return out;
  });
}

/**
 * Bir doğru parçasını viewport'ta `widthPx` piksel kalınlığında iki üçgene açar (OpenGL kuralıyla yan eksende)
 * (WebGL yalnızca 1 px çizgi garanti eder; glLineWidth > 1 bununla desteklenir).
 */
export function thickSegment(a: Vertex, b: Vertex, widthPx: number, viewport: [number, number]): Vertex[] {
  const [vw, vh] = viewport;
  const ndc = (p: Vertex) => [p[0] / p[3], p[1] / p[3], p[2] / p[3]];
  const [ax, ay, az] = ndc(a);
  const [bx, by, bz] = ndc(b);
  const dx = ((bx - ax) * vw) / 2;
  const dy = ((by - ay) * vh) / 2;
  // OpenGL (yumuşatmasız geniş çizgi): yan eksende genişler — x-ana çizgi dikey, y-ana çizgi yatay; parallelkenar.
  // yarım genişlik (px) → NDC: w/2 * 2 / boyut = w / boyut
  const xMajor = Math.abs(dx) >= Math.abs(dy);
  const nx = xMajor ? 0 : widthPx / vw;
  const ny = xMajor ? widthPx / vh : 0;
  const p = (x: number, y: number, z: number, c: number[]): Vertex => [x, y, z, 1, ...c];
  const ca = a.slice(4); // renk + ekler (göz konumu) korunur
  const cb = b.slice(4);
  const a1 = p(ax + nx, ay + ny, az, ca);
  const a2 = p(ax - nx, ay - ny, az, ca);
  const b1 = p(bx + nx, by + ny, bz, cb);
  const b2 = p(bx - nx, by - ny, bz, cb);
  return [a1, a2, b1, b1, a2, b2];
}
