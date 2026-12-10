// Yayın derlemesi eklentileri (vite.config.ts). Düz JS: Node API'leri için @types/node gerekmesin; türler vite-plugins.d.mts.
// Gerekçe ve ölçümler: docs/SECURITY-AUDIT.md, docs/OPTIMIZATION-REPORT.md
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

/** Derleme sonunda dist/asset-manifest.json: bu sürümün assets/ dosyaları. Hizmet çalışanı (public/sw.js) önbellekte
 *  bu listede olmayan eski sürüm dosyalarını siler; yoksa her yayın ziyaretçide birkaç MB çöp bırakır. Worker alt
 *  derlemeleri de bitmiş olsun diye closeBundle'da klasör listelenir. */
export function assetManifest() {
  let outDir = "dist";
  return {
    name: "oglide-asset-manifest",
    apply: "build",
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(join(outDir, "assets")).sort();
      writeFileSync(join(outDir, "asset-manifest.json"), JSON.stringify(files));
    },
  };
}

/** Yayınlanan sayfaya CSP <meta>'sı (GitHub Pages yanıt başlığı koyamaz). Yerel moddaki başlıkla
 *  (backend/security.py) aynı ilkeler + tarayıcıda derleyici/program için 'wasm-unsafe-eval'. Yerel modda iki
 *  politika kesişir (başlıkta wasm yok, orada gerekmez). Yalnız derlemede: geliştirme sunucusu satır içi betik ekler.
 *  frame-ancestors <meta>'da geçersiz olduğundan yok (Pages'te çerçeveleme kabul edilen risk). */
export const CSP_META = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "worker-src 'self' blob:",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export function cspMeta() {
  return {
    name: "oglide-csp-meta",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP_META }, injectTo: "head-prepend" },
    ],
  };
}

/** Monaco kendi içine gömülü (eski, bilinen açıklı) DOMPurify kopyasını göreli yolla içe aktarır; package.json'daki
 *  `overrides` bu kopyaya ulaşmaz. İçe aktarmayı npm'deki güncel `dompurify` paketine yönlendirir (API aynı:
 *  sanitize/addHook/removeAllHooks). Doğrulama: derlenmiş pakette yalnız güncel sürüm (docs/SECURITY-AUDIT.md). */
export function monacoDompurify() {
  return {
    name: "oglide-monaco-dompurify",
    enforce: "pre",
    resolveId(source, importer, opts) {
      if (source === "./dompurify/dompurify.js" && importer?.replaceAll("\\", "/").includes("monaco-editor/esm/vs/base/browser/"))
        return this.resolve("dompurify", importer, { ...opts, skipSelf: true });
      return null;
    },
  };
}

export const TRADEMARK_NOTICE = [
  "OpenGL(R) and the oval logo are trademarks or registered trademarks of Hewlett Packard Enterprise in the",
  "United States and/or other countries worldwide. WebGL is a trademark of the Khronos Group Inc.",
  "This project is not affiliated with or endorsed by Hewlett Packard Enterprise or the Khronos Group.",
  "",
  "OpenGL(R) ve oval logo, Hewlett Packard Enterprise'ın ABD'de ve/veya diğer ülkelerde markası veya tescilli",
  "markasıdır; WebGL, Khronos Group Inc.'in markasıdır. Bu proje Hewlett Packard Enterprise veya Khronos Group",
  "ile bağlantılı değildir ve onlarca onaylanmamıştır. Uygulamanın logosu özgündür, resmî OpenGL logosu değildir.",
].join("\n");

/** Derleme sonunda dist/LICENSES.txt: projenin MIT lisansı, marka bildirimi ve sitede dağıtılan üçüncü taraf kodun
 *  lisansları. Ana paketin bağımlılıklarını Vite toplar (build.license → .vite/licenses.json); Vite'ın görmediği
 *  parçalar elle eklenir: Worker'daki derleyici (@yowasp/clang, npm paketinde lisans dosyası yok →
 *  licenses/llvm-toolchain.txt), Monaco'nun içerdiği kodların bildirimi, Tailwind'in ürettiği CSS ve FreeGLUT yazı
 *  tipi verisi. MIT/Apache-2.0 lisansları dağıtılan kopyayla birlikte lisans metnini ister (docs/TASKS.md). */
export function thirdPartyLicenses() {
  let root = ".";
  let outDir = "dist";
  return {
    name: "oglide-third-party-licenses",
    apply: "build",
    configResolved(c) {
      root = c.root;
      outDir = resolve(c.root, c.build.outDir);
    },
    closeBundle() {
      const meta = join(outDir, ".vite", "licenses.json");
      if (!existsSync(meta)) throw new Error("build.license çıktısı yok: vite.config.ts'de build.license ayarını kontrol edin");
      const read = (p) => readFileSync(resolve(root, p), "utf8").replace(/\r\n/g, "\n").trim();
      const version = (pkg) => JSON.parse(read(`node_modules/${pkg}/package.json`)).version;
      const fontNotice = read("src/runtime/glutFontData.ts")
        .split("\n")
        .filter((l) => l.startsWith("//"))
        .map((l) => l.replace(/^\/\/ ?/, ""));
      const freeglut = fontNotice.slice(fontNotice.indexOf("Freeglut Copyright"), fontNotice.findIndex((l) => l.startsWith("Bitmap glif"))).join("\n").trim();
      const bundled = JSON.parse(readFileSync(meta, "utf8")).map((d) => ({ title: `${d.name} ${d.version} (${d.identifier})`, text: d.text }));
      const extra = [
        { title: "@yowasp/clang 21.1.4-3 — derleyici (Worker)", text: read("licenses/llvm-toolchain.txt") },
        { title: `monaco-editor ${version("monaco-editor")} — içerdiği üçüncü taraf kod`, text: read("node_modules/monaco-editor/ThirdPartyNotices.txt") },
        { title: `tailwindcss ${version("tailwindcss")} (MIT) — üretilen CSS`, text: read("node_modules/tailwindcss/LICENSE") },
        { title: "FreeGLUT 3.8.0 yazı tipi verisi (src/runtime/glutFontData.ts)", text: freeglut },
      ];
      const line = "=".repeat(78);
      const parts = [
        "OpenGL Web IDE — lisanslar ve marka bildirimi",
        line,
        read("../LICENSE"),
        line,
        TRADEMARK_NOTICE,
        line,
        "Üçüncü taraf yazılımlar (bu sitede dağıtılan kod)",
        ...[...bundled, ...extra].flatMap((d) => [line, d.title, "-".repeat(Math.min(78, d.title.length)), (d.text ?? "(lisans metni paketle gelmiyor)").trim()]),
      ];
      // BOM: text/plain karakter kümesi belirtilmezse de Türkçe harfler doğru görünsün
      writeFileSync(join(outDir, "LICENSES.txt"), "﻿" + parts.join("\n\n") + "\n");
      rmSync(join(outDir, ".vite"), { recursive: true, force: true });
    },
  };
}
