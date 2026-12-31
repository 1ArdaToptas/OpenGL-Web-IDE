// Görüntüyü ayrı pencerede (ya da açılır pencere engellenirse uygulama içinde genişletilmiş panelde) gösterir.
// Görüntü düğümü buraya TAŞINIR, kopyalanmaz: aynı program, aynı render oturumu; yeniden çalıştırınca yeni tuval de
// aynı düğüme girdiği için burada belirir. Kapatınca düğüm ana sekmeye döner, program durdurulmaz.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../../ui/Icon";
import { REFIT_EVENT, placeHost, syncStyles, syncTheme } from "./viewerDom";

export interface ViewerWindowProps {
  /** Açılan tarayıcı penceresi; null → uygulama içi genişletilmiş panel. */
  win: Window | null;
  /** Taşınan görüntü düğümü. */
  host: HTMLElement;
  /** Kapanınca düğümün döneceği yer (ana sekmedeki Görüntü alanı). */
  home: () => HTMLElement | null;
  title: string;
  /** Tema değişince ayrı pencere de güncellensin. */
  theme: string;
  /** Pencere kapandı / sekmeye geri alındı. `focusMain`: ana pencereyi öne getir. */
  onDock: (focusMain: boolean) => void;
}

export function ViewerWindow({ win, host, home, title, theme, onDock }: ViewerWindowProps) {
  const doc = win?.document ?? document;
  // Portal kökü: ayrı pencerede gövdenin kendisi, uygulama içinde body'ye eklenen bir kap
  const [root] = useState(() => {
    const el = doc.createElement("div");
    el.className = "h-full";
    return el;
  });
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [maximized, setMaximized] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const normalSize = useRef<[number, number, number, number] | null>(null);
  const onDockRef = useRef(onDock);
  onDockRef.current = onDock;
  const homeRef = useRef(home);
  homeRef.current = home;

  // Kök + stiller (yalnız ayrı pencerede; uygulama içinde aynı belge zaten stilli)
  useLayoutEffect(() => {
    if (win) {
      win.document.title = title;
      syncStyles(document, win.document);
      Object.assign(win.document.body.style, { margin: "0", height: "100vh", overflow: "hidden" });
      win.document.body.replaceChildren(root);
    } else {
      document.body.appendChild(root);
    }
    return () => root.remove();
  }, [win, root]);

  useEffect(() => {
    if (win) win.document.title = title;
  }, [win, title]);

  useEffect(() => {
    if (win) syncTheme(document, win.document);
  }, [win, theme]);

  // Görüntü düğümünü sahneye taşı; sahne boyutu değişince tuval yeniden sığsın
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    placeHost(host, stage, true);
    const RO = (doc.defaultView as (Window & typeof globalThis) | null)?.ResizeObserver;
    const ro = RO ? new RO(() => host.dispatchEvent(new Event(REFIT_EVENT))) : null;
    ro?.observe(stage);
    return () => {
      ro?.disconnect();
      // Kapanmadan önce düğüm ana sekmeye döner (belge yok olmadan): program kesintisiz sürer
      placeHost(host, homeRef.current(), false);
    };
  }, [host, doc]);

  // Ayrı pencere: kullanıcı işletim sisteminin kapat düğmesiyle kapatırsa; ana sayfa kapanırsa pencereyi de kapat
  useEffect(() => {
    if (!win) return;
    const closed = () => {
      placeHost(host, homeRef.current(), false);
      onDockRef.current(false);
    };
    const closeChild = () => win.close();
    win.addEventListener("pagehide", closed);
    window.addEventListener("pagehide", closeChild);
    return () => {
      win.removeEventListener("pagehide", closed);
      window.removeEventListener("pagehide", closeChild);
      if (!win.closed) win.close();
    };
  }, [win, host]);

  useEffect(() => {
    const d = doc;
    const sync = () => setFullscreen(d.fullscreenElement === frameRef.current);
    d.addEventListener("fullscreenchange", sync);
    return () => d.removeEventListener("fullscreenchange", sync);
  }, [doc]);

  // Uygulama içi panelde Esc ile sekmeye dön (tam ekrandaysa önce tarayıcı tam ekrandan çıkar)
  useEffect(() => {
    if (win) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) onDockRef.current(true);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [win]);

  function toggleMaximize() {
    if (win) {
      if (!maximized) {
        normalSize.current = [win.outerWidth, win.outerHeight, win.screenX, win.screenY];
        const s = win.screen as Screen & { availLeft?: number; availTop?: number };
        win.moveTo(s.availLeft ?? 0, s.availTop ?? 0);
        win.resizeTo(s.availWidth, s.availHeight);
      } else if (normalSize.current) {
        const [w, h, x, y] = normalSize.current;
        win.resizeTo(w, h);
        win.moveTo(x, y);
      }
    }
    setMinimized(false);
    setMaximized((m) => !m);
  }

  function toggleFullscreen() {
    const d = doc;
    if (d.fullscreenElement) void d.exitFullscreen?.();
    else void frameRef.current?.requestFullscreen?.().catch(() => {});
  }

  const btn =
    "ui-btn grid h-8 w-8 cursor-pointer place-items-center rounded text-fg-muted hover:bg-surface-2 hover:text-fg aria-pressed:text-fg";

  const controls = (
    <div role="toolbar" aria-label="Görüntü penceresi denetimleri" className="flex items-center gap-1">
      {!win && (
        <button type="button" aria-label={minimized ? "Geri yükle" : "Küçült"} title={minimized ? "Geri yükle" : "Küçült"} aria-pressed={minimized} onClick={() => setMinimized((m) => !m)} className={btn}>
          <Icon name="minimize" />
        </button>
      )}
      <button
        type="button"
        aria-label={maximized ? "Normal boyut" : "Büyüt"}
        title={maximized ? "Normal boyut" : "Büyüt"}
        onClick={toggleMaximize}
        className={btn}
      >
        <Icon name={maximized ? "restore" : "maximize"} />
      </button>
      <button
        type="button"
        aria-label={fullscreen ? "Tam ekrandan çık" : "Tam ekran"}
        title={fullscreen ? "Tam ekrandan çık" : "Tam ekran"}
        onClick={toggleFullscreen}
        className={btn}
      >
        <Icon name="fullscreen" />
      </button>
      <button type="button" aria-label="Sekmeye geri al" title="Sekmeye geri al" onClick={() => onDock(true)} className={btn}>
        <Icon name="dockBack" className="rotate-180" />
      </button>
      <button type="button" aria-label="Kapat" title="Kapat (program çalışmaya devam eder)" onClick={() => onDock(false)} className={btn}>
        <Icon name="close" />
      </button>
    </div>
  );

  const body = (
    <div
      ref={frameRef}
      role={win ? "main" : "dialog"}
      aria-label="Görüntü (ayrı pencere)"
      className={
        win
          ? "flex h-full flex-col bg-bg text-fg"
          : `ui-window fixed z-40 flex flex-col rounded border border-border-strong bg-bg text-fg shadow-lg ${
              maximized ? "inset-2" : minimized ? "right-2 bottom-8 w-72" : "inset-x-[8%] top-[8%] bottom-[10%]"
            }`
      }
    >
      <header className="ui-titlebar flex h-10 shrink-0 items-center gap-2 border-b border-border bg-surface px-3">
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{title}</span>
        {controls}
      </header>
      {/* Küçültülünce sahne gizlenir ama bağlı kalır: program ve tuval yaşamaya devam eder */}
      <div ref={stageRef} className="min-h-0 flex-1 bg-stage" hidden={minimized} data-testid="viewer-stage" />
    </div>
  );

  return createPortal(body, root);
}
