import { describe, expect, it } from "vitest";
import { GL } from "./geometry";
import { cube, sphere, torus } from "./shapes";

describe("GLUT şekilleri (FreeGLUT 3.0 düzeni)", () => {
  it("dolu küre: yığın sayısı kadar üçgen şeridi; kutuplar ±r, normaller birim", () => {
    const s = sphere(2, 8, 4, true);
    expect(s).toHaveLength(4);
    expect(s.every((p) => p.mode === GL.TRIANGLE_STRIP)).toBe(true);
    expect(s[0].verts[1].p).toEqual([0, 0, 2]); // üst kutup
    expect(s[3].verts[0].p).toEqual([0, 0, -2]); // alt kutup
    for (const p of s) for (const v of p.verts) expect(Math.hypot(...v.n)).toBeCloseTo(1);
    expect(s[1].verts).toHaveLength((8 + 1) * 2);
  });

  it("tel küre: dilim başına bir boylam (kutuptan kutba), yığın-1 enlem halkası", () => {
    const s = sphere(1, 6, 5, false);
    expect(s.filter((p) => p.mode === GL.LINE_STRIP)).toHaveLength(6);
    expect(s.filter((p) => p.mode === GL.LINE_LOOP)).toHaveLength(4);
    expect(s[0].verts).toHaveLength(6); // üst + 4 halka + alt
  });

  it("küp: 6 yüz; tel = dörtlü döngü, dolu = yüz başına 2 üçgen ve yüz normali", () => {
    expect(cube(2, false).map((p) => p.verts.length)).toEqual([4, 4, 4, 4, 4, 4]);
    const solid = cube(2, true);
    expect(solid[0].mode).toBe(GL.TRIANGLES);
    expect(solid[0].verts).toHaveLength(6);
    expect(solid[0].verts[0].n).toEqual([0, 0, 1]);
    expect(Math.max(...solid.flatMap((p) => p.verts.map((v) => v.p[0])))).toBe(1); // kenar 2 → ±1
  });

  it("simit: xy düzleminde, z ekseni çevresinde; iç ve dış yarıçap", () => {
    const t = torus(0.5, 2, 6, 8, false);
    const xs = t.flatMap((p) => p.verts.map((v) => Math.hypot(v.p[0], v.p[1])));
    expect(Math.max(...xs)).toBeCloseTo(2.5);
    expect(Math.min(...xs)).toBeCloseTo(1.5);
    expect(t).toHaveLength(8 + 6);
    expect(torus(0.5, 2, 6, 8, true)).toHaveLength(6);
  });
});
