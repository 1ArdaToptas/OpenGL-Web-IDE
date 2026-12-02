// OpenGL 1.x sabit işlevli ışıklandırma (OpenGL 2.1 belirtimi §2.14.1), köşe başına (Gouraud).
// Tüm konum/yönler GÖZ uzayındadır: glLightfv(GL_POSITION) o anki model-görünüm matrisiyle dönüştürülüp saklanır.
// Kapsam dışı (belgelendi): iki yüzlü ışık (GL_LIGHT_MODEL_TWO_SIDE), ayrı speküler renk, indeks kipi.
export type Vec4 = [number, number, number, number];

export interface Light {
  enabled: boolean;
  ambient: Vec4;
  diffuse: Vec4;
  specular: Vec4;
  /** Göz uzayında; w = 0 yönlü (sonsuz uzak), w ≠ 0 noktasal */
  position: Vec4;
  /** Göz uzayında spot yönü */
  spotDirection: [number, number, number];
  spotExponent: number;
  /** Derece; 180 = spot değil */
  spotCutoff: number;
  /** [sabit, doğrusal, karesel] */
  attenuation: [number, number, number];
}

export interface Material {
  ambient: Vec4;
  diffuse: Vec4;
  specular: Vec4;
  emission: Vec4;
  shininess: number;
}

export interface Lighting {
  lights: Light[];
  front: Material;
  back: Material;
  model: { ambient: Vec4; localViewer: boolean };
}

const light = (i: number): Light => ({
  enabled: false,
  ambient: [0, 0, 0, 1],
  diffuse: i === 0 ? [1, 1, 1, 1] : [0, 0, 0, 1],
  specular: i === 0 ? [1, 1, 1, 1] : [0, 0, 0, 1],
  position: [0, 0, 1, 0],
  spotDirection: [0, 0, -1],
  spotExponent: 0,
  spotCutoff: 180,
  attenuation: [1, 0, 0],
});

const material = (): Material => ({
  ambient: [0.2, 0.2, 0.2, 1],
  diffuse: [0.8, 0.8, 0.8, 1],
  specular: [0, 0, 0, 1],
  emission: [0, 0, 0, 1],
  shininess: 0,
});

/** OpenGL'in varsayılan ışık durumu (8 ışık). */
export function createLighting(): Lighting {
  return {
    lights: Array.from({ length: 8 }, (_, i) => light(i)),
    front: material(),
    back: material(),
    model: { ambient: [0.2, 0.2, 0.2, 1], localViewer: false },
  };
}

const norm = (v: number[]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** Göz uzayındaki köşe (p) ve normal (n) için ışıklı renk. Normal verildiği gibi kullanılır (GL_NORMALIZE yok). */
export function shade(L: Lighting, p: number[], n: number[], m: Material = L.front): Vec4 {
  const w = p[3] || 1;
  const P = [p[0] / w, p[1] / w, p[2] / w];
  const c = [0, 1, 2].map((k) => m.emission[k] + L.model.ambient[k] * m.ambient[k]);
  for (const l of L.lights) {
    if (!l.enabled) continue;
    let Ldir: [number, number, number];
    let att = 1;
    if (l.position[3] !== 0) {
      const lp = [l.position[0] / l.position[3], l.position[1] / l.position[3], l.position[2] / l.position[3]];
      const v = [lp[0] - P[0], lp[1] - P[1], lp[2] - P[2]];
      const d = Math.hypot(v[0], v[1], v[2]);
      Ldir = norm(v);
      const [k0, k1, k2] = l.attenuation;
      att = 1 / (k0 + k1 * d + k2 * d * d);
    } else {
      Ldir = norm(l.position);
    }
    let spot = 1;
    if (l.spotCutoff !== 180) {
      const cos = dot([-Ldir[0], -Ldir[1], -Ldir[2]], norm(l.spotDirection));
      spot = cos < Math.cos((l.spotCutoff * Math.PI) / 180) ? 0 : Math.max(cos, 0) ** l.spotExponent;
    }
    const nl = dot(n, Ldir);
    const V = L.model.localViewer ? norm([-P[0], -P[1], -P[2]]) : [0, 0, 1];
    const H = norm([Ldir[0] + V[0], Ldir[1] + V[1], Ldir[2] + V[2]]);
    const nh = nl > 0 ? Math.max(dot(n, H), 0) : 0;
    const specPow = nh > 0 ? nh ** m.shininess : m.shininess === 0 && nl > 0 ? 1 : 0;
    for (let k = 0; k < 3; k++) {
      c[k] += att * spot * (l.ambient[k] * m.ambient[k] + Math.max(nl, 0) * l.diffuse[k] * m.diffuse[k]
        + (nl > 0 ? specPow : 0) * l.specular[k] * m.specular[k]);
    }
  }
  return [clamp(c[0]), clamp(c[1]), clamp(c[2]), clamp(m.diffuse[3])];
}
