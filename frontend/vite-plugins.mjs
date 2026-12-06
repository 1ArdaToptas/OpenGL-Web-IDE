// Yayın derlemesi eklentileri (vite.config.ts). Düz JS: Node API'leri için @types/node gerekmesin; türler vite-plugins.d.mts.
// Gerekçe ve ölçümler: docs/SECURITY-AUDIT.md, docs/OPTIMIZATION-REPORT.md
import { readdirSync, writeFileSync } from "node:fs";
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
