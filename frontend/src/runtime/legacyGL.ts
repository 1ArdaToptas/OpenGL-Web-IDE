// OpenGL 1.x (compatibility) taklidi — WebGL2 ile çizer. Köşeler CPU'da dönüştürülür (model-görünüm → göz uzayı →
// izdüşüm); ışıklandırma köşe başına CPU'da (lighting.ts, OpenGL 1.x denklemi). İlkeller geometry.ts ile üçgen/çizgi/
// noktaya çevrilir. Kırpma düzlemleri, çokgen deseni ve doku kaplaması (glTexEnv) parça (fragment) aşamasında uygulanır.
// Display list: listelenebilir her çağrı exec() üzerinden geçer; glNewList açıkken kaydedilir (gösterge argümanları
// kayıt anında değere çevrilir), glCallList yeniden oynatır.
import { GL, type Segment, type Vertex, primitiveToGeometry, stippleDistances, thickSegment } from "./geometry";
import { type Lighting, type Material, type Vec4, createLighting, shade } from "./lighting";
import * as M from "./matrix";
import { type FontData, glutTextImports } from "./glutText";
import { type Primitive, cube, sphere, torus } from "./shapes";
import {
  type Base, type Level, TX, applyBase, baseCode, baseFormat, components, envCode, gluMipmaps, imageBytes, isComplete,
  mipChain, unpackRGBA, wrapToWebGL,
} from "./texture";

const C = {
  DEPTH_BUFFER_BIT: 0x100, COLOR_BUFFER_BIT: 0x4000, MODELVIEW: 0x1700, PROJECTION: 0x1701,
  BLEND: 0x0be2, DEPTH_TEST: 0x0b71, CULL_FACE: 0x0b44, VIEWPORT: 0x0ba2, VENDOR: 0x1f00, RENDERER: 0x1f01,
  VERSION: 0x1f02, RGBA: 0x1908, FLAT: 0x1d00, LINE_STIPPLE: 0x0b24, POLYGON_STIPPLE: 0x0b42,
  LIGHTING: 0x0b50, COLOR_MATERIAL: 0x0b57, NORMALIZE: 0x0ba1, RESCALE_NORMAL: 0x803a, LIGHT0: 0x4000, CLIP_PLANE0: 0x3000,
  FRONT: 0x0404, BACK: 0x0405, FRONT_AND_BACK: 0x0408,
  AMBIENT: 0x1200, DIFFUSE: 0x1201, SPECULAR: 0x1202, POSITION: 0x1203, SPOT_DIRECTION: 0x1204, SPOT_EXPONENT: 0x1205,
  SPOT_CUTOFF: 0x1206, CONSTANT_ATTENUATION: 0x1207, LINEAR_ATTENUATION: 0x1208, QUADRATIC_ATTENUATION: 0x1209,
  EMISSION: 0x1600, SHININESS: 0x1601, AMBIENT_AND_DIFFUSE: 0x1602,
  LIGHT_MODEL_LOCAL_VIEWER: 0x0b51, LIGHT_MODEL_TWO_SIDE: 0x0b52, LIGHT_MODEL_AMBIENT: 0x0b53,
  COMPILE: 0x1300, COMPILE_AND_EXECUTE: 0x1301,
  UNPACK_ALIGNMENT: 0x0cf5, CURRENT_RASTER_POSITION_VALID: 0x0b08,
} as const;

// aDist: glLineStipple için çizgi boyunca piksel uzaklığı (desenli çizgilerde köşeler NDC'de, w=1).
// aEye: göz uzayı konumu (glClipPlane: düzlem denklemi göz uzayında, parça başına sınanır).
// aTex: doku koordinatı (s, t, r, q; GL_TEXTURE matrisiyle dönüştürülmüş) — parçada s/q, t/q ile örneklenir.
const VS = `#version 300 es
in vec4 aPos; in vec4 aColor; in float aDist; in vec4 aEye; in vec4 aTex; uniform float uPointSize;
out vec4 vColor; out float vDist; out vec4 vEye; out vec4 vTex;
void main() { gl_Position = aPos; gl_PointSize = uPointSize; vColor = aColor; vDist = aDist; vEye = aEye; vTex = aTex; }`;
const FS = `#version 300 es
precision highp float; precision highp int;
in vec4 vColor; in float vDist; in vec4 vEye; in vec4 vTex;
uniform int uStipple; uniform int uPattern; uniform float uFactor;
uniform int uClipMask; uniform vec4 uClip[6];
uniform int uPolyOn; uniform highp uint uPoly[32];
// Doku ortamı (OpenGL 1.x tablo 3.22/3.23): uTexEnv 0 MODULATE 1 REPLACE 2 DECAL 3 BLEND 4 ADD;
// uTexBase 0 renk (L, RGB), 1 renk + alfa (LA, RGBA), 2 yalnız alfa (A).
uniform int uTexOn; uniform sampler2D uTex; uniform int uTexEnv; uniform int uTexBase; uniform vec4 uTexEnvColor;
out vec4 outColor;
vec4 texEnv(vec4 f, vec4 s) {
  if (uTexBase == 2) return vec4(f.rgb, uTexEnv == 1 ? s.a : uTexEnv == 2 ? f.a : f.a * s.a);
  float a = uTexBase == 1 && uTexEnv != 2 ? (uTexEnv == 1 ? s.a : f.a * s.a) : f.a;
  if (uTexEnv == 1) return vec4(s.rgb, a);
  if (uTexEnv == 2) return vec4(uTexBase == 1 ? mix(f.rgb, s.rgb, s.a) : s.rgb, a);
  if (uTexEnv == 3) return vec4(mix(f.rgb, uTexEnvColor.rgb, s.rgb), uTexBase == 1 ? f.a * s.a : f.a);
  if (uTexEnv == 4) return vec4(min(f.rgb + s.rgb, 1.0), a);
  return vec4(f.rgb * s.rgb, a);
}
void main() {
  if (uStipple == 1) {
    int bit = int(floor(vDist / uFactor)) % 16;
    if (((uPattern >> bit) & 1) == 0) discard;
  }
  if (uClipMask != 0) {
    for (int i = 0; i < 6; i++) {
      // OpenGL düzlemin üstündeki noktaları (= 0) korur; ara değerleme yuvarlamasıyla kaybolmasınlar
      if (((uClipMask >> i) & 1) == 1 && dot(uClip[i], vEye) < -1e-4 * max(1.0, length(uClip[i].xyz))) discard;
    }
  }
  if (uPolyOn == 1) { // glPolygonStipple: 32x32 desen, pencere koordinatı, satır 0 = alt, bayt içinde yüksek bit = sol
    ivec2 c = ivec2(gl_FragCoord.xy);
    if (((uPoly[c.y & 31] >> uint(31 - (c.x & 31))) & 1u) == 0u) discard;
  }
  outColor = uTexOn == 1 ? texEnv(vColor, textureProj(uTex, vTex.xyw)) : vColor;
}`;

type Canvas = HTMLCanvasElement | OffscreenCanvas;

interface Options {
  memory: () => WebAssembly.Memory;
  malloc: (n: number) => number;
  onWarning: (message: string) => void;
}

type Op = { name: string; args: unknown[] };
type Fn = (...args: never[]) => unknown;

/** Display list'e kaydedilmeyen, her zaman hemen çalışan komutlar (OpenGL kuralı). */
const IMMEDIATE = new Set([
  "glGenLists", "glNewList", "glEndList", "glDeleteLists", "glIsList", "glFlush", "glFinish", "glGetError",
  "glGetString", "glGetIntegerv", "glReadBuffer", "glReadPixels", "glPixelStorei",
  "glGenTextures", "glDeleteTextures", "glIsTexture",
]);

/** Değer argümanlı iç op'lar: C'ye doğrudan açılmaz, imports() gösterge/çeşit sarmalayıcılarıyla çağırır. */
const INTERNAL = new Set([
  "glVertex4f", "glLight", "glLightModel", "glMaterial", "glLoadMatrix", "glMultMatrix", "glRasterPos4f", "glBitmap",
  "glTexImage2D", "glTexSubImage2D", "glTexParameter", "glTexEnv", "glTexCoord4f",
]);

/** Doku nesnesi: WebGL dokusu + masaüstü GL tamlık kuralı için düzey bilgileri ve parametreler. */
interface Texture {
  gl: WebGLTexture;
  levels: (Level | undefined)[];
  min: number;
  mag: number;
  generateMipmap: boolean;
}

export class LegacyGL {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vbo: WebGLBuffer;
  private distVbo: WebGLBuffer;
  private attr: Record<"aPos" | "aColor" | "aDist" | "aEye" | "aTex", number>;
  private uni: Record<string, WebGLUniformLocation | null> = {};
  private flat = false;
  private stipple = { on: false, factor: 1, pattern: 0xffff };
  private polyStipple = { on: false, rows: new Uint32Array(32).fill(0xffffffff) };
  private clip = { mask: 0, planes: Array.from({ length: 6 }, () => [0, 0, 0, 0]) };
  private stacks: Record<number, M.Mat4[]> = {
    [C.MODELVIEW]: [M.identity()], [C.PROJECTION]: [M.identity()], [TX.TEXTURE]: [M.identity()],
  };
  private matrixMode: number = C.MODELVIEW;
  private color: Vec4 = [1, 1, 1, 1];
  private normal: [number, number, number] = [0, 0, 1];
  private texCoord: Vec4 = [0, 0, 0, 1];
  /** Doku nesneleri; 0 = varsayılan doku (glBindTexture çağrılmadan glTexImage2D de çalışır). */
  private textures = new Map<number, Texture>();
  private boundTexture = 0;
  private nextTexture = 1;
  private texture2D = false;
  private texEnv = { mode: TX.MODULATE as number, color: [0, 0, 0, 0] as Vec4 };
  /** Doku kapalıyken örnekleyiciye bağlı 1x1 beyaz doku (WebGL "dokusuz birim" uyarısı vermesin). */
  private whiteTexture: WebGLTexture;
  private warned = new Set<string>();
  private edgeFlag = 1;
  private light: Lighting = createLighting();
  private lit = false;
  private normalize = false;
  private colorMaterial = { on: false, face: C.FRONT_AND_BACK as number, mode: C.AMBIENT_AND_DIFFUSE as number };
  private lineWidth = 1;
  private pointSize = 1;
  private polygonMode: number = GL.FILL;
  private viewport: [number, number, number, number];
  /** Geçerli raster konumu (pencere koordinatı, derinlik 0..1) ve glRasterPos anındaki renk (OpenGL kuralı) */
  private raster = { valid: true, x: 0, y: 0, z: 0, color: [1, 1, 1, 1] as Vec4, tex: [0, 0, 0, 1] as Vec4 };
  private unpackAlignment = 4;
  private begin: { mode: number; verts: Vertex[]; mv: M.Mat4; mvp: M.Mat4; nInv: M.Mat4 | null } | null = null;
  private strings = new Map<string, number>();
  private lists = new Map<number, Op[]>();
  private nextList = 1;
  private recording: { id: number; mode: number; ops: Op[] } | null = null;
  private listDepth = 0;
  private ops: Record<string, Fn>;

  constructor(
    canvas: Canvas,
    private o: Options,
  ) {
    // preserveDrawingBuffer: tek tamponlu (GLUT_SINGLE) programlar ve glReadPixels için içerik korunur.
    // antialias: false — eski OpenGL çoklu örnekleme yapmaz (GLUT_MULTISAMPLE istenmedikçe); açık olursa 1 px'lik
    // çizgiler gri yayılır ve gerçek OpenGL çıktısından ayrışır (ZIP karşılaştırması, 2026-12-02).
    const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error("Tarayıcı WebGL2 desteklemiyor");
    this.gl = gl;
    this.program = this.link();
    this.vbo = gl.createBuffer()!;
    this.distVbo = gl.createBuffer()!;
    const a = (n: string) => gl.getAttribLocation(this.program, n);
    this.attr = { aPos: a("aPos"), aColor: a("aColor"), aDist: a("aDist"), aEye: a("aEye"), aTex: a("aTex") };
    for (const n of ["uPointSize", "uStipple", "uPattern", "uFactor", "uClipMask", "uClip", "uPolyOn", "uPoly",
      "uTexOn", "uTex", "uTexEnv", "uTexBase", "uTexEnvColor"]) {
      this.uni[n] = gl.getUniformLocation(this.program, n);
    }
    gl.useProgram(this.program);
    gl.uniform1i(this.uni.uTex, 0);
    this.whiteTexture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.whiteTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    this.viewport = [0, 0, canvas.width, canvas.height];
    gl.viewport(...this.viewport);
    this.ops = this.createOps();
  }

  /** Pencere boyutu değişti (glutInitWindowSize): GLUT'un varsayılan reshape davranışı gibi viewport'u ayarla. */
  resize(w: number, h: number) {
    this.viewport = [0, 0, w, h];
    this.gl.viewport(0, 0, w, h);
  }

  private link(): WebGLProgram {
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "program");
    return p;
  }

  private get stack() {
    return this.stacks[this.matrixMode];
  }
  private get modelview() {
    return this.stacks[C.MODELVIEW].at(-1)!;
  }
  private apply(m: M.Mat4) {
    const s = this.stack;
    s[s.length - 1] = M.multiply(s[s.length - 1], m);
  }

  // ---- Bellekten okuma (gösterge argümanları) ----
  private view() {
    return new DataView(this.o.memory().buffer);
  }
  private f32(ptr: number, n: number): number[] {
    const v = this.view();
    return Array.from({ length: n }, (_, i) => v.getFloat32(ptr + i * 4, true));
  }
  private f64(ptr: number, n: number): number[] {
    const v = this.view();
    return Array.from({ length: n }, (_, i) => v.getFloat64(ptr + i * 8, true));
  }
  private i32(ptr: number, n: number): number[] {
    const v = this.view();
    return Array.from({ length: n }, (_, i) => v.getInt32(ptr + i * 4, true));
  }

  // ---- Köşe işleme ----
  private startPrimitive(mode: number) {
    const mv = this.modelview;
    this.begin = { mode, verts: [], mv, mvp: M.multiply(this.stacks[C.PROJECTION].at(-1)!, mv), nInv: null };
  }

  private vertex(x: number, y: number, z: number, w = 1) {
    const b = this.begin;
    if (!b) return this.o.onWarning("glVertex, glBegin/glEnd dışında çağrıldı");
    const eye = M.transform(b.mv, x, y, z, w);
    const [cx, cy, cz, cw] = M.transform(b.mvp, x, y, z, w);
    let color: Vec4 = this.color;
    if (this.lit) {
      let n = M.transformNormal(b.mv, ...this.normal);
      if (this.normalize) {
        const l = Math.hypot(...n) || 1;
        n = [n[0] / l, n[1] / l, n[2] / l];
      }
      color = shade(this.light, eye, n);
    }
    b.verts.push([cx, cy, cz, cw, ...color, ...eye, this.edgeFlag, ...this.currentTexCoord()]);
  }

  /** Geçerli doku koordinatı GL_TEXTURE matrisiyle dönüştürülmüş olarak (köşe anında, OpenGL kuralı). */
  private currentTexCoord(): Vec4 {
    const t = this.stacks[TX.TEXTURE].at(-1)!;
    const [s, tt, r, q] = this.texCoord;
    return M.transform(t, s, tt, r, q) as Vec4;
  }

  private end() {
    if (!this.begin) return;
    const { mode, verts } = this.begin;
    this.begin = null;
    const g = primitiveToGeometry(mode, verts, this.polygonMode, { flat: this.flat });
    this.draw(this.gl.TRIANGLES, g.triangles, undefined, true);
    this.drawLines(g.lines, mode !== GL.LINES);
    this.draw(this.gl.POINTS, g.points);
  }

  /** GLUT şekilleri ve glRectf: kendi ilkellerini mevcut durumla (ışık, malzeme, matris) çizer. */
  private drawPrimitives(prims: Primitive[]) {
    const saved = this.normal;
    for (const p of prims) {
      this.startPrimitive(p.mode);
      for (const v of p.verts) {
        this.normal = v.n;
        this.vertex(...v.p);
      }
      this.end();
    }
    this.normal = saved;
  }

  /** dist verilirse çizgi deseni uygulanır; polygon = çokgen deseni (glPolygonStipple) bu çizimde geçerli. */
  private draw(primitive: number, verts: Vertex[], dist?: number[], polygon = false) {
    if (!verts.length) return;
    const gl = this.gl;
    const { aPos, aColor, aDist, aEye, aTex } = this.attr;
    gl.useProgram(this.program);
    this.bindTextureState();
    if (dist) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.distVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dist), gl.STREAM_DRAW);
      gl.enableVertexAttribArray(aDist);
      gl.vertexAttribPointer(aDist, 1, gl.FLOAT, false, 0, 0);
      gl.uniform1i(this.uni.uPattern, this.stipple.pattern);
      gl.uniform1f(this.uni.uFactor, this.stipple.factor);
    } else {
      gl.disableVertexAttribArray(aDist);
      gl.vertexAttrib1f(aDist, 0);
    }
    gl.uniform1i(this.uni.uStipple, dist ? 1 : 0);
    gl.uniform1i(this.uni.uClipMask, this.clip.mask);
    if (this.clip.mask) gl.uniform4fv(this.uni.uClip, this.clip.planes.flat());
    const poly = polygon && this.polyStipple.on;
    gl.uniform1i(this.uni.uPolyOn, poly ? 1 : 0);
    if (poly) gl.uniform1uiv(this.uni.uPoly, this.polyStipple.rows);
    // köşe başına 16 kayan sayı: konum(4) renk(4) göz(4) doku(4); köşede [12] kenar bayrağı, [13..16] doku koordinatı
    const data = new Float32Array(verts.length * 16);
    verts.forEach((v, i) => {
      data.set(v.slice(0, 8), i * 16);
      data.set(v.length >= 12 ? v.slice(8, 12) : [0, 0, 0, 1], i * 16 + 8);
      data.set(v.length >= 17 ? v.slice(13, 17) : [0, 0, 0, 1], i * 16 + 12);
    });
    gl.uniform1f(this.uni.uPointSize, this.pointSize);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 4, gl.FLOAT, false, 64, 0);
    gl.enableVertexAttribArray(aColor);
    gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 64, 16);
    if (aEye >= 0) {
      gl.enableVertexAttribArray(aEye);
      gl.vertexAttribPointer(aEye, 4, gl.FLOAT, false, 64, 32);
    }
    if (aTex >= 0) {
      gl.enableVertexAttribArray(aTex);
      gl.vertexAttribPointer(aTex, 4, gl.FLOAT, false, 64, 48);
    }
    gl.drawArrays(primitive, 0, verts.length);
  }

  private drawLines(segments: Segment[], continuous: boolean) {
    if (!segments.length) return;
    const size: [number, number] = [this.viewport[2], this.viewport[3]];
    // Desen yalnız tüm köşeler kameranın önündeyken (w > 0): uzaklık ekranda (NDC) hesaplanır
    const stippled = this.stipple.on && segments.every(([a, b]) => a[3] > 0 && b[3] > 0);
    const dist = stippled ? stippleDistances(segments, size, continuous) : null;
    const ndc = (p: Vertex): Vertex => [p[0] / p[3], p[1] / p[3], p[2] / p[3], 1, ...p.slice(4)];
    if (this.lineWidth <= 1) {
      const verts = stippled ? segments.flatMap(([a, b]) => [ndc(a), ndc(b)]) : segments.flat();
      return this.draw(this.gl.LINES, verts, dist?.flat());
    }
    const verts = segments.flatMap(([a, b]) => thickSegment(a, b, this.lineWidth, size));
    // thickSegment: parça başına [a1, a2, b1, b1, a2, b2]
    this.draw(this.gl.TRIANGLES, verts, dist?.flatMap(([da, db]) => [da, da, db, db, da, db]));
  }

  // ---- Raster konumu ve bitmap (glutBitmapCharacter bunları kullanır) ----
  /** glRasterPos: nesne koordinatı köşe gibi dönüştürülür; görüş hacmi ya da kırpma düzlemi dışındaysa geçersiz. */
  private setRasterPos(x: number, y: number, z: number, w: number) {
    const mv = this.modelview;
    const eye = M.transform(mv, x, y, z, w);
    const [cx, cy, cz, cw] = M.transform(M.multiply(this.stacks[C.PROJECTION].at(-1)!, mv), x, y, z, w);
    const inside = cw > 0 && Math.abs(cx) <= cw && Math.abs(cy) <= cw && Math.abs(cz) <= cw;
    const clipped = this.clip.planes.some((p, i) => (this.clip.mask >> i) & 1 && p[0] * eye[0] + p[1] * eye[1] + p[2] * eye[2] + p[3] * eye[3] < 0);
    if (!inside || clipped) {
      this.raster = { ...this.raster, valid: false };
      return;
    }
    const [vx, vy, vw, vh] = this.viewport;
    let color = this.color;
    if (this.lit) color = shade(this.light, eye, M.transformNormal(mv, ...this.normal));
    this.raster = {
      valid: true,
      x: vx + ((cx / cw + 1) * vw) / 2,
      y: vy + ((cy / cw + 1) * vh) / 2,
      z: (cz / cw + 1) / 2,
      color: [...color] as Vec4,
      tex: this.currentTexCoord(), // bitmap parçaları da dokulanır (OpenGL kuralı)
    };
  }

  /**
   * glBitmap: biti 1 olan her piksel raster rengiyle boyanır; sol alt köşe (floor(xr − xorig), floor(yr − yorig)).
   * Bitmap parçaları viewport ile kırpılmaz (yalnız pencere ile), yüz ayıklamaya girmez; derinlik testine girer.
   * Ardından raster konumu (xmove, ymove) kadar ilerler. Konum geçersizse hiçbir şey olmaz.
   */
  private bitmap(width: number, height: number, xorig: number, yorig: number, xmove: number, ymove: number, bits: ArrayLike<number>) {
    const r = this.raster;
    if (!r.valid) return;
    const gl = this.gl;
    const W = gl.drawingBufferWidth;
    const H = gl.drawingBufferHeight;
    const x0 = Math.floor(r.x - xorig);
    const y0 = Math.floor(r.y - yorig);
    const z = r.z * 2 - 1;
    const verts: Vertex[] = [];
    const nx = (px: number) => (px / W) * 2 - 1;
    const ny = (py: number) => (py / H) * 2 - 1;
    for (let j = 0; j < height; j++) {
      // Satırdaki ardışık dolu pikseller tek dikdörtgen
      for (let i = 0; i < width; ) {
        if (!bits[j * width + i]) {
          i++;
          continue;
        }
        const start = i;
        while (i < width && bits[j * width + i]) i++;
        const [a, b, c, d] = [nx(x0 + start), nx(x0 + i), ny(y0 + j), ny(y0 + j + 1)];
        for (const [px, py] of [[a, c], [b, c], [b, d], [a, c], [b, d], [a, d]]) verts.push([px, py, z, 1, ...r.color, 0, 0, 0, 1, 1, ...r.tex]);
      }
    }
    if (verts.length) {
      const culling = gl.isEnabled(gl.CULL_FACE);
      const mask = this.clip.mask;
      if (culling) gl.disable(gl.CULL_FACE);
      this.clip.mask = 0;
      gl.viewport(0, 0, W, H);
      this.draw(gl.TRIANGLES, verts);
      gl.viewport(...this.viewport);
      this.clip.mask = mask;
      if (culling) gl.enable(gl.CULL_FACE);
    }
    this.raster = { ...r, x: r.x + xmove, y: r.y + ymove };
  }

  /** Bellekteki glBitmap verisi → piksel dizisi (GL_UNPACK_ALIGNMENT satır hizası, yüksek bit = sol). */
  private readBitmap(ptr: number, width: number, height: number): Uint8Array {
    const bits = new Uint8Array(Math.max(0, width * height));
    if (!ptr || width <= 0 || height <= 0) return bits;
    const a = this.unpackAlignment;
    const rowBytes = Math.ceil(Math.ceil(width / 8) / a) * a;
    const mem = new Uint8Array(this.o.memory().buffer, ptr, rowBytes * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) if (mem[y * rowBytes + (x >> 3)] & (0x80 >> (x & 7))) bits[y * width + x] = 1;
    }
    return bits;
  }

  /** GLUT yazı fonksiyonları (yazı tipi verisi yüklenince; bkz. program-worker). */
  textImports(fonts: FontData) {
    const e = (name: string, args: unknown[]) => this.exec(name, args);
    return glutTextImports(fonts, {
      bitmap: (w, h, xo, yo, xm, ym, bits) => e("glBitmap", [w, h, xo, yo, xm, ym, bits]),
      lineStrip: (pts) => {
        e("glBegin", [GL.LINE_STRIP]);
        for (let i = 0; i + 1 < pts.length; i += 2) e("glVertex4f", [pts[i], pts[i + 1], 0, 1]);
        e("glEnd", []);
      },
      translate: (x, y) => e("glTranslatef", [x, y, 0]),
      bytes: (ptr) => {
        const mem = new Uint8Array(this.o.memory().buffer);
        let end = ptr;
        while (mem[end]) end++;
        return mem.slice(ptr, end);
      },
      warn: (m) => this.o.onWarning(m),
    });
  }

  // ---- Işık ve malzeme ----
  private materials(face: number): Material[] {
    return face === C.FRONT ? [this.light.front] : face === C.BACK ? [this.light.back] : [this.light.front, this.light.back];
  }

  private setMaterial(face: number, pname: number, v: number[]) {
    for (const m of this.materials(face)) {
      const c = [v[0], v[1], v[2], v[3]] as Vec4;
      if (pname === C.AMBIENT) m.ambient = c;
      else if (pname === C.DIFFUSE) m.diffuse = c;
      else if (pname === C.SPECULAR) m.specular = c;
      else if (pname === C.EMISSION) m.emission = c;
      else if (pname === C.AMBIENT_AND_DIFFUSE) [m.ambient, m.diffuse] = [c, [...c] as Vec4];
      else if (pname === C.SHININESS) m.shininess = Math.min(128, Math.max(0, v[0]));
    }
  }

  private setLight(index: number, pname: number, v: number[]) {
    const l = this.light.lights[index - C.LIGHT0];
    if (!l) return;
    const mv = this.modelview;
    if (pname === C.AMBIENT) l.ambient = [v[0], v[1], v[2], v[3]];
    else if (pname === C.DIFFUSE) l.diffuse = [v[0], v[1], v[2], v[3]];
    else if (pname === C.SPECULAR) l.specular = [v[0], v[1], v[2], v[3]];
    else if (pname === C.POSITION) l.position = M.transform(mv, v[0], v[1], v[2], v[3]); // çağrı anındaki matrisle göze
    else if (pname === C.SPOT_DIRECTION) {
      const d = M.transform(mv, v[0], v[1], v[2], 0); // yön: yalnız 3x3 kısım
      l.spotDirection = [d[0], d[1], d[2]];
    } else if (pname === C.SPOT_EXPONENT) l.spotExponent = v[0];
    else if (pname === C.SPOT_CUTOFF) l.spotCutoff = v[0];
    else if (pname === C.CONSTANT_ATTENUATION) l.attenuation[0] = v[0];
    else if (pname === C.LINEAR_ATTENUATION) l.attenuation[1] = v[0];
    else if (pname === C.QUADRATIC_ATTENUATION) l.attenuation[2] = v[0];
  }

  private lightModel(pname: number, v: number[]) {
    if (pname === C.LIGHT_MODEL_AMBIENT) this.light.model.ambient = [v[0], v[1], v[2], v[3]];
    else if (pname === C.LIGHT_MODEL_LOCAL_VIEWER) this.light.model.localViewer = v[0] !== 0;
    else if (pname === C.LIGHT_MODEL_TWO_SIDE && v[0] !== 0) this.o.onWarning("GL_LIGHT_MODEL_TWO_SIDE desteklenmiyor; yalnız ön yüz ışıklandırılır");
  }

  /** glColor: GL_COLOR_MATERIAL açıkken renk malzemeye de yazılır. */
  private setColor(c: Vec4) {
    this.color = c;
    if (this.colorMaterial.on) this.setMaterial(this.colorMaterial.face, this.colorMaterial.mode, c);
  }

  private capability(c: number, on: boolean) {
    const gl = this.gl;
    if (c === C.LINE_STIPPLE) this.stipple.on = on;
    else if (c === C.POLYGON_STIPPLE) this.polyStipple.on = on;
    else if (c === C.LIGHTING) this.lit = on;
    else if (c === TX.TEXTURE_2D) this.texture2D = on;
    else if (c === TX.TEXTURE_1D) this.warnOnce("GL_TEXTURE_1D desteklenmiyor (yalnız GL_TEXTURE_2D)");
    else if (c === C.NORMALIZE || c === C.RESCALE_NORMAL) this.normalize = on;
    else if (c === C.COLOR_MATERIAL) {
      this.colorMaterial.on = on;
      if (on) this.setColor(this.color);
    } else if (c >= C.LIGHT0 && c < C.LIGHT0 + 8) this.light.lights[c - C.LIGHT0].enabled = on;
    else if (c >= C.CLIP_PLANE0 && c < C.CLIP_PLANE0 + 6) {
      const bit = 1 << (c - C.CLIP_PLANE0);
      this.clip.mask = on ? this.clip.mask | bit : this.clip.mask & ~bit;
    } else {
      const wc = c === C.BLEND ? gl.BLEND : c === C.DEPTH_TEST ? gl.DEPTH_TEST : c === C.CULL_FACE ? gl.CULL_FACE : 0;
      if (wc) (on ? gl.enable : gl.disable).call(gl, wc);
    }
  }

  // ---- Doku ----
  private warnOnce(message: string) {
    if (this.warned.has(message)) return;
    this.warned.add(message);
    this.o.onWarning(message);
  }

  /** Doku nesnesi (yoksa oluşturur: eski GL'de glGenTextures'sız ad da bağlanabilir; 0 varsayılan doku). */
  private texture(name: number): Texture {
    let t = this.textures.get(name);
    if (!t) {
      const gl = this.gl;
      t = { gl: gl.createTexture()!, levels: [], min: TX.NEAREST_MIPMAP_LINEAR, mag: TX.LINEAR, generateMipmap: false };
      // OpenGL varsayılanları (WebGL'inkiyle aynı, açıkça yazılır)
      gl.bindTexture(gl.TEXTURE_2D, t.gl);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, t.min);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, t.mag);
      this.textures.set(name, t);
    }
    return t;
  }

  private target2D(target: number, fn: string): boolean {
    if (target === TX.TEXTURE_2D) return true;
    this.warnOnce(`${fn}: yalnız GL_TEXTURE_2D destekleniyor (hedef 0x${target.toString(16)})`);
    return false;
  }

  /** Çizimden önce: GL_TEXTURE_2D açık ve bağlı doku tamsa (masaüstü kuralı) dokuyla, değilse dokusuz çiz. */
  private bindTextureState() {
    const gl = this.gl;
    const t = this.texture2D ? this.textures.get(this.boundTexture) : undefined;
    const on = !!t && isComplete(t.levels, t.min);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, on ? t!.gl : this.whiteTexture);
    gl.uniform1i(this.uni.uTexOn, on ? 1 : 0);
    if (!on) return;
    gl.uniform1i(this.uni.uTexEnv, Math.max(0, envCode(this.texEnv.mode)));
    gl.uniform1i(this.uni.uTexBase, baseCode(t!.levels[0]!.base));
    gl.uniform4fv(this.uni.uTexEnvColor, this.texEnv.color);
  }

  /** glTexImage2D (pikseller çağrı anında RGBA'ya açılmış; iç biçim burada uygulanır). */
  private texImage(target: number, level: number, base: Base, w: number, h: number, rgba: Uint8Array | null) {
    if (!this.target2D(target, "glTexImage2D")) return;
    const gl = this.gl;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if (level < 0 || w < 0 || h < 0 || w > max || h > max) {
      return this.o.onWarning(`glTexImage2D: geçersiz boyut ${w}x${h} (düzey ${level}; en büyük ${max})`);
    }
    const t = this.texture(this.boundTexture);
    const data = rgba ? applyBase(rgba.slice(), base) : null; // kopya: display list kaydı değişmesin
    gl.bindTexture(gl.TEXTURE_2D, t.gl);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, level, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    t.levels[level] = { w, h, base };
    // GL_GENERATE_MIPMAP (GL 1.4): düzey 0 değişince alt düzeyler yeniden üretilir
    if (level === 0 && t.generateMipmap && w > 0 && h > 0) {
      const chain = mipChain(data ?? new Uint8Array(w * h * 4), w, h);
      chain.slice(1).forEach((l, i) => {
        gl.texImage2D(gl.TEXTURE_2D, i + 1, gl.RGBA8, l.w, l.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, l.data);
        t.levels[i + 1] = { w: l.w, h: l.h, base };
      });
    }
  }

  private texSubImage(target: number, level: number, x: number, y: number, w: number, h: number, rgba: Uint8Array) {
    if (!this.target2D(target, "glTexSubImage2D")) return;
    const t = this.textures.get(this.boundTexture);
    const l = t?.levels[level];
    if (!t || !l || x < 0 || y < 0 || x + w > l.w || y + h > l.h) {
      return this.o.onWarning(`glTexSubImage2D: bölge (${x}, ${y}, ${w}x${h}) dokunun düzey ${level} sınırı dışında ya da düzey tanımsız`);
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t.gl);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, level, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, applyBase(rgba.slice(), l.base));
    if (level === 0 && t.generateMipmap) gl.generateMipmap(gl.TEXTURE_2D);
  }

  private texParameter(target: number, pname: number, v: number[]) {
    if (!this.target2D(target, "glTexParameter")) return;
    const gl = this.gl;
    const t = this.texture(this.boundTexture);
    gl.bindTexture(gl.TEXTURE_2D, t.gl);
    const value = v[0];
    if (pname === TX.TEXTURE_MIN_FILTER || pname === TX.TEXTURE_MAG_FILTER) {
      const ok = pname === TX.TEXTURE_MAG_FILTER ? value === TX.NEAREST || value === TX.LINEAR
        : value === TX.NEAREST || value === TX.LINEAR || (value >= TX.NEAREST_MIPMAP_NEAREST && value <= TX.LINEAR_MIPMAP_LINEAR);
      if (!ok) return this.o.onWarning(`glTexParameter: geçersiz süzgeç 0x${value.toString(16)}`);
      if (pname === TX.TEXTURE_MIN_FILTER) t.min = value;
      else t.mag = value;
      gl.texParameteri(gl.TEXTURE_2D, pname, value);
    } else if (pname === TX.TEXTURE_WRAP_S || pname === TX.TEXTURE_WRAP_T) {
      const mode = wrapToWebGL(value);
      if (mode === null) return this.o.onWarning(`glTexParameter: geçersiz sarma kipi 0x${value.toString(16)}`);
      if (mode !== value) this.warnOnce("GL_CLAMP / GL_CLAMP_TO_BORDER tarayıcıda GL_CLAMP_TO_EDGE gibi davranır (WebGL'de kenarlık rengi yok)");
      gl.texParameteri(gl.TEXTURE_2D, pname, mode);
    } else if (pname === TX.GENERATE_MIPMAP) t.generateMipmap = value !== 0;
    else if (pname === TX.TEXTURE_BORDER_COLOR) this.warnOnce("GL_TEXTURE_BORDER_COLOR desteklenmiyor (WebGL'de kenarlık rengi yok)");
    else this.warnOnce(`glTexParameter: 0x${pname.toString(16)} parametresi desteklenmiyor`);
  }

  private texEnvParam(target: number, pname: number, v: number[]) {
    if (target !== TX.TEXTURE_ENV) return this.warnOnce(`glTexEnv: yalnız GL_TEXTURE_ENV destekleniyor (hedef 0x${target.toString(16)})`);
    if (pname === TX.TEXTURE_ENV_MODE) {
      if (envCode(v[0]) < 0) return this.warnOnce(`glTexEnv: GL_TEXTURE_ENV_MODE 0x${v[0].toString(16)} desteklenmiyor (MODULATE, REPLACE, DECAL, BLEND, ADD)`);
      this.texEnv.mode = v[0];
    } else if (pname === TX.TEXTURE_ENV_COLOR) this.texEnv.color = [v[0], v[1], v[2], v[3]];
  }

  /** Bellekteki görüntüyü çağrı anındaki GL_UNPACK_ALIGNMENT ile RGBA'ya açar (display list'e değer olarak kaydedilir). */
  private readImage(fn: string, ptr: number, w: number, h: number, format: number, type: number): Uint8Array | null | false {
    if (type !== TX.UNSIGNED_BYTE) {
      this.warnOnce(`${fn}: yalnız GL_UNSIGNED_BYTE piksel türü destekleniyor (tür 0x${type.toString(16)})`);
      return false;
    }
    if (!components(format)) {
      this.warnOnce(`${fn}: piksel biçimi 0x${format.toString(16)} desteklenmiyor (GL_RGB, GL_RGBA, GL_BGR_EXT, GL_BGRA_EXT, GL_LUMINANCE, GL_LUMINANCE_ALPHA, GL_ALPHA)`);
      return false;
    }
    if (!ptr || w <= 0 || h <= 0) return null;
    const n = imageBytes(w, h, format, this.unpackAlignment);
    const mem = this.o.memory().buffer;
    if (ptr + n > mem.byteLength) {
      this.o.onWarning(`${fn}: piksel verisi bellek dışına taşıyor`);
      return false;
    }
    return unpackRGBA(new Uint8Array(mem, ptr, n), w, h, format, this.unpackAlignment);
  }

  // ---- Display list ----
  /** Listelenebilir her komut buradan geçer: kayıt açıksa kaydedilir; GL_COMPILE ise çalıştırılmaz. */
  private exec(name: string, args: unknown[]): unknown {
    const rec = this.recording;
    if (rec && !IMMEDIATE.has(name)) {
      rec.ops.push({ name, args });
      if (rec.mode === C.COMPILE) return undefined;
    }
    return (this.ops[name] as (...a: unknown[]) => unknown)(...args);
  }

  private callList(id: number) {
    const ops = this.lists.get(id);
    if (!ops || this.listDepth >= 64) return; // OpenGL en çok 64 iç içe çağrı
    this.listDepth++;
    try {
      for (const op of ops) (this.ops[op.name] as (...a: unknown[]) => unknown)(...op.args);
    } finally {
      this.listDepth--;
    }
  }

  private cString(text: string): number {
    if (!this.strings.has(text)) {
      const data = new TextEncoder().encode(text);
      const ptr = this.o.malloc(data.length + 1);
      const mem = new Uint8Array(this.o.memory().buffer);
      mem.set(data, ptr);
      mem[ptr + data.length] = 0;
      this.strings.set(text, ptr);
    }
    return this.strings.get(text)!;
  }

  private rendererName(): string {
    const gl = this.gl;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  }

  /** Değer argümanlı (gösterge çözülmüş) asıl uygulamalar. */
  private createOps(): Record<string, Fn> {
    const gl = this.gl;
    const ops = {
      glBegin: (mode: number) => this.startPrimitive(mode),
      glEnd: () => this.end(),
      glVertex4f: (x: number, y: number, z: number, w: number) => this.vertex(x, y, z, w),
      glNormal3f: (x: number, y: number, z: number) => void (this.normal = [x, y, z]),
      glColor4f: (r: number, g: number, b: number, a: number) => this.setColor([r, g, b, a]),
      glEdgeFlag: (flag: number) => void (this.edgeFlag = flag ? 1 : 0),
      glRectf: (x1: number, y1: number, x2: number, y2: number) =>
        this.drawPrimitives([{ mode: GL.POLYGON, verts: [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(([x, y]) => ({ p: [x, y, 0], n: this.normal })) }]),

      glClear: (mask: number) =>
        gl.clear((mask & C.COLOR_BUFFER_BIT ? gl.COLOR_BUFFER_BIT : 0) | (mask & C.DEPTH_BUFFER_BIT ? gl.DEPTH_BUFFER_BIT : 0)),
      glClearColor: (r: number, g: number, b: number, a: number) => gl.clearColor(r, g, b, a),
      glClearDepth: (d: number) => gl.clearDepth(d),
      glDepthFunc: (f: number) => gl.depthFunc(f),
      glCullFace: (m: number) => gl.cullFace(m),
      glFrontFace: (m: number) => gl.frontFace(m),
      glViewport: (x: number, y: number, w: number, h: number) => {
        this.viewport = [x, y, w, h];
        gl.viewport(x, y, w, h);
      },
      glFlush: () => gl.flush(),
      glFinish: () => gl.finish(),

      glMatrixMode: (mode: number) => void (this.matrixMode = mode),
      glLoadIdentity: () => {
        const s = this.stack;
        s[s.length - 1] = M.identity();
      },
      glLoadMatrix: (m: number[]) => {
        const s = this.stack;
        s[s.length - 1] = new Float64Array(m);
      },
      glMultMatrix: (m: number[]) => this.apply(new Float64Array(m)),
      glPushMatrix: () => void this.stack.push(this.stack.at(-1)!.slice()),
      glPopMatrix: () => void (this.stack.length > 1 && this.stack.pop()),
      glTranslatef: (x: number, y: number, z: number) => this.apply(M.translate(x, y, z)),
      glRotatef: (a: number, x: number, y: number, z: number) => this.apply(M.rotate(a, x, y, z)),
      glScalef: (x: number, y: number, z: number) => this.apply(M.scale(x, y, z)),
      glOrtho: (l: number, r: number, b: number, t: number, n: number, f: number) => this.apply(M.ortho(l, r, b, t, n, f)),
      glFrustum: (l: number, r: number, b: number, t: number, n: number, f: number) => this.apply(M.frustum(l, r, b, t, n, f)),
      gluOrtho2D: (l: number, r: number, b: number, t: number) => this.apply(M.ortho(l, r, b, t, -1, 1)),
      gluPerspective: (fovy: number, aspect: number, n: number, f: number) => this.apply(M.perspective(fovy, aspect, n, f)),
      gluLookAt: (ex: number, ey: number, ez: number, cx: number, cy: number, cz: number, ux: number, uy: number, uz: number) =>
        this.apply(M.lookAt(ex, ey, ez, cx, cy, cz, ux, uy, uz)),

      glLineWidth: (w: number) => void (this.lineWidth = Math.max(0.1, w)),
      glPointSize: (s: number) => void (this.pointSize = Math.max(0.1, s)),
      glPolygonMode: (_face: number, mode: number) => void (this.polygonMode = mode),
      glEnable: (c: number) => this.capability(c, true),
      glDisable: (c: number) => this.capability(c, false),
      glShadeModel: (mode: number) => void (this.flat = mode === C.FLAT),
      glLineStipple: (factor: number, pattern: number) =>
        void (this.stipple = { ...this.stipple, factor: Math.min(256, Math.max(1, factor)), pattern: pattern & 0xffff }),
      glPolygonStipple: (rows: number[]) => void (this.polyStipple.rows = new Uint32Array(rows)),
      glClipPlane: (plane: number, eq: number[]) => {
        // Düzlem nesne uzayında verilir; o anki model-görünüm matrisinin tersiyle göz uzayına: e' = e · M⁻¹
        const inv = M.invert(this.modelview) ?? M.identity();
        const i = plane - C.CLIP_PLANE0;
        if (i >= 0 && i < 6) this.clip.planes[i] = [0, 1, 2, 3].map((j) => eq.reduce((s, e, k) => s + e * inv[j * 4 + k], 0));
      },
      glBlendFunc: (s: number, d: number) => gl.blendFunc(s, d), // sabit değerleri WebGL ile aynı

      glTexCoord4f: (s: number, t: number, r: number, q: number) => void (this.texCoord = [s, t, r, q]),
      glGenTextures: (n: number, ptr: number) => {
        const out = new Uint32Array(this.o.memory().buffer, ptr, Math.max(0, n));
        for (let i = 0; i < n; i++) {
          while (this.textures.has(this.nextTexture)) this.nextTexture++;
          out[i] = this.nextTexture++;
        }
      },
      glDeleteTextures: (n: number, ptr: number) => {
        for (const name of new Uint32Array(this.o.memory().buffer, ptr, Math.max(0, n))) {
          const t = name ? this.textures.get(name) : undefined; // 0 (varsayılan doku) silinmez
          if (!t) continue;
          gl.deleteTexture(t.gl);
          this.textures.delete(name);
          if (this.boundTexture === name) this.boundTexture = 0;
        }
      },
      glIsTexture: (name: number) => (name && this.textures.has(name) ? 1 : 0),
      glBindTexture: (target: number, name: number) => {
        if (!this.target2D(target, "glBindTexture")) return;
        this.boundTexture = name;
        this.texture(name);
      },
      glTexImage2D: (target: number, level: number, base: Base, w: number, h: number, rgba: Uint8Array | null) =>
        this.texImage(target, level, base, w, h, rgba),
      glTexSubImage2D: (target: number, level: number, x: number, y: number, w: number, h: number, rgba: Uint8Array) =>
        this.texSubImage(target, level, x, y, w, h, rgba),
      glTexParameter: (target: number, pname: number, v: number[]) => this.texParameter(target, pname, v),
      glTexEnv: (target: number, pname: number, v: number[]) => this.texEnvParam(target, pname, v),
      glRasterPos4f: (x: number, y: number, z: number, w: number) => this.setRasterPos(x, y, z, w),
      glBitmap: (w: number, h: number, xo: number, yo: number, xm: number, ym: number, bits: ArrayLike<number>) =>
        this.bitmap(w, h, xo, yo, xm, ym, bits),
      glPixelStorei: (pname: number, value: number) => {
        if (pname === C.UNPACK_ALIGNMENT && [1, 2, 4, 8].includes(value)) this.unpackAlignment = value;
      },

      glLight: (light: number, pname: number, v: number[]) => this.setLight(light, pname, v),
      glLightModel: (pname: number, v: number[]) => this.lightModel(pname, v),
      glMaterial: (face: number, pname: number, v: number[]) => this.setMaterial(face, pname, v),
      glColorMaterial: (face: number, mode: number) => {
        this.colorMaterial = { ...this.colorMaterial, face, mode };
        if (this.colorMaterial.on) this.setColor(this.color);
      },

      glGenLists: (range: number) => {
        if (range <= 0) return 0;
        const first = this.nextList;
        this.nextList += range;
        return first;
      },
      glNewList: (id: number, mode: number) => {
        if (this.recording) return this.o.onWarning("glNewList: önceki liste glEndList ile kapatılmadı");
        this.recording = { id, mode, ops: [] };
      },
      glEndList: () => {
        if (!this.recording) return;
        this.lists.set(this.recording.id, this.recording.ops);
        this.recording = null;
      },
      glCallList: (id: number) => this.callList(id),
      glDeleteLists: (id: number, range: number) => {
        for (let i = 0; i < range; i++) this.lists.delete(id + i);
      },
      glIsList: (id: number) => (this.lists.has(id) ? 1 : 0),

      glutSolidSphere: (r: number, slices: number, stacks: number) => this.drawPrimitives(sphere(r, slices, stacks, true)),
      glutWireSphere: (r: number, slices: number, stacks: number) => this.drawPrimitives(sphere(r, slices, stacks, false)),
      glutSolidCube: (size: number) => this.drawPrimitives(cube(size, true)),
      glutWireCube: (size: number) => this.drawPrimitives(cube(size, false)),
      glutSolidTorus: (inner: number, outer: number, sides: number, rings: number) =>
        this.drawPrimitives(torus(inner, outer, sides, rings, true)),
      glutWireTorus: (inner: number, outer: number, sides: number, rings: number) =>
        this.drawPrimitives(torus(inner, outer, sides, rings, false)),

      glGetError: () => 0,
      glGetString: (name: number) =>
        this.cString(
          name === C.VENDOR ? "OpenGL Web IDE (WebGL2)"
            : name === C.RENDERER ? this.rendererName()
              : name === C.VERSION ? "2.1 Compatibility (tarayıcı taklidi, WebGL 2.0)" : "",
        ),
      glGetIntegerv: (pname: number, ptr: number) => {
        if (pname === C.VIEWPORT) new Int32Array(this.o.memory().buffer).set(this.viewport, ptr >> 2);
        else if (pname === TX.TEXTURE_BINDING_2D) new Int32Array(this.o.memory().buffer)[ptr >> 2] = this.boundTexture;
        else if (pname === TX.MAX_TEXTURE_SIZE) new Int32Array(this.o.memory().buffer)[ptr >> 2] = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
        else if (pname === C.CURRENT_RASTER_POSITION_VALID) new Int32Array(this.o.memory().buffer)[ptr >> 2] = this.raster.valid ? 1 : 0;
      },
      glReadBuffer: () => {},
      glReadPixels: (x: number, y: number, w: number, h: number, format: number, _type: number, ptr: number) => {
        const rgba = new Uint8Array(w * h * 4);
        gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        const mem = new Uint8Array(this.o.memory().buffer);
        if (format === C.RGBA) mem.set(rgba, ptr);
        else for (let i = 0; i < w * h; i++) mem.set(rgba.subarray(i * 4, i * 4 + 3), ptr + i * 3);
      },
    };
    return ops as unknown as Record<string, Fn>;
  }

  /** WebAssembly'ye verilecek içe aktarımlar (C başlıklarındaki adlarla). Gösterge argümanları burada değere çevrilir. */
  imports() {
    const x = (name: string) => (...a: unknown[]) => this.exec(name, a);
    const e = (name: string, args: unknown[]) => this.exec(name, args);
    const v4 = (v: number[], w = 1) => [v[0], v[1], v[2] ?? 0, v[3] ?? w];
    // Işık/malzeme parametresinin kaç değer aldığı
    const count = (pname: number) =>
      [C.AMBIENT, C.DIFFUSE, C.SPECULAR, C.POSITION, C.EMISSION, C.AMBIENT_AND_DIFFUSE, C.LIGHT_MODEL_AMBIENT].includes(pname as never) ? 4
        : pname === C.SPOT_DIRECTION ? 3 : 1;
    const imports: Record<string, Fn> = {};
    for (const name of Object.keys(this.ops)) {
      if (!INTERNAL.has(name)) imports[name] = x(name);
    }
    Object.assign(imports, {
      // Köşe çeşitleri
      glVertex2f: (a: number, b: number) => e("glVertex4f", [a, b, 0, 1]),
      glVertex2d: (a: number, b: number) => e("glVertex4f", [a, b, 0, 1]),
      glVertex2i: (a: number, b: number) => e("glVertex4f", [a, b, 0, 1]),
      glVertex2s: (a: number, b: number) => e("glVertex4f", [a, b, 0, 1]),
      glVertex3f: (a: number, b: number, c: number) => e("glVertex4f", [a, b, c, 1]),
      glVertex3d: (a: number, b: number, c: number) => e("glVertex4f", [a, b, c, 1]),
      glVertex3i: (a: number, b: number, c: number) => e("glVertex4f", [a, b, c, 1]),
      glVertex4f: (a: number, b: number, c: number, d: number) => e("glVertex4f", [a, b, c, d]),
      glVertex2fv: (p: number) => e("glVertex4f", v4(this.f32(p, 2))),
      glVertex3fv: (p: number) => e("glVertex4f", v4(this.f32(p, 3))),
      glVertex2dv: (p: number) => e("glVertex4f", v4(this.f64(p, 2))),
      glVertex3dv: (p: number) => e("glVertex4f", v4(this.f64(p, 3))),
      glVertex2iv: (p: number) => e("glVertex4f", v4(this.i32(p, 2))),
      glVertex3iv: (p: number) => e("glVertex4f", v4(this.i32(p, 3))),
      // Normaller
      glNormal3d: (a: number, b: number, c: number) => e("glNormal3f", [a, b, c]),
      glNormal3fv: (p: number) => e("glNormal3f", this.f32(p, 3)),
      glNormal3dv: (p: number) => e("glNormal3f", this.f64(p, 3)),
      // Renk çeşitleri
      glColor3f: (r: number, g: number, b: number) => e("glColor4f", [r, g, b, 1]),
      glColor3d: (r: number, g: number, b: number) => e("glColor4f", [r, g, b, 1]),
      glColor4d: (r: number, g: number, b: number, a: number) => e("glColor4f", [r, g, b, a]),
      glColor3ub: (r: number, g: number, b: number) => e("glColor4f", [r / 255, g / 255, b / 255, 1]),
      glColor4ub: (r: number, g: number, b: number, a: number) => e("glColor4f", [r / 255, g / 255, b / 255, a / 255]),
      glColor3fv: (p: number) => e("glColor4f", [...this.f32(p, 3), 1]),
      glColor4fv: (p: number) => e("glColor4f", this.f32(p, 4)),
      glColor3dv: (p: number) => e("glColor4f", [...this.f64(p, 3), 1]),
      glEdgeFlagv: (p: number) => e("glEdgeFlag", [new Uint8Array(this.o.memory().buffer)[p]]),
      // double / dikdörtgen çeşitleri
      glTranslated: (a: number, b: number, c: number) => e("glTranslatef", [a, b, c]),
      glRotated: (a: number, b: number, c: number, d: number) => e("glRotatef", [a, b, c, d]),
      glScaled: (a: number, b: number, c: number) => e("glScalef", [a, b, c]),
      glRectd: (a: number, b: number, c: number, d: number) => e("glRectf", [a, b, c, d]),
      glRecti: (a: number, b: number, c: number, d: number) => e("glRectf", [a, b, c, d]),
      glRectfv: (p1: number, p2: number) => e("glRectf", [...this.f32(p1, 2), ...this.f32(p2, 2)]),
      glLoadMatrixf: (p: number) => e("glLoadMatrix", [this.f32(p, 16)]),
      glLoadMatrixd: (p: number) => e("glLoadMatrix", [this.f64(p, 16)]),
      glMultMatrixf: (p: number) => e("glMultMatrix", [this.f32(p, 16)]),
      glMultMatrixd: (p: number) => e("glMultMatrix", [this.f64(p, 16)]),
      // Raster konumu (köşe gibi) ve bitmap (veri çağrı anında okunur: display list'e değer olarak kaydedilir)
      glRasterPos2i: (a: number, b: number) => e("glRasterPos4f", [a, b, 0, 1]),
      glRasterPos2s: (a: number, b: number) => e("glRasterPos4f", [a, b, 0, 1]),
      glRasterPos2f: (a: number, b: number) => e("glRasterPos4f", [a, b, 0, 1]),
      glRasterPos2d: (a: number, b: number) => e("glRasterPos4f", [a, b, 0, 1]),
      glRasterPos3i: (a: number, b: number, c: number) => e("glRasterPos4f", [a, b, c, 1]),
      glRasterPos3f: (a: number, b: number, c: number) => e("glRasterPos4f", [a, b, c, 1]),
      glRasterPos3d: (a: number, b: number, c: number) => e("glRasterPos4f", [a, b, c, 1]),
      glRasterPos4i: (a: number, b: number, c: number, d: number) => e("glRasterPos4f", [a, b, c, d]),
      glRasterPos4f: (a: number, b: number, c: number, d: number) => e("glRasterPos4f", [a, b, c, d]),
      glRasterPos4d: (a: number, b: number, c: number, d: number) => e("glRasterPos4f", [a, b, c, d]),
      glRasterPos2iv: (p: number) => e("glRasterPos4f", v4(this.i32(p, 2))),
      glRasterPos2fv: (p: number) => e("glRasterPos4f", v4(this.f32(p, 2))),
      glRasterPos2dv: (p: number) => e("glRasterPos4f", v4(this.f64(p, 2))),
      glRasterPos3iv: (p: number) => e("glRasterPos4f", v4(this.i32(p, 3))),
      glRasterPos3fv: (p: number) => e("glRasterPos4f", v4(this.f32(p, 3))),
      glRasterPos3dv: (p: number) => e("glRasterPos4f", v4(this.f64(p, 3))),
      glBitmap: (w: number, h: number, xo: number, yo: number, xm: number, ym: number, p: number) =>
        e("glBitmap", [w, h, xo, yo, xm, ym, this.readBitmap(p, w, h)]),
      // Desen ve kırpma (gösterge → değer)
      glPolygonStipple: (p: number) => {
        const b = new Uint8Array(this.o.memory().buffer, p, 128);
        const rows = Array.from({ length: 32 }, (_, r) => ((b[r * 4] << 24) | (b[r * 4 + 1] << 16) | (b[r * 4 + 2] << 8) | b[r * 4 + 3]) >>> 0);
        return e("glPolygonStipple", [rows]);
      },
      glClipPlane: (plane: number, p: number) => e("glClipPlane", [plane, this.f64(p, 4)]),
      // Işık ve malzeme
      glLightf: (l: number, pname: number, v: number) => e("glLight", [l, pname, [v]]),
      glLighti: (l: number, pname: number, v: number) => e("glLight", [l, pname, [v]]),
      glLightfv: (l: number, pname: number, p: number) => e("glLight", [l, pname, this.f32(p, count(pname))]),
      glLightiv: (l: number, pname: number, p: number) => e("glLight", [l, pname, this.i32(p, count(pname))]),
      glLightModelf: (pname: number, v: number) => e("glLightModel", [pname, [v]]),
      glLightModeli: (pname: number, v: number) => e("glLightModel", [pname, [v]]),
      glLightModelfv: (pname: number, p: number) => e("glLightModel", [pname, this.f32(p, count(pname))]),
      glMaterialf: (f: number, pname: number, v: number) => e("glMaterial", [f, pname, [v]]),
      glMateriali: (f: number, pname: number, v: number) => e("glMaterial", [f, pname, [v]]),
      glMaterialfv: (f: number, pname: number, p: number) => e("glMaterial", [f, pname, this.f32(p, count(pname))]),
      glMaterialiv: (f: number, pname: number, p: number) => e("glMaterial", [f, pname, this.i32(p, count(pname))]),
      // Doku koordinatı
      glTexCoord1f: (s: number) => e("glTexCoord4f", [s, 0, 0, 1]),
      glTexCoord1d: (s: number) => e("glTexCoord4f", [s, 0, 0, 1]),
      glTexCoord2f: (s: number, t: number) => e("glTexCoord4f", [s, t, 0, 1]),
      glTexCoord2d: (s: number, t: number) => e("glTexCoord4f", [s, t, 0, 1]),
      glTexCoord2i: (s: number, t: number) => e("glTexCoord4f", [s, t, 0, 1]),
      glTexCoord2s: (s: number, t: number) => e("glTexCoord4f", [s, t, 0, 1]),
      glTexCoord3f: (s: number, t: number, r: number) => e("glTexCoord4f", [s, t, r, 1]),
      glTexCoord3d: (s: number, t: number, r: number) => e("glTexCoord4f", [s, t, r, 1]),
      glTexCoord4f: (s: number, t: number, r: number, q: number) => e("glTexCoord4f", [s, t, r, q]),
      glTexCoord4d: (s: number, t: number, r: number, q: number) => e("glTexCoord4f", [s, t, r, q]),
      glTexCoord2fv: (p: number) => e("glTexCoord4f", [...this.f32(p, 2), 0, 1]),
      glTexCoord2dv: (p: number) => e("glTexCoord4f", [...this.f64(p, 2), 0, 1]),
      glTexCoord2iv: (p: number) => e("glTexCoord4f", [...this.i32(p, 2), 0, 1]),
      glTexCoord3fv: (p: number) => e("glTexCoord4f", [...this.f32(p, 3), 1]),
      glTexCoord4fv: (p: number) => e("glTexCoord4f", this.f32(p, 4)),
      // Doku görüntüsü: pikseller çağrı anında okunur (display list'e değer olarak kaydedilir, OpenGL kuralı)
      glTexImage2D: (target: number, level: number, internal: number, w: number, h: number, border: number, format: number, type: number, p: number) => {
        const base = baseFormat(internal);
        if (!base) return this.warnOnce(`glTexImage2D: iç biçim 0x${internal.toString(16)} desteklenmiyor`);
        if (border !== 0) return this.warnOnce("glTexImage2D: doku kenarlığı (border = 1) desteklenmiyor; border 0 olmalı");
        const rgba = this.readImage("glTexImage2D", p, w, h, format, type);
        if (rgba !== false) e("glTexImage2D", [target, level, base, w, h, rgba]);
      },
      glTexSubImage2D: (target: number, level: number, x: number, y: number, w: number, h: number, format: number, type: number, p: number) => {
        const rgba = this.readImage("glTexSubImage2D", p, w, h, format, type);
        if (rgba) e("glTexSubImage2D", [target, level, x, y, w, h, rgba]);
      },
      gluBuild2DMipmaps: (target: number, internal: number, w: number, h: number, format: number, type: number, p: number) => {
        const base = baseFormat(internal);
        if (!base) {
          this.warnOnce(`gluBuild2DMipmaps: iç biçim 0x${internal.toString(16)} desteklenmiyor`);
          return 100900; // GLU_INVALID_ENUM
        }
        if (w < 1 || h < 1) return 100901; // GLU_INVALID_VALUE
        const rgba = this.readImage("gluBuild2DMipmaps", p, w, h, format, type);
        if (!rgba) return 100900;
        const max = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number;
        gluMipmaps(rgba, w, h, max).forEach((l, i) => e("glTexImage2D", [target, i, base, l.w, l.h, l.data]));
        return 0;
      },
      glTexParameteri: (t: number, pname: number, v: number) => e("glTexParameter", [t, pname, [v]]),
      glTexParameterf: (t: number, pname: number, v: number) => e("glTexParameter", [t, pname, [v]]),
      glTexParameteriv: (t: number, pname: number, p: number) => e("glTexParameter", [t, pname, this.i32(p, pname === TX.TEXTURE_BORDER_COLOR ? 4 : 1)]),
      glTexParameterfv: (t: number, pname: number, p: number) => e("glTexParameter", [t, pname, this.f32(p, pname === TX.TEXTURE_BORDER_COLOR ? 4 : 1)]),
      glTexEnvi: (t: number, pname: number, v: number) => e("glTexEnv", [t, pname, [v]]),
      glTexEnvf: (t: number, pname: number, v: number) => e("glTexEnv", [t, pname, [v]]),
      glTexEnvfv: (t: number, pname: number, p: number) => e("glTexEnv", [t, pname, this.f32(p, pname === TX.TEXTURE_ENV_COLOR ? 4 : 1)]),
      glTexEnviv: (t: number, pname: number, p: number) =>
        // tamsayı renk bileşenleri [-2^31, 2^31-1] → [-1, 1] (OpenGL dönüşümü); kip olduğu gibi
        e("glTexEnv", [t, pname, pname === TX.TEXTURE_ENV_COLOR ? this.i32(p, 4).map((v) => v / 2147483647) : this.i32(p, 1)]),
    });
    return imports;
  }
}
