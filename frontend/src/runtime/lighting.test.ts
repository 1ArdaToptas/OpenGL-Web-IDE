import { describe, expect, it } from "vitest";
import { createLighting, shade } from "./lighting";

const close = (a: number[], b: number[], d = 4) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], d));

describe("sabit işlevli ışıklandırma (OpenGL 1.x denklemi, köşe başına)", () => {
  it("ışık kapalıyken yalnız sahne ortamı × malzeme ortamı + yayım", () => {
    const L = createLighting();
    // varsayılanlar: model ortamı 0.2, malzeme ortamı 0.2 → 0.04; alfa = dağınık alfa (1)
    close(shade(L, [0, 0, 0, 1], [0, 0, 1]), [0.04, 0.04, 0.04, 1]);
  });

  it("varsayılan GL_LIGHT0: (0,0,1) yönlü beyaz ışık; yüzü ışığa dönük normalde tam dağınık", () => {
    const L = createLighting();
    L.lights[0].enabled = true;
    // 0.04 (sahne) + 1·0.8 (dağınık); speküler malzeme 0 → katkı yok
    close(shade(L, [0, 0, -5, 1], [0, 0, 1]), [0.84, 0.84, 0.84, 1]);
  });

  it("açıya göre dağınık: N·L = cos 60° = 0.5", () => {
    const L = createLighting();
    L.lights[0].enabled = true;
    const n = [Math.sin(Math.PI / 3), 0, Math.cos(Math.PI / 3)];
    close(shade(L, [0, 0, -5, 1], n), [0.04 + 0.4, 0.44, 0.44, 1]);
  });

  it("ışığa sırtını dönen yüzde dağınık ve speküler 0", () => {
    const L = createLighting();
    L.lights[0].enabled = true;
    L.front.specular = [1, 1, 1, 1];
    L.front.shininess = 10;
    close(shade(L, [0, 0, -5, 1], [0, 0, -1]), [0.04, 0.04, 0.04, 1]);
  });

  it("speküler: sonsuz uzak gözde H = normalize(L + (0,0,1)); parlaklık üssü uygulanır", () => {
    const L = createLighting();
    L.lights[0].enabled = true;
    L.front.specular = [1, 1, 1, 1];
    L.front.shininess = 1;
    L.front.diffuse = [0, 0, 0, 1];
    // L = (0,0,1), N = (0,0,1) → N·H = 1 → speküler 1; + 0.04 ortam → 1 (sınırda kırpılır)
    close(shade(L, [0, 0, -5, 1], [0, 0, 1]), [1, 1, 1, 1]);
  });

  it("noktasal ışık ve sabit/doğrusal azalma", () => {
    const L = createLighting();
    const l = L.lights[0];
    l.enabled = true;
    l.position = [0, 0, 0, 1]; // gözde nokta ışık
    l.attenuation = [1, 1, 0]; // 1 / (1 + d)
    // köşe (0,0,-1): d = 1 → azalma 0.5; L = (0,0,1), N = (0,0,1)
    close(shade(L, [0, 0, -1, 1], [0, 0, 1]), [0.04 + 0.5 * 0.8, 0.44, 0.44, 1]);
  });

  it("spot: kesme açısı dışı karanlık", () => {
    const L = createLighting();
    const l = L.lights[0];
    l.enabled = true;
    l.position = [0, 0, 0, 1];
    l.spotDirection = [0, 0, -1];
    l.spotCutoff = 10;
    close(shade(L, [0, 0, -1, 1], [0, 0, 1]), [0.84, 0.84, 0.84, 1]); // tam ortada
    close(shade(L, [5, 0, -1, 1], [0, 0, 1]), [0.04, 0.04, 0.04, 1]); // dışarıda
  });

  it("renkli ışık ve malzeme bileşen bileşen çarpılır; yayım eklenir", () => {
    const L = createLighting();
    const l = L.lights[0];
    l.enabled = true;
    l.diffuse = [1, 0, 0, 1];
    L.front.diffuse = [0.5, 0.5, 0.5, 0.7];
    L.front.emission = [0, 0, 0.3, 1];
    L.model.ambient = [0, 0, 0, 1];
    close(shade(L, [0, 0, -5, 1], [0, 0, 1]), [0.5, 0, 0.3, 0.7]);
  });
});
