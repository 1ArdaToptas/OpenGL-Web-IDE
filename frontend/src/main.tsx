import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { BrowserCompiler } from "./compiler/compiler";
import { createProgressStore } from "./features/toolbar/DownloadStatus";
import "./index.css";
import { applyTheme, loadTheme } from "./features/theme/theme";
import { takeTokenFromLocation } from "./lib/token";
import { ProgramRunner } from "./runtime/runner";
import { BrowserIde } from "./web/browserIde";
import { WEB_EXAMPLES } from "./web/examples";
import { isOpenElsewhere, openProjectSession } from "./web/projectSession";
import { openStore, requestPersistence } from "./web/store";
import { browserSupport, supportMessage } from "./web/support";

applyTheme(loadTheme()); // ilk boyamadan önce: sakura seçiliyse koyu tema yanıp sönmesin

// Token yalnızca bellekte tutulur (ADR-016); adres çubuğundan hemen silinir.
const token = takeTokenFromLocation(window.location, window.history);
// Aynı adres yeniden açılırsa sayfa yüklenmez, yalnızca hash değişir: token'ı adres çubuğundan yine sil.
window.addEventListener("hashchange", () => takeTokenFromLocation(window.location, window.history));

const root = createRoot(document.getElementById("root")!);

if (token) {
  // Yerel mod: konsoldaki #token adresiyle açılan yerel servis (MinGW, masaüstü penceresi).
  root.render(
    <StrictMode>
      <App token={token} />
    </StrictMode>,
  );
} else {
  // Tarayıcı modu (ADR-019): kurulum yok; derleme ve çalıştırma bu tarayıcıda, ziyaretçinin donanımında.
  const canvasHost = document.createElement("div");
  // min-w-0/min-h-0: kap tuvalin boyutuna takılmadan küçülebilsin (yoksa panel daralınca tuval küçülmez, taşar)
  canvasHost.className = "flex h-full min-h-0 w-full min-w-0 items-center justify-center overflow-hidden";

  const rendererInfo = () => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl ? String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : "WebGL2 yok";
  };

  // Çevrimdışı önbellek: yalnız tarayıcı modu ve üretim derlemesi (geliştirmede eski dosya sunmasın)
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* önbellek olmadan da çalışır */
    });
  }

  let lastQuarter = -1;
  const downloads = createProgressStore();
  const compiler = new BrowserCompiler(undefined, (done, total) => {
    // İlk derlemede derleyici (~27 MB sıkıştırılmış) indirilir: durum çubuğunda sürekli, terminalde dörtte bir adımla.
    downloads.set(done, total);
    const fraction = total ? done / total : 0;
    const quarter = Math.floor(fraction * 4);
    if (quarter !== lastQuarter) {
      lastQuarter = quarter;
      ide.notify(`Derleyici indiriliyor (yalnız ilk seferde): %${Math.round(fraction * 100)}\n`);
    }
  });

  const { store, persistent } = await openStore();

  const ide: BrowserIde = new BrowserIde({
    store,
    examples: WEB_EXAMPLES,
    compiler,
    createRunner: (o) => new ProgramRunner(o),
    createCanvas: () => {
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 600;
      canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", "Program penceresi (tıklayın veya odaklayıp tuşa basın)");
      canvas.className = "max-h-full max-w-full border border-transparent outline-none focus-visible:outline-info";
      canvasHost.style.backgroundColor = ""; // yeni programın arka plan rengi gelene dek tema rengi
      canvasHost.replaceChildren(canvas);
      return canvas;
    },
    rendererInfo,
    requestPersistence: persistent ? () => void requestPersistence() : undefined,
  });

  root.render(
    <StrictMode>
      <App
        token={null}
        mode="web"
        deps={{
          api: ide.api,
          tools: ide.tools,
          createSocket: (project, h) => ide.createSocket(project, h),
          // Geçici depo sekmeye özeldir: paylaşılan bir şey yok, kilit gerekmez
          openSession: persistent ? openProjectSession : undefined,
          isOpenElsewhere: persistent ? isOpenElsewhere : undefined,
        }}
        canvasHost={canvasHost}
        downloads={downloads}
        supportNote={supportMessage(browserSupport())}
        temporaryStorage={!persistent}
      />
    </StrictMode>,
  );
}
