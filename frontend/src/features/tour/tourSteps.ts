// Tanıtım turu: 6 kısa adım. Hedefler data-tour="…" öznitelikli öğelerdir (bulunamazsa balon ortada gösterilir).

export interface TourStep {
  title: string;
  text: string;
  /** İlki balonun konumlanacağı ana hedef; diğerleri yalnız çerçevelenir */
  targets: string[];
}

/** web: tarayıcı modu (kod ziyaretçinin tarayıcısında derlenir); değilse yerel mod (bilgisayardaki derleyici). */
export function TOUR_STEPS(web: boolean): TourStep[] {
  return [
    {
      title: "Yeni proje",
      text: "Yeni proje ile boş bir OpenGL projesi aç: profil olarak Legacy (glBegin/GLUT) ya da Modern (shader/GLFW) seç.",
      targets: ["new-project"],
    },
    {
      title: "Projeler ve örnekler",
      text: "Projelerin bu listede. Yeni proje penceresindeki Örnek listesinde Ders 1–8 dahil hazır, Türkçe açıklamalı programlar var.",
      targets: ["projects"],
    },
    {
      title: "Çalıştır",
      text: web
        ? "Çalıştır kodu kaydeder, bu tarayıcında derler ve kendi bilgisayarının ekran kartında çalıştırır; hiçbir şey kurman gerekmez."
        : "Çalıştır kodu kaydeder, bilgisayarındaki derleyiciyle (MinGW) derler ve gerçek OpenGL ile çalıştırır.",
      targets: ["run"],
    },
    {
      title: "Çıktı ve hatalar",
      text: "Çizim Görüntü sekmesinde çıkar. Derleme hataları Sorunlar'da \"Satır N\" etiketiyle ve Türkçe açıklamayla listelenir; editörde o satır vurgulanır.",
      targets: ["output"],
    },
    {
      title: "Ayrı pencere",
      text: "Bu düğme görüntüyü programın kendi pencere boyutunda ayrı bir pencerede açar; orada büyütüp tam ekran yapabilirsin. Pencereyi kapatınca program durmaz, görüntü Görüntü sekmesine döner.",
      targets: ["viewer"],
    },
    {
      title: "Arayüz",
      text: "Temayı buradan değiştir; kod ile görüntü arasındaki çizgiyi sürükleyerek alanları boyutlandır. Bu turu ? düğmesiyle yeniden açabilirsin.",
      targets: ["theme", "splitter", "help"],
    },
  ];
}

const KEY = "oglide.tour";
type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

function defaultStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** İlk girişte mi? (tur hiç bitirilmedi/geçilmedi) */
export function shouldAutoStart(storage: Storage | undefined = defaultStorage()): boolean {
  try {
    return storage?.getItem(KEY) !== "done";
  } catch {
    return true;
  }
}

export function markTourDone(storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(KEY, "done");
  } catch {
    /* saklanamazsa bir sonraki girişte yine gösterilir */
  }
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const GAP = 12;
const EDGE = 8;
const MOBILE = 640;

/** Balonun konumu: hedefin altı (sığmazsa üstü), ekran içine sıkıştırılmış; dar ekranda alta yaslı. */
export function placeBubble(
  target: Rect | null,
  bubble: { width: number; height: number },
  viewport: { width: number; height: number },
): { left: number; top: number; mode: "below" | "above" | "center" | "sheet" } {
  if (viewport.width < MOBILE) return { left: EDGE, top: viewport.height - bubble.height - EDGE, mode: "sheet" };
  if (!target) {
    return {
      left: Math.round((viewport.width - bubble.width) / 2),
      top: Math.round((viewport.height - bubble.height) / 2),
      mode: "center",
    };
  }
  const left = Math.min(Math.max(EDGE, target.left), viewport.width - bubble.width - EDGE);
  const below = target.top + target.height + GAP;
  if (below + bubble.height <= viewport.height - EDGE) return { left, top: below, mode: "below" };
  return { left, top: Math.max(EDGE, target.top - bubble.height - GAP), mode: "above" };
}
