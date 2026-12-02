// Tarayıcı modunda hangi kütüphane (başlık dosyası) ve fonksiyon var — herkesin anlayacağı dille.
// Fonksiyon listesi taklit başlıklarının kendisinden okunur (tek kaynak); standart başlıklar tarayıcı
// derleyicisiyle tek tek denenerek belirlendi (2026-12-02: -fsyntax-only, wasm32-wasip1).

export type Status = "var" | "kısmen" | "yok" | "atlanır";

export interface HeaderInfo {
  status: Status;
  /** Kısa açıklama: ne işe yarar / neden yok */
  label: string;
  /** Yoksa ne yapılmalı */
  advice?: string;
}

const OPENGL: Record<string, string> = {
  "GL/gl.h": "OpenGL: çizim komutları",
  "GL/glu.h": "GLU: kamera ve görüş açısı yardımcıları",
  "GL/glut.h": "GLUT: pencere, klavye, fare ve zamanlayıcı",
  "GL/freeglut.h": "FreeGLUT: pencere, klavye, fare ve zamanlayıcı",
  "GL/glaux.h": "GLAUX: eski Microsoft yardımcı kütüphanesi (GLUT üzerinden çalışır)",
  "glad/gl.h": "GLAD: modern OpenGL (shader) komutları",
  "GLFW/glfw3.h": "GLFW: modern profil için pencere ve girdi",
};

const C_STD = ["assert.h", "ctype.h", "errno.h", "float.h", "limits.h", "math.h", "stdarg.h", "stdbool.h", "stddef.h",
  "stdint.h", "stdio.h", "stdlib.h", "string.h", "time.h", "inttypes.h", "locale.h", "wchar.h", "complex.h", "unistd.h",
  "malloc.h"];
const CXX_STD = ["iostream", "vector", "string", "cmath", "algorithm", "map", "unordered_map", "array", "memory",
  "sstream", "fstream", "cstdio", "cstdlib", "chrono", "functional", "random", "iomanip", "set", "list", "deque",
  "stdexcept", "utility", "numeric", "limits", "cstring", "tuple", "optional", "exception"];
const PARTIAL: Record<string, string> = {
  "windows.h": "yalnız temel tanımlar var (CALLBACK, DWORD…) ki eski örnekler derlensin; Windows'un kendi komutları çalışmaz",
  "pthread.h": "eklenir ama tarayıcıda aynı anda birden çok iş (thread) çalıştırılamaz",
  "threads.h": "eklenir ama tarayıcıda aynı anda birden çok iş (thread) çalıştırılamaz",
  thread: "eklenir ama tarayıcıda aynı anda birden çok iş (thread) çalıştırılamaz",
};
const MISSING: Record<string, string> = {
  "GL/glew.h": "modern OpenGL için <glad/gl.h> kullanın (GLEW ile aynı işi yapar)",
  "GL/glext.h": "gerekmez; bu satırı silin",
  "conio.h": "getch() gibi komutlar yerine klavye için glutKeyboardFunc kullanın",
  "signal.h": "tarayıcıda yok; bu satırı silin",
  "setjmp.h": "tarayıcıda yok; bu satırı silin",
  "glm/glm.hpp": "GLM matematik kütüphanesi yok; matrisleri kendiniz hesaplayın",
  "stb_image.h": "resim yükleme kütüphanesi yok",
  "SOIL.h": "resim yükleme kütüphanesi yok",
};

export function headerStatus(header: string): HeaderInfo {
  if (header in OPENGL) return { status: "var", label: OPENGL[header] };
  if (C_STD.includes(header)) return { status: "var", label: "C standart kütüphanesi" };
  if (CXX_STD.includes(header)) return { status: "var", label: "C++ standart kütüphanesi" };
  if (header in PARTIAL) return { status: "kısmen", label: PARTIAL[header] };
  const advice = MISSING[header] ?? "bu IDE'de bulunan kütüphaneler: GL/gl.h, GL/glu.h, GL/glut.h, GL/glaux.h, glad/gl.h, GLFW/glfw3.h ve C/C++ standart kütüphaneleri";
  return { status: "yok", label: "bu kütüphane IDE'de yok", advice };
}

export interface IncludeInfo extends HeaderInfo {
  header: string;
  line: number;
  /** Satırın bittiği sütun (1'den başlar, Monaco için satır sonu + 1) */
  endColumn: number;
}

const INCLUDE = /^\s*#\s*include\s*([<"])([^>"]+)[>"]/;
const WIN_GUARD = /^\s*#\s*(?:ifdef\s+_?WIN32\b|if\s+defined\s*\(?\s*_?WIN32\b)/;

/** Koddaki #include satırları ve her birinin IDE'de olup olmadığı. projectFiles: "src/x.h" gibi yollar. */
export function findIncludes(code: string, projectFiles: string[]): IncludeInfo[] {
  const names = new Set(projectFiles.map((p) => p.split("/").at(-1)!));
  const paths = new Set(projectFiles.map((p) => p.replace(/^src\//, "")));
  const out: IncludeInfo[] = [];
  const stack: boolean[] = []; // her #if için: _WIN32 bloğunun içinde miyiz
  code.split("\n").forEach((text, i) => {
    if (/^\s*#\s*if/.test(text)) stack.push(WIN_GUARD.test(text));
    else if (/^\s*#\s*else/.test(text) && stack.length) stack[stack.length - 1] = false;
    else if (/^\s*#\s*endif/.test(text)) stack.pop();
    const m = text.match(INCLUDE);
    if (!m) return;
    const [, quote, header] = m;
    let info: HeaderInfo;
    if (stack.includes(true)) {
      info = { status: "atlanır", label: "yalnız Windows'ta derlenir; tarayıcıda bu satır atlanır, sorun değil" };
    } else if (quote === '"' && !(header in OPENGL)) {
      info = names.has(header) || paths.has(header)
        ? { status: "var", label: "projede var" }
        : { status: "yok", label: "projede bulunamadı", advice: "dosya adını kontrol edin ya da bu dosyayı projeye ekleyin" };
    } else {
      info = headerStatus(header);
    }
    out.push({ ...info, header, line: i + 1, endColumn: text.length + 1 });
  });
  return out;
}

// ---- Fonksiyonlar ----

const HEADERS = {
  ...import.meta.glob("../../compiler/include/**/*.h", { query: "?raw", import: "default", eager: true }),
  ...import.meta.glob("../../../../templates/legacy-freeglut/include/**/*.h", { query: "?raw", import: "default", eager: true }),
} as Record<string, string>;
const AVAILABLE = new Set(
  Object.values(HEADERS).flatMap((src) => [...src.matchAll(/\b((?:gl|glu|glut|glfw|glad|aux)[A-Z]\w*)\s*\(/g)].map((m) => m[1])),
);

export function isAvailableFunction(name: string): boolean {
  return AVAILABLE.has(name);
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

/** En yakın var olan fonksiyon adı (yazım hatası için; en fazla 2 harf fark). */
export function closestFunction(name: string): string | null {
  let best: string | null = null;
  let bestD = 3;
  for (const f of AVAILABLE) {
    if (Math.abs(f.length - name.length) > 2) continue;
    const d = distance(name.toLowerCase(), f.toLowerCase());
    if (d < bestD) [best, bestD] = [f, d];
  }
  return best && best !== name ? best : null;
}

const SPECIAL: [RegExp, string][] = [
  [/^glut(Solid|Wire)/, "hazır 3B şekiller (küre, küp…) tarayıcı sürümünde henüz yok; yerel modda çalışır. Şimdilik şekli glBegin/glEnd ile kendiniz çizin"],
  [/^gl(Light|Material|Normal)/, "ışık ve malzeme komutları tarayıcı sürümünde henüz yok; yerel modda çalışır. Şimdilik renkleri glColor3f ile verin"],
  [/^glTexCoord/, "eski tarz doku (resim kaplama) tarayıcı sürümünde henüz yok; yerel modda çalışır"],
  [/^glutSpecialFunc$/, "ok tuşları desteklenmiyor; harf tuşları için glutKeyboardFunc kullanın (ör. w, a, s, d)"],
  [/^glRect/, "dikdörtgen için glBegin(GL_QUADS) ile dört köşeyi glVertex2f ile verin"],
  [/^(gluLookAt|glFrustum)$/, "henüz yok; kamerayı gluPerspective ile açıp glTranslatef/glRotatef ile konumlayın"],
  [/^aux(RGB|DIB)ImageLoad/, "resim yükleme (GLAUX) bu IDE'de yok; dokuyu kod içinde bir dizi olarak tanımlayın"],
  [/^auxDrawStr/, "ekrana yazı yazma (GLAUX) bu IDE'de yok"],
  [/^aux(Solid|Wire)(Teapot|Icosahedron|Dodecahedron)$/, "bu hazır şekil tarayıcı sürümünde yok; yerel modda çalışır"],
  [/^glut(Bitmap|Stroke)/, "ekrana yazı yazma tarayıcı sürümünde henüz yok; yerel modda çalışır"],
];

/** Bulunamayan bir fonksiyon için ne yapılacağı (web = tarayıcı modu). */
export function functionAdvice(name: string, web: boolean): string {
  // Aynı komutun başka bir sayı türü (glVertex2d → glVertex2f)
  const base = name.match(/^(gl[A-Z]\w*?[1-4])(?:d|f|i|s|b|ub|us|ui)v?$/)?.[1];
  if (web && base) {
    const alt = [`${base}f`, `${base}i`, `${base}ub`].find(isAvailableFunction);
    if (alt && alt !== name) return `aynı işi yapan ${alt} komutunu kullanın (sayıları ondalıklı verin, ör. 1.0f)`;
  }
  if (web) for (const [re, text] of SPECIAL) if (re.test(name)) return text;
  const near = closestFunction(name);
  if (near) return `büyük ihtimalle ${near} yazmak istediniz`;
  if (web && /^(gl|glu|glut|glfw|aux)[A-Z]/.test(name)) {
    return "bu OpenGL komutu IDE'nin tarayıcı sürümünde henüz yok; yerel modda çalışır";
  }
  return "adın yazımını kontrol edin (büyük/küçük harf önemli); doğruysa bu komutun bulunduğu kütüphaneyi dosyanın başına #include ile ekleyin";
}
