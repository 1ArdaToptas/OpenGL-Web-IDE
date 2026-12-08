// Görüntü alanını (programın canvas'ı / yerel moddaki video) belgeler arasında taşıyan yardımcılar.
// İlke: yeni render alanı yaratılmaz. Aynı DOM düğümü (ve içindeki, Worker'a devredilmiş OffscreenCanvas'ın yer
// tutucusu) ana sekmeyle ayrı pencere arasında taşınır; program ve render oturumu hiç kesilmez.

import { REFIT_EVENT } from "../../runtime/runner";

export { REFIT_EVENT };

/**
 * Görüntü düğümünü hedefe taşır. Başka belgeye geçerken adoptNode kullanılır. `grow`: ayrı pencere/genişletilmiş
 * görünümde görüntü alan büyüdükçe en-boy oranı korunarak büyütülür (panelde doğal boyutun üstüne çıkmaz).
 */
export function placeHost(host: HTMLElement, target: HTMLElement | null, grow: boolean): void {
  if (!target) return;
  if (host.parentElement !== target) {
    if (host.ownerDocument !== target.ownerDocument) target.ownerDocument.adoptNode(host);
    target.appendChild(host);
  }
  if (grow) host.dataset.grow = "1";
  else delete host.dataset.grow;
  // Belgeden çıkarılan <video> duraklar (HTML kuralı): taşındıktan sonra yeniden oynat
  for (const v of host.querySelectorAll("video")) void v.play?.()?.catch?.(() => {});
  host.dispatchEvent(new Event(REFIT_EVENT));
}

/** Ana belgenin stil sayfalarını ve tema değişkenlerini ayrı pencereye kopyalar (aynı tasarım, aynı tema). */
export function syncStyles(from: Document, to: Document): void {
  for (const old of to.head.querySelectorAll("[data-oglide-style]")) old.remove();
  for (const node of from.head.querySelectorAll('link[rel="stylesheet"], style')) {
    const copy = node.cloneNode(true) as HTMLElement;
    if (copy instanceof HTMLLinkElement || copy.tagName === "LINK") {
      copy.setAttribute("href", (node as HTMLLinkElement).href); // about:blank'ta göreli adres çözülmez
    }
    copy.setAttribute("data-oglide-style", "");
    to.head.appendChild(copy);
  }
  syncTheme(from, to);
}

/** Tema değişince yalnız kök öğe değişkenleri ve data-theme kopyalanır. */
export function syncTheme(from: Document, to: Document): void {
  const a = from.documentElement;
  const b = to.documentElement;
  b.lang = a.lang;
  const style = a.getAttribute("style");
  if (style === null) b.removeAttribute("style");
  else b.setAttribute("style", style);
  if (a.dataset.theme) b.dataset.theme = a.dataset.theme;
}

/** Ayrı pencere başlık çubuğu (h-10 + 1 px alt kenarlık) ve tuval kenarlığı (1 px × 2). */
export const VIEWER_HEADER = 41;
const CANVAS_BORDER = 2;

/**
 * Ayrı pencere boyutu: programın pencere boyutu (bilinmiyorsa 640×480) + başlık çubuğu. Ekrana sığmazsa en-boy
 * oranı korunarak küçültülür. width/height açılır pencerenin içerik alanıdır.
 */
export function popupFeatures(screenW: number, screenH: number, size: [number, number] = [640, 480]): string {
  const [pw, ph] = size;
  const k = Math.min(1, (screenW - 80) / (pw + CANVAS_BORDER), (screenH - 80 - VIEWER_HEADER) / (ph + CANVAS_BORDER));
  const w = Math.max(320, Math.round((pw + CANVAS_BORDER) * k));
  const h = Math.max(240, Math.round((ph + CANVAS_BORDER) * k) + VIEWER_HEADER);
  const left = Math.max(0, Math.round((screenW - w) / 2));
  const top = Math.max(0, Math.round((screenH - h) / 2));
  return `popup=yes,width=${w},height=${h},left=${left},top=${top}`;
}
