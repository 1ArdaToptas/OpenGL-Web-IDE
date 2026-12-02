import { describe, expect, it } from "vitest";
import * as M from "./matrix";

const close = (a: ArrayLike<number>, b: ArrayLike<number>) => Array.from(a).forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));

describe("gluLookAt / glFrustum / ters matris / normal dönüşümü", () => {
  it("lookAt (0,0,5)→orijin, yukarı y: z ekseninde -5 öteleme ile aynı", () => {
    close(M.lookAt(0, 0, 5, 0, 0, 0, 0, 1, 0), M.translate(0, 0, -5));
  });

  it("lookAt yandan bakış: dünya +x yönündeki nokta ekranın sağı değil göz ekseni olur", () => {
    const m = M.lookAt(5, 0, 0, 0, 0, 0, 0, 1, 0); // +x'ten orijine bak
    const [x, y, z] = M.transform(m, 0, 0, 0);
    expect([x, y, z].map((v) => +v.toFixed(6) + 0)).toEqual([0, 0, -5]);
    const [, , zf] = M.transform(m, -1, 0, 0); // daha uzak
    expect(zf).toBeCloseTo(-6);
  });

  it("frustum, perspective ile aynı biçimde (simetrik)", () => {
    const n = 1, f = 10, t = Math.tan((30 * Math.PI) / 180) * n, r = t * 1.5;
    close(M.frustum(-r, r, -t, t, n, f), M.perspective(60, 1.5, n, f));
  });

  it("invert: M · M⁻¹ = I", () => {
    const m = M.multiply(M.translate(1, 2, 3), M.multiply(M.rotate(30, 1, 1, 0), M.scale(2, 3, 4)));
    close(M.multiply(m, M.invert(m)!), M.identity());
  });

  it("normal, ters-devrik ile dönüşür: düzgün olmayan ölçekte yüzeye dik kalır", () => {
    const m = M.scale(2, 1, 1);
    const [nx, ny] = M.transformNormal(m, 1, 1, 0); // x yönünde germe → normal x'te küçülür
    expect(nx).toBeCloseTo(0.5);
    expect(ny).toBeCloseTo(1);
  });
});
