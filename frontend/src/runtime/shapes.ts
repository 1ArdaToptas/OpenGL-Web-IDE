// GLUT'un hazır 3B şekilleri — FreeGLUT 3.0 fg_geometry.c ile aynı köşe sırası ve şeritler
// (aynı üçgenleme → gerçek FreeGLUT ile aynı piksel). Saf: yalnız ilkel listesi üretir; çizimi LegacyGL yapar.
import { GL } from "./geometry";

export interface ShapeVertex {
  p: [number, number, number];
  n: [number, number, number];
}
export interface Primitive {
  mode: number;
  verts: ShapeVertex[];
}

/** fghCircleTable: n < 0 ters yön; half = yarım çember (kutuptan kutba). Boyut |n| + 1. */
function circleTable(n: number, half: boolean): { sin: number[]; cos: number[] } {
  const size = Math.abs(n);
  const angle = ((half ? 1 : 2) * Math.PI) / (n === 0 ? 1 : n);
  const sin = [0];
  const cos = [1];
  for (let i = 1; i < size; i++) {
    sin.push(Math.sin(angle * i));
    cos.push(Math.cos(angle * i));
  }
  if (half) {
    sin.push(0);
    cos.push(-1);
  } else {
    sin.push(sin[0]);
    cos.push(cos[0]);
  }
  return { sin, cos };
}

function sphereVertices(r: number, slices: number, stacks: number): ShapeVertex[] {
  const t1 = circleTable(-slices, false);
  const t2 = circleTable(stacks, true);
  const v: ShapeVertex[] = [{ p: [0, 0, r], n: [0, 0, 1] }];
  for (let i = 1; i < stacks; i++) {
    for (let j = 0; j < slices; j++) {
      const x = t1.cos[j] * t2.sin[i], y = t1.sin[j] * t2.sin[i], z = t2.cos[i];
      v.push({ p: [x * r, y * r, z * r], n: [x, y, z] });
    }
  }
  v.push({ p: [0, 0, -r], n: [0, 0, -1] });
  return v;
}

export function sphere(r: number, slices: number, stacks: number, solid: boolean): Primitive[] {
  if (slices < 1 || stacks < 2) return [];
  const v = sphereVertices(r, slices, stacks);
  const last = v.length - 1;
  const out: Primitive[] = [];
  if (solid) {
    const strip = (idx: number[]) => out.push({ mode: GL.TRIANGLE_STRIP, verts: idx.map((k) => v[k]) });
    const top: number[] = [];
    for (let j = 0; j < slices; j++) top.push(j + 1, 0);
    top.push(1, 0);
    strip(top);
    for (let i = 0; i < stacks - 2; i++) {
      const off = 1 + i * slices;
      const s: number[] = [];
      for (let j = 0; j < slices; j++) s.push(off + j + slices, off + j);
      s.push(off + slices, off);
      strip(s);
    }
    const off = 1 + (stacks - 2) * slices;
    const bottom: number[] = [];
    for (let j = 0; j < slices; j++) bottom.push(last, off + j);
    bottom.push(last, off);
    strip(bottom);
  } else {
    for (let j = 0; j < slices; j++) {
      const idx = [0];
      for (let i = 0; i < stacks - 1; i++) idx.push(1 + i * slices + j);
      idx.push(last);
      out.push({ mode: GL.LINE_STRIP, verts: idx.map((k) => v[k]) });
    }
    for (let i = 0; i < stacks - 1; i++) {
      out.push({ mode: GL.LINE_LOOP, verts: v.slice(1 + i * slices, 1 + (i + 1) * slices) });
    }
  }
  return out;
}

const CUBE_V = [[.5, .5, .5], [-.5, .5, .5], [-.5, -.5, .5], [.5, -.5, .5], [.5, -.5, -.5], [.5, .5, -.5], [-.5, .5, -.5], [-.5, -.5, -.5]];
const CUBE_N = [[0, 0, 1], [1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, -1]];
const CUBE_F = [[0, 1, 2, 3], [0, 3, 4, 5], [0, 5, 6, 1], [1, 6, 7, 2], [7, 4, 3, 2], [4, 7, 6, 5]];

export function cube(size: number, solid: boolean): Primitive[] {
  return CUBE_F.map((f, i) => {
    const vs = f.map((k) => ({ p: CUBE_V[k].map((c) => c * size) as [number, number, number], n: CUBE_N[i] as [number, number, number] }));
    // Dolu: FreeGLUT yüzü (0,1,2) ve (0,2,3) üçgenlerine böler
    return solid ? { mode: GL.TRIANGLES, verts: [vs[0], vs[1], vs[2], vs[0], vs[2], vs[3]] } : { mode: GL.LINE_LOOP, verts: vs };
  });
}

export function torus(inner: number, outer: number, sides: number, rings: number, solid: boolean): Primitive[] {
  if (sides < 3 || rings < 3) return [];
  const psi = circleTable(rings, false);
  const phi = circleTable(-sides, false);
  const v: ShapeVertex[] = [];
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < sides; i++) {
      const rr = outer + phi.cos[i] * inner;
      v.push({
        p: [psi.cos[j] * rr, psi.sin[j] * rr, phi.sin[i] * inner],
        n: [psi.cos[j] * phi.cos[i], psi.sin[j] * phi.cos[i], phi.sin[i]],
      });
    }
  }
  const out: Primitive[] = [];
  if (solid) {
    for (let i = 0; i < sides; i++) {
      const ioff = i === sides - 1 ? -i : 1;
      const idx: number[] = [];
      for (let j = 0; j < rings; j++) idx.push(j * sides + i, j * sides + i + ioff);
      idx.push(i, i + ioff);
      out.push({ mode: GL.TRIANGLE_STRIP, verts: idx.map((k) => v[k]) });
    }
  } else {
    for (let j = 0; j < rings; j++) out.push({ mode: GL.LINE_LOOP, verts: v.slice(j * sides, (j + 1) * sides) });
    for (let i = 0; i < sides; i++) {
      out.push({ mode: GL.LINE_LOOP, verts: Array.from({ length: rings }, (_, j) => v[j * sides + i]) });
    }
  }
  return out;
}
