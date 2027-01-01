import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type Reveal, EditorPane } from "./features/editor/EditorPane";
import { toMarkers } from "./features/editor/editorLogic";
import { FileTree } from "./features/files/FileTree";
import { Splitter, loadRatio, saveRatio } from "./features/layout/Splitter";
import { Tour } from "./features/tour/Tour";
import { TOUR_STEPS, markTourDone, shouldAutoStart } from "./features/tour/tourSteps";
import { ProblemsList } from "./features/problems/ProblemsList";
import { StreamView } from "./features/stream/StreamView";
import { NewProjectDialog } from "./features/projects/NewProjectDialog";
import { RenameProjectDialog } from "./features/projects/RenameProjectDialog";
import { NotifyProvider, useNotify } from "./features/notify/NotifyProvider";
import { ViewerWindow } from "./features/viewer/ViewerWindow";
import { placeHost, popupFeatures } from "./features/viewer/viewerDom";
import { type TerminalHandle, TerminalPane } from "./features/terminal/TerminalPane";
import { exitSummary, toTerminalText } from "./features/terminal/terminalText";
import { DownloadStatus, type ProgressStore } from "./features/toolbar/DownloadStatus";
import { Toolbar } from "./features/toolbar/Toolbar";
import { PALETTES } from "./features/theme/palettes";
import { type ThemeId, applyTheme, loadTheme, monacoTheme, saveTheme } from "./features/theme/theme";
import { type Api, ApiError, createApi } from "./lib/api";
import type { Diagnostic, ExampleInfo, Health, IdeEvent, Profile, ProjectInfo, StreamEvent } from "./lib/types";
import { ProjectSocket, type SocketStatus, wsUrl } from "./lib/ws";
import { dirtyTabs, ideReducer, initialState, toolbarState } from "./state/ide";
import { Icon } from "./ui/Icon";
import type { MenuItem } from "./ui/Menu";
import type { ProjectTools } from "./web/browserIde";
import { ACCEPT } from "./web/paths";
import { loadLastProject, saveLastProject } from "./web/lastProject";
import type { ProjectSession, SessionHandlers } from "./web/projectSession";

type Handlers = { onEvent: (e: IdeEvent) => void; onStatus: (s: SocketStatus) => void };

export interface Deps {
  api: Api;
  createSocket: (project: string, h: Handlers) => { close: () => void; send: (message: object) => boolean };
  /** Tarayıcı modu: ZIP, bilgisayardan dosya ekleme, yeniden adlandırma. */
  tools?: ProjectTools;
  /** Tarayıcı modu: aynı projeyi iki sekmenin birden düzenlemesini önler. */
  openSession?: (project: string, h: SessionHandlers) => ProjectSession;
  isOpenElsewhere?: (project: string) => Promise<boolean>;
}

function defaultDeps(token: string): Deps {
  return {
    api: createApi(token),
    createSocket: (project, h) => {
      const s = new ProjectSocket({ url: wsUrl(window.location, project), token, ...h });
      s.connect();
      return s;
    },
  };
}

const CONNECTION_LABEL: Record<SocketStatus, string> = {
  connecting: "Bağlanıyor…",
  connected: "Bağlı",
  reconnecting: "Yeniden bağlanıyor…",
  rejected: "Bağlantı reddedildi",
  closed: "Bağlantı yok",
};

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** fetch ağ hatası (sunucu kapalı / bağlantı yok) TypeError olarak gelir. */
const isNetworkError = (e: unknown) => e instanceof TypeError && !(e instanceof ApiError);

function download(data: Uint8Array, fileName: string) {
  const url = URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // indirme başlamadan iptal edilmesin
}

const list = (names: string[], max = 5) => names.slice(0, max).join(", ") + (names.length > max ? ` ve ${names.length - max} dosya daha` : "");

function TokenHelp() {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div role="alert" className="max-w-lg rounded border border-border bg-surface p-5">
        <h1 className="mb-2 text-[15px] font-semibold">Servise bağlanılamadı</h1>
        <p className="text-fg-muted">
          Bu sayfa, servisi başlattığınız konsolda yazan adresle açılmalıdır:
          <code className="mt-2 block font-mono text-fg">http://127.0.0.1:8765/#token=…</code>
          Sayfayı yenilediyseniz veya servis yeniden başladıysa o adresi tekrar açın.
        </p>
      </div>
    </div>
  );
}

interface AppProps {
  token: string | null;
  deps?: Deps;
  /** "web": kurulumsuz tarayıcı modu (ADR-019) — token gerekmez, program sayfadaki canvas'ta çalışır. */
  mode?: "local" | "web";
  /** Tarayıcı modunda programın canvas'ının yerleştirileceği alan (BrowserIde her çalıştırmada doldurur). */
  canvasHost?: HTMLElement;
  /** Tarayıcı modunda derleyici indirme ilerlemesi (durum çubuğunda gösterilir). */
  downloads?: ProgressStore;
  /** Tarayıcı modunda eksik tarayıcı özellikleri (ör. OffscreenCanvas, JSPI) için uyarı metni. */
  supportNote?: string | null;
  /** Tarayıcı depolamaya izin vermedi: projeler yalnız bu sekme açıkken durur. */
  temporaryStorage?: boolean;
}

/** Otomatik kayıt (tarayıcı modu): yazma durunca; durmadan yazılırsa en geç MAX_WAIT'te. */
const AUTOSAVE_MS = 1000;
const AUTOSAVE_MAX_WAIT_MS = 5000;
const AUTOSAVE_RETRY_MS = 10_000;

export function App(props: AppProps) {
  return (
    <NotifyProvider>
      <IdeApp {...props} />
    </NotifyProvider>
  );
}

function IdeApp({ token, deps: injected, mode = "local", canvasHost, downloads, supportNote, temporaryStorage }: AppProps) {
  const { notify, dismissKey, confirm } = useNotify();
  const web = mode === "web";
  const deps = useMemo(
    () => (web ? (injected ?? null) : token ? (injected ?? defaultDeps(token)) : null),
    [injected, token, web],
  );
  // Görüntü düğümü: tarayıcı modunda programın tuvalinin kabı (main.tsx), yerel modda video akışının kabı.
  // Bu tek düğüm ana sekmedeki Görüntü alanıyla ayrı pencere arasında taşınır (yeni render alanı açılmaz).
  const [localHost] = useState(() => {
    const el = document.createElement("div");
    el.className = "h-full w-full";
    return el;
  });
  const viewHost = web ? canvasHost : localHost;
  /** null: görüntü ana sekmede. win null: açılır pencere engellendi → uygulama içi genişletilmiş panel. */
  const [viewer, setViewer] = useState<{ win: Window | null } | null>(null);
  const panelSlot = useRef<HTMLDivElement | null>(null);
  const mountPanelSlot = useCallback(
    (el: HTMLDivElement | null) => {
      panelSlot.current = el;
      if (el && viewHost && !viewer) placeHost(viewHost, el, false);
    },
    [viewHost, viewer],
  );
  const [state, dispatch] = useReducer(ideReducer, initialState);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [examples, setExamples] = useState<ExampleInfo[]>([]);
  const [config, setConfig] = useState<"Debug" | "Release">("Debug");
  const [bottom, setBottom] = useState<"terminal" | "problems" | "video">("terminal");
  const [streamEvent, setStreamEvent] = useState<StreamEvent | null>(null);
  const socket = useRef<{ send: (message: object) => boolean } | null>(null);
  // Her yeni teklifte önceki cevap/hata temizlenir (yeni bağlantı eski cevabı uygulamasın).
  const sendSignal = useCallback((message: object) => {
    setStreamEvent(null);
    return socket.current?.send(message) ?? false;
  }, []);
  const [showNew, setShowNew] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(loadTheme);
  // Düzen etkisi: ayrı pencere (alt bileşen) değişkenleri useEffect'te kopyalar; ondan önce uygulanmış olmalı
  useLayoutEffect(() => {
    applyTheme(theme);
    saveTheme(theme);
  }, [theme]);
  const ruler = useMemo(() => ({ error: PALETTES[theme].ui.danger, warning: PALETTES[theme].ui.warning }), [theme]);
  const [split, setSplit] = useState(loadRatio);
  // Tanıtım turu (ilk girişte; ? ile yeniden)
  const [showTour, setShowTour] = useState(shouldAutoStart); // kod alanının yüzdesi (çıktı = 100 - split)
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => saveRatio(split), [split]);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  // 401: token yanlış ya da servis yeniden başladı (yeni token) — tek çözüm konsoldaki yeni adresi açmak.
  const [unauthorized, setUnauthorized] = useState(false);
  // Başka yeri olmayan hatalar merkezi bildirime (kalıcı, tekrar edince sayaç artar). Derleme hataları Sorunlar/
  // Terminal'de, bağlantı durumu durum çubuğunda gösterilir; onlar buraya gelmez.
  const reportError = useCallback(
    (e: unknown, title = "İşlem tamamlanamadı") => {
      if (e instanceof ApiError && e.status === 401) setUnauthorized(true);
      else if (isNetworkError(e)) notify({ kind: "error", title: "Sunucuya bağlanılamadı", detail: errorText(e) });
      else notify({ kind: "error", title, detail: errorText(e) });
    },
    [notify],
  );
  const term = useRef<TerminalHandle>(null);
  const webRef = useRef(web);
  webRef.current = web;
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastDiagnostics = useRef<Diagnostic[]>([]);
  // Çalıştır = kaydet → derle → başarılıysa çalıştır. Derleme bitince (job.exited) çalıştırma tetiklenir.
  const pendingRun = useRef(false);
  const [newFile, setNewFile] = useState<string | null>(null);
  /** Dolu: üstteki yol alanı yeni dosya değil, bu dosyanın yeni adı */
  const [renaming, setRenaming] = useState<string | null>(null);
  const [showRename, setShowRename] = useState(false);
  const zipInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [newFileError, setNewFileError] = useState<string | null>(null);

  // Başka sekme bu projeyi düzenliyorsa burada salt okunur (kilit sonucu gelene dek düzenlenebilir sayılır)
  const [readOnly, setReadOnly] = useState(false);
  const session = useRef<ProjectSession | null>(null);
  const deleting = useRef(new Set<string>()); // silinmekte olan dosyayı otomatik kayıt geri getirmesin
  const selection = useRef(0); // üst üste proje seçiminde yalnız sonuncusu açılır
  const api = deps?.api;
  const projectName = state.project?.name;
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    if (!api) return;
    api.listProjects().then(setProjects, (e) => reportError(e, "Projeler yüklenemedi"));
    api.health().then(setHealth, (e) => reportError(e, "Sunucu durumu alınamadı"));
    api.examples().then(setExamples, (e) => reportError(e, "Örnekler yüklenemedi"));
  }, [api]);

  const onEvent = useCallback((e: IdeEvent) => {
    dispatch({ type: "event", event: e });
    const t = term.current;
    if (e.type === "job.started") {
      if (e.kind === "build") setBottom("terminal");
      if (e.kind === "run" && webRef.current) setBottom("video"); // tarayıcı modunda çıktı sayfadaki canvas
      lastDiagnostics.current = [];
      t?.write(`\x1b[36m▶ ${e.kind === "build" ? "Derleme başladı" : "Program başlatıldı"}\x1b[0m\r\n`);
    } else if (e.type === "stream.answer" || e.type === "stream.error") {
      setStreamEvent(e);
    } else if (e.type === "job.output") {
      t?.write(toTerminalText(e.data, e.stream));
    } else if (e.type === "build.diagnostics") {
      lastDiagnostics.current = e.items;
    } else if (e.type === "job.exited") {
      const good = e.kind === "build" ? e.ok : e.reason === "exit" && e.code === 0;
      t?.write(`\x1b[${good ? 32 : 31}m■ ${exitSummary(e)}\x1b[0m\r\n`);
      if (e.kind === "build" && !e.ok && lastDiagnostics.current.length > 0) setBottom("problems");
      // Tarayıcı modu: program hatayla bittiyse (ör. shader hatası) görüntü yerine hata mesajını göster.
      if (e.kind === "run" && webRef.current && (e.reason === "error" || (e.reason === "exit" && e.code !== 0))) {
        setBottom("terminal");
      }
      if (e.kind === "build" && pendingRun.current) {
        pendingRun.current = false;
        const project = stateRef.current.project?.name;
        if (e.ok && project) apiRef.current?.run(project, {}).catch((err) => reportError(err, "Program çalıştırılamadı"));
      }
    }
  }, [reportError]);

  // Bağlantı: durum çubuğunda sürekli; koparsa ve geri gelirse tek (aynı anahtarlı) bildirim
  const lostConnection = useRef(false);
  const onStatus = useCallback(
    (status: SocketStatus) => {
      dispatch({ type: "connection", status });
      if (status === "reconnecting" || status === "closed") {
        if (!lostConnection.current) {
          lostConnection.current = true;
          notify({ kind: "warning", key: "baglanti", title: "Sunucu bağlantısı koptu", detail: "Yeniden bağlanılıyor…" });
        }
      } else if (status === "connected" && lostConnection.current) {
        lostConnection.current = false;
        notify({ kind: "success", key: "baglanti", title: "Bağlantı yeniden kuruldu" });
      }
    },
    [notify],
  );

  // İnternet bağlantısı (tarayıcı modunda derleyici önbellekteyse çalışmaya devam eder)
  useEffect(() => {
    const off = () =>
      notify({
        kind: "warning",
        key: "internet",
        title: "İnternet bağlantısı kesildi",
        detail: "Daha önce açılan projeler ve önbellekteki derleyici çalışmaya devam eder.",
      });
    const on = () => {
      dismissKey("internet");
      notify({ kind: "success", title: "İnternet bağlantısı geri geldi" });
    };
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, [notify, dismissKey]);

  useEffect(() => {
    if (!deps || !projectName) return;
    const sock = deps.createSocket(projectName, {
      onEvent,
      onStatus,
    });
    socket.current = sock;
    return () => {
      socket.current = null;
      sock.close();
    };
  }, [deps, projectName, onEvent, onStatus]);

  // Kaydedilmemiş değişiklik varken sekme/pencere kapatılırsa tarayıcı uyarır (bu tek durumda tarayıcının kendi
  // penceresi kaçınılmaz: sayfa kapanırken uygulama içi pencere gösterilemez).
  const hasDirty = dirtyTabs(state).length > 0;
  useEffect(() => {
    if (!hasDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (web) void saveDirtyRef.current(); // uyarı açıkken kayıt tamamlanabilir
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDirty, web]);

  // --- Otomatik kayıt (yalnız tarayıcı modu) ---
  const firstDirtyAt = useRef(0);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!web || readOnly || !hasDirty) {
      firstDirtyAt.current = 0;
      return;
    }
    const now = Date.now();
    firstDirtyAt.current ||= now;
    const delay = Math.max(0, Math.min(AUTOSAVE_MS, firstDirtyAt.current + AUTOSAVE_MAX_WAIT_MS - now));
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(async () => {
      firstDirtyAt.current = 0;
      if (!(await saveDirtyRef.current())) retryTimer = setTimeout(() => setRetry((n) => n + 1), AUTOSAVE_RETRY_MS);
    }, delay);
    return () => {
      clearTimeout(timer);
      clearTimeout(retryTimer);
    };
  }, [web, readOnly, hasDirty, state.tabs, retry]);

  // Sekme arka plana geçince beklemeden kaydet (tarayıcı arka plandaki sekmeyi kapatabilir)
  useEffect(() => {
    if (!web) return;
    const onHide = () => {
      if (document.visibilityState === "hidden") void saveDirtyRef.current();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [web]);

  // --- Aynı proje iki sekmede: yalnız biri düzenler ---
  useEffect(() => {
    setReadOnly(false);
    if (!deps?.openSession || !projectName) return;
    const s = deps.openSession(projectName, {
      onEditable: (editable) => {
        setReadOnly(!editable);
        if (editable) void reloadRef.current(true);
      },
      flush: async () => {
        await new Promise((r) => setTimeout(r)); // son tuş vuruşu duruma işlensin
        return saveDirtyRef.current(true);
      },
      onRemoteChange: () => reloadRef.current(false),
    });
    session.current = s;
    return () => {
      session.current = null;
      s.close();
    };
  }, [deps, projectName]);

  // Son açık proje ve dosya (yenilemede geri gelir)
  useEffect(() => {
    if (web && projectName) saveLastProject({ project: projectName, path: state.active ?? undefined });
  }, [web, projectName, state.active]);
  useEffect(() => {
    const last = web ? loadLastProject() : null;
    if (!api || !last) return;
    void (async () => {
      const exists = (await api.listProjects()).some((p) => p.name === last.project);
      // Başka sekmede açıksa kendiliğinden açma: yeni sekme büyük olasılıkla başka proje için
      if (!exists || (await deps?.isOpenElsewhere?.(last.project))) return;
      if (selection.current === 0) await selectProject(last.project, false, last.path);
    })().catch(() => {}); // liste hatası zaten bildirildi
  }, [api]);

  const openFile = useCallback(
    async (path: string, project = stateRef.current.project?.name) => {
      if (!api || !project) return;
      // Proje yeni açıldıysa stateRef henüz eski projenin sekmelerini taşıyabilir: yalnız aynı projede kısayol
      const same = stateRef.current.project?.name === project;
      if (same && stateRef.current.tabs.some((t) => t.path === path)) return dispatch({ type: "tabSelected", path });
      try {
        const f = await api.readFile(project, path);
        dispatch({ type: "fileOpened", path, content: f.content });
      } catch (e) {
        reportError(e, "Dosya açılamadı");
      }
    },
    [api, reportError],
  );

  /** Kaydedilmemiş değişiklikler kaybolacaksa sorar; devam edilecekse true. */
  async function confirmDiscard(action: string, paths = dirtyTabs(stateRef.current).map((t) => t.path)) {
    if (paths.length === 0 || readOnly) return true;
    if (web && (await saveDirtyRef.current())) return true; // tarayıcı modunda sormak yerine kaydedilir
    return confirm({
      key: "kaydedilmemis",
      title: "Kaydedilmemiş değişiklikler var",
      body: `${paths.join(", ")} kaydedilmedi. ${action} bu değişiklikler kaybolacak.`,
      confirmLabel: "Kaydetmeden devam et",
      danger: true,
    });
  }

  async function selectProject(name: string, ask = true, path?: string) {
    if (!api) return;
    const turn = ++selection.current;
    if (ask && name !== stateRef.current.project?.name && !(await confirmDiscard("Başka projeye geçince"))) return;
    const info = projects.find((p) => p.name === name) ?? (await api.listProjects()).find((p) => p.name === name);
    if (!info) return;
    try {
      const tree = await api.tree(name);
      if (turn !== selection.current) return;
      dispatch({ type: "projectOpened", project: info, tree });
      // Önce kaynak kod: src/ altında ikili dosya (ör. doku resmi doku.ppm) alfabede önde olabilir
      const files = tree.filter((t) => t.type === "file" && t.path.startsWith("src/"));
      const first = tree.find((t) => t.type === "file" && t.path === path) ?? files.find((t) => /\.(c|cpp)$/i.test(t.path)) ?? files[0];
      if (first) await openFile(first.path, name);
    } catch (e) {
      reportError(e, "Proje açılamadı");
    }
  }

  async function save(path: string) {
    const tab = stateRef.current.tabs.find((t) => t.path === path);
    if (!api || !projectName || !tab) return;
    await api.writeFile(projectName, path, tab.content);
    // Kayıt sürerken başka projeye geçildiyse aynı adlı dosyanın durumu bozulmasın
    if (stateRef.current.project?.name === projectName) dispatch({ type: "fileSaved", path, content: tab.content });
    session.current?.changed();
  }

  /** Kaydedilmemiş her şeyi sessizce kaydeder; başarısızsa bildirir ve false döner.
   *  handover: düzenleme hakkı bırakılırken son kayıt (salt okunura geçilmiş olsa da yazar). */
  async function saveDirty(handover = false) {
    if (readOnly && !handover) return true;
    try {
      for (const tab of dirtyTabs(stateRef.current)) if (!deleting.current.has(tab.path)) await save(tab.path);
      dismissKey("otomatik-kayit");
      return true;
    } catch (e) {
      notify({ kind: "error", key: "otomatik-kayit", title: "Değişiklikler kaydedilemedi", detail: `${errorText(e)} Kodunu kopyalayıp başka yerde sakla.` });
      return false;
    }
  }
  const saveDirtyRef = useRef(saveDirty);
  saveDirtyRef.current = saveDirty;

  /** Başka sekmede kaydedilen içeriği alır. keepDirty: burada henüz kaydedilmemiş dosyaya dokunma. */
  async function reloadFromStore(keepDirty: boolean) {
    const project = stateRef.current.project?.name;
    if (!api || !project) return;
    try {
      const tree = await api.tree(project);
      const contents: Record<string, string | null> = {};
      for (const t of stateRef.current.tabs) {
        contents[t.path] = tree.some((e) => e.path === t.path) ? (await api.readFile(project, t.path)).content : null;
      }
      if (stateRef.current.project?.name !== project) return;
      dispatch({ type: "treeLoaded", tree });
      dispatch({ type: "tabsReloaded", contents, keepDirty });
    } catch (e) {
      reportError(e, "Proje yenilenemedi");
    }
  }
  const reloadRef = useRef(reloadFromStore);
  reloadRef.current = reloadFromStore;

  async function guarded(action: () => Promise<unknown>, title?: string) {
    try {
      await action();
    } catch (e) {
      reportError(e, title);
    }
  }

  const build = () =>
    guarded(async () => {
      for (const tab of dirtyTabs(stateRef.current)) await save(tab.path);
      await api!.build(projectName!, { config });
    }, "Derleme başlatılamadı");
  const run = () =>
    guarded(async () => {
      for (const tab of dirtyTabs(stateRef.current)) await save(tab.path);
      pendingRun.current = true;
      try {
        await api!.build(projectName!, { config });
      } catch (e) {
        pendingRun.current = false;
        throw e;
      }
    }, "Program çalıştırılamadı");
  const stop = () => guarded(() => api!.stop(stateRef.current.job!.id), "Program durdurulamadı");

  async function createProject(name: string, profile: Profile, example?: string) {
    // Ad çakışması vb. hatalar diyaloğun içinde gösterilir (NewProjectDialog)
    if (!(await confirmDiscard("Yeni proje açılınca"))) {
      throw new Error("Vazgeçildi: önce açık dosyaları kaydedin ya da değişiklikleri bırakmayı onaylayın.");
    }
    await api!.createProject(name, profile, example);
    setProjects(await api!.listProjects());
    setShowNew(false);
    await selectProject(name, false);
    notify({ kind: "success", title: "Proje oluşturuldu", detail: name });
  }

  async function reloadTree() {
    dispatch({ type: "treeLoaded", tree: await api!.tree(projectName!) });
  }

  // Hata, yazılan alanın hemen altında gösterilir (açılır pencere değil)
  async function createFile(path: string) {
    if (stateRef.current.tree.some((e) => e.path === path)) {
      setNewFileError(`Dosya zaten mevcut: ${path}. Başka bir ad seçin.`);
      return;
    }
    try {
      await api!.writeFile(projectName!, path, "");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return setUnauthorized(true);
      setNewFileError(isNetworkError(e) ? "Sunucuya bağlanılamadı." : errorText(e));
      return;
    }
    setNewFile(null);
    setNewFileError(null);
    notify({ kind: "success", title: "Dosya oluşturuldu", detail: path });
    session.current?.changed();
    await guarded(async () => {
      await reloadTree();
      await openFile(path);
    });
  }

  async function renameFile(from: string, to: string) {
    const close = () => {
      setNewFile(null);
      setNewFileError(null);
      setRenaming(null);
    };
    if (from === to) return close();
    if (!(await saveDirty())) return;
    deleting.current.add(from); // otomatik kayıt eski adı geri getirmesin
    try {
      await deps!.tools!.renameFile(projectName!, from, to);
      dispatch({ type: "fileRenamed", from, to, tree: await api!.tree(projectName!) });
      session.current?.changed();
      close();
      notify({ kind: "success", title: "Dosyanın adı değişti", detail: `${from} → ${to}` });
    } catch (e) {
      setNewFileError(errorText(e));
    } finally {
      deleting.current.delete(from);
    }
  }

  async function addFiles(picked: File[]) {
    for (const file of picked) {
      await guarded(async () => {
        if (file.size > 20_000_000) throw new Error(`${file.name} çok büyük (en çok 20 MB).`);
        const data = new Uint8Array(await file.arrayBuffer());
        if (!(await saveDirty())) return; // bekleyen kayıt sonradan eklenen dosyayı ezmesin
        let r = await deps!.tools!.addFile(projectName!, file.name, data);
        if (r.exists) {
          const ok = await confirm({
            key: `dosya-ustune:${r.path}`,
            title: "Dosyanın üzerine yazılsın mı?",
            body: `"${r.path}" projede var. Eski içeriği kaybolacak.`,
            confirmLabel: "Üzerine yaz",
            danger: true,
          });
          if (!ok) return;
          r = await deps!.tools!.addFile(projectName!, file.name, data, true);
        }
        session.current?.changed();
        await reloadFromStore(true);
        const text = /\.(ppm|bmp)$/i.test(r.path) ? `Kodda şöyle aç: fopen("${r.path}", "rb")` : r.path;
        notify({ kind: "success", title: `Dosya eklendi: ${r.path.split("/").at(-1)}`, detail: text });
      }, "Dosya eklenemedi");
    }
  }

  async function exportProject() {
    await guarded(async () => {
      if (!(await saveDirty())) return;
      download(await deps!.tools!.exportZip(projectName!), `${projectName}.zip`);
      notify({ kind: "success", title: "ZIP indiriliyor", detail: `${projectName}.zip` });
    }, "Proje indirilemedi");
  }

  async function importProject(file: File) {
    await guarded(async () => {
      if (!(await confirmDiscard("ZIP açılınca"))) return;
      if (file.size > 20_000_000) throw new Error("ZIP çok büyük (en çok 20 MB).");
      const r = await deps!.tools!.importZip(new Uint8Array(await file.arrayBuffer()), file.name);
      setProjects(await api!.listProjects());
      await selectProject(r.name, false);
      notify({ kind: "success", title: "Proje yüklendi", detail: r.name });
      if (r.renamed.length > 0) {
        notify({ kind: "warning", key: "zip-ad", title: "Bazı dosyaların adı değişti", detail: list(r.renamed.map((x) => `${x.from} → ${x.to}`)) });
      }
      if (r.skipped.length > 0) {
        notify({ kind: "warning", key: "zip-atlanan", title: `${r.skipped.length} dosya alınmadı`, detail: `Desteklenmeyen tür ya da ad: ${list(r.skipped)}` });
      }
    }, "ZIP yüklenemedi");
  }

  async function renameProject(to: string) {
    if (!(await saveDirty())) throw new Error("Önce değişiklikler kaydedilmeli.");
    const path = stateRef.current.active ?? undefined;
    await deps!.tools!.renameProject(projectName!, to);
    session.current?.changed();
    setProjects(await api!.listProjects());
    setShowRename(false);
    await selectProject(to, false, path);
    notify({ kind: "success", title: "Projenin adı değişti", detail: to });
  }

  async function deleteFile(path: string) {
    const ok = await confirm({
      key: `dosya-sil:${path}`,
      title: "Dosyayı silmek istiyor musun?",
      body: `"${path}" kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: "Dosyayı sil",
      danger: true,
    });
    if (!ok) return;
    deleting.current.add(path);
    await guarded(async () => {
      await api!.deleteFile(projectName!, path);
      dispatch({ type: "tabClosed", path });
      session.current?.changed();
      await reloadTree();
      notify({ kind: "success", title: "Dosya silindi", detail: path });
    }, "Dosya silinemedi");
    deleting.current.delete(path);
  }

  async function deleteProject() {
    const name = projectName!;
    const ok = await confirm({
      key: `proje-sil:${name}`,
      title: "Projeyi silmek istiyor musun?",
      body: `"${name}" projesi ve içindeki tüm dosyalar silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: "Projeyi sil",
      danger: true,
    });
    if (!ok) return;
    await guarded(async () => {
      await api!.deleteProject(name);
      if (web) saveLastProject(null);
      session.current?.changed();
      dispatch({ type: "projectClosed" });
      setProjects(await api!.listProjects());
      notify({ kind: "success", title: "Proje silindi", detail: name });
    }, "Proje silinemedi");
  }

  async function closeTab(path: string) {
    if (!(await confirmDiscard("Sekme kapanınca", dirtyTabs(stateRef.current).some((t) => t.path === path) ? [path] : []))) return;
    dispatch({ type: "tabClosed", path });
  }

  async function saveWithFeedback(path: string) {
    try {
      await save(path);
      notify({ kind: "success", key: "kaydet", title: "Kaydedildi", detail: path });
    } catch (e) {
      reportError(e, "Dosya kaydedilemedi");
    }
  }

  function openViewer() {
    if (!viewHost) return;
    if (viewer) {
      viewer.win?.focus();
      return;
    }
    // Pencere programın kendi pencere boyutunda açılır (glutInitWindowSize / glfwCreateWindow)
    const [w, h] = (viewHost.querySelector("canvas")?.dataset.programSize ?? "").split("x").map(Number);
    const size: [number, number] | undefined = w > 0 && h > 0 ? [w, h] : undefined;
    const win = window.open("", "oglide-goruntu", popupFeatures(window.screen.availWidth, window.screen.availHeight, size));
    if (!win) {
      notify({
        kind: "info",
        title: "Açılır pencere engellendi",
        detail: "Görüntü uygulama içinde genişletildi. Ayrı pencere için tarayıcıda bu siteye açılır pencere izni verin.",
      });
    }
    setViewer({ win });
  }

  const dockViewer = useCallback((focusMain: boolean) => {
    setViewer(null);
    setBottom("video");
    if (focusMain) window.focus();
  }, []);

  function gotoProblem(file: string, line: number, col: number) {
    openFile(file).then(() => setReveal({ path: file, line, col, seq: Date.now() }));
  }

  if (!deps || unauthorized || state.connection === "rejected") return <TokenHelp />;

  const activeTab = state.tabs.find((t) => t.path === state.active) ?? null;
  const dirty = dirtyTabs(state).map((t) => t.path);
  const flags = toolbarState(state);
  const projectActions: MenuItem[] | undefined = deps.tools && [
    ...(state.project ? [{ label: "ZIP olarak indir", icon: "download" as const, onSelect: () => void exportProject() }] : []),
    { label: "ZIP'ten proje yükle", icon: "upload", onSelect: () => zipInput.current?.click() },
    ...(state.project && !readOnly && state.phase === "idle"
      ? [{ label: "Projeyi yeniden adlandır", icon: "rename" as const, onSelect: () => setShowRename(true) }]
      : []),
  ];
  const missing = health && !health.toolchain.ok ? health.toolchain.missing : [];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <Toolbar
        projects={projects}
        current={state.project}
        flags={flags}
        phase={state.phase}
        config={config}
        onSelectProject={selectProject}
        onNewProject={() => setShowNew(true)}
        onDeleteProject={readOnly ? undefined : () => void deleteProject()}
        projectActions={projectActions}
        onConfig={setConfig}
        onBuild={build}
        onRun={run}
        onStop={stop}
        theme={theme}
        onTheme={setTheme}
        onHelp={() => setShowTour(true)}
      />

      {web && supportNote && (
        <div role="alert" className="border-b border-border bg-warning/15 px-3 py-1.5 text-warning">
          {supportNote}
        </div>
      )}
      {temporaryStorage && (
        <div role="alert" className="border-b border-border bg-warning/15 px-3 py-1.5 text-warning">
          Tarayıcı depolamaya izin vermiyor: projelerin bu sekme kapanınca silinir. Gizli pencere kullanıyorsan normal pencerede aç.
        </div>
      )}
      {readOnly && (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-warning/15 px-3 py-1.5 text-warning">
          <span>Bu proje başka bir sekmede düzenleniyor. Burada okuyabilir ve çalıştırabilirsin.</span>
          <button
            type="button"
            onClick={() => void session.current?.takeOver()}
            className="ui-btn h-7 cursor-pointer rounded border border-border bg-surface px-3 text-fg hover:bg-surface-2"
          >
            Burada düzenle
          </button>
        </div>
      )}
      {missing.length > 0 && (
        <div role="alert" className="border-b border-border bg-warning/15 px-3 py-1.5 text-warning">
          Derleme araçları eksik: {missing.join(", ")}. MSYS2 UCRT64 paketlerini kurun (docs/REQUIREMENTS.md TR-01).
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-surface" aria-label="Dosyalar">
          <div className="ui-titlebar flex h-9 shrink-0 items-center justify-between border-b border-border px-3 text-fg-muted">
            <span className="text-[12px] font-semibold tracking-wide uppercase">Dosyalar</span>
            {state.project && !readOnly && (
              <span className="flex gap-1">
                {deps.tools && (
                  <button
                    type="button"
                    aria-label="Bilgisayardan dosya ekle"
                    title="Bilgisayardan dosya ekle (kod, shader, .ppm / .bmp resim)"
                    onClick={() => fileInput.current?.click()}
                    className="ui-btn cursor-pointer rounded p-1 hover:bg-surface-2 hover:text-fg"
                  >
                    <Icon name="upload" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Yeni dosya"
                  title="Yeni dosya"
                  onClick={() => {
                    setRenaming(null);
                    setNewFileError(null);
                    setNewFile("src/");
                  }}
                  className="ui-btn cursor-pointer rounded p-1 hover:bg-surface-2 hover:text-fg"
                >
                  <Icon name="plus" />
                </button>
              </span>
            )}
          </div>
          {newFile !== null && (
            <form
              className="border-b border-border p-2"
              onSubmit={(e) => {
                e.preventDefault();
                void (renaming ? renameFile(renaming, newFile.trim()) : createFile(newFile.trim()));
              }}
            >
              <input
                autoFocus
                aria-label={renaming ? "Dosyanın yeni yolu" : "Dosya yolu"}
                key={renaming ?? "yeni"}
                aria-describedby="nf-help"
                value={newFile}
                onChange={(e) => {
                  setNewFile(e.target.value);
                  setNewFileError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setNewFile(null);
                    setNewFileError(null);
                    setRenaming(null);
                  }
                }}
                aria-invalid={newFileError ? true : undefined}
                className="ui-field h-7 w-full rounded border border-border bg-bg px-2 font-mono text-[12px]"
              />
              {newFileError && (
                <p role="alert" className="mt-1 text-[12px] text-danger">
                  {newFileError}
                </p>
              )}
              <p id="nf-help" className="mt-1 text-[11px] text-fg-muted">
                src/… veya shaders/… · Enter {renaming ? "adı değiştirir" : "oluşturur"}, Esc vazgeçer
              </p>
            </form>
          )}
          <div className="ui-well min-h-0 flex-1 overflow-auto">
            <FileTree
              entries={state.tree}
              active={state.active}
              dirty={dirty}
              onOpen={(p) => openFile(p)}
              onDelete={readOnly ? undefined : (p) => void deleteFile(p)}
              onRename={
                readOnly || !deps.tools
                  ? undefined
                  : (p) => {
                      setNewFileError(null);
                      setRenaming(p);
                      setNewFile(p);
                    }
              }
            />
          </div>
        </aside>

        <main ref={mainRef} className="flex min-w-0 flex-1 flex-col">
          {/* Kod ve çıktı oranı sürüklenebilir bölücüyle ayarlanır (varsayılan yarı yarıya) */}
          <div className="flex min-h-0 basis-0 flex-col" style={{ flexGrow: split }} data-testid="code-area">
          <div className="ui-tabs flex h-9 shrink-0 overflow-x-auto border-b border-border bg-surface" aria-label="Açık dosyalar">
            {state.tabs.map((t) => {
              const name = t.path.split("/").at(-1);
              const isActive = t.path === state.active;
              return (
                <div
                  key={t.path}
                  data-active={isActive || undefined}
                  className={`ui-tab flex items-center border-r border-border ${isActive ? "bg-bg text-fg" : "text-fg-muted"}`}
                >
                  <button
                    type="button"
                    title={t.path}
                    onClick={() => dispatch({ type: "tabSelected", path: t.path })}
                    className="h-full cursor-pointer pl-3 pr-1"
                  >
                    {name}
                    {dirty.includes(t.path) && <span className="ml-1 text-warning">●<span className="sr-only">kaydedilmedi</span></span>}
                  </button>
                  <button
                    type="button"
                    aria-label={`Kapat ${name}`}
                    onClick={() => void closeTab(t.path)}
                    className="mr-1 cursor-pointer rounded p-1 hover:bg-surface-2"
                  >
                    <Icon name="close" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="ui-sunken min-h-0 flex-1">
            {activeTab ? (
              <EditorPane
                path={activeTab.path}
                value={activeTab.content}
                load={activeTab.load}
                markers={toMarkers(state.diagnostics, activeTab.path, { web })}
                web={web}
                theme={monacoTheme(theme)}
                ruler={ruler}
                projectFiles={state.tree.filter((e) => e.type === "file").map((e) => e.path)}
                reveal={reveal}
                readOnly={readOnly}
                onChange={(content) => dispatch({ type: "contentChanged", path: activeTab.path, content })}
                onSave={() => !readOnly && void saveWithFeedback(activeTab.path)}
              />
            ) : (
              <p className="p-4 text-fg-muted">{state.project ? "Soldan bir dosya açın." : "Bir proje seçin veya yeni proje oluşturun."}</p>
            )}
          </div>
          </div>

          <Splitter
            ratio={split}
            onChange={setSplit}
            getBounds={() => {
              const r = mainRef.current?.getBoundingClientRect();
              return r && { top: r.top, height: r.height };
            }}
          />

          <section
            className="flex min-h-0 basis-0 flex-col"
            style={{ flexGrow: 100 - split }}
            data-testid="output-area"
          >
            <div className="ui-tabs flex h-8 shrink-0 items-stretch bg-surface px-2">
            <div role="tablist" aria-label="Alt panel" data-tour="output" className="flex gap-1">
              {(
                [
                  ["terminal", "Terminal"],
                  ["problems", `Sorunlar (${state.diagnostics.filter((d) => d.severity !== "note").length})`],
                  ["video", "Görüntü"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={bottom === id}
                  onClick={() => setBottom(id)}
                  data-active={bottom === id || undefined}
                  className={`ui-tab cursor-pointer px-2 ${bottom === id ? "border-b-2 border-info text-fg" : "text-fg-muted"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {viewHost && (
              <button
                type="button"
                onClick={() => (viewer ? dockViewer(true) : openViewer())}
                aria-label={viewer ? "Görüntüyü sekmeye geri al" : "Ayrı pencerede aç"}
                title={viewer ? "Görüntüyü sekmeye geri al" : "Ayrı pencerede aç"}
                aria-pressed={!!viewer}
                data-tour="viewer"
                className="ui-btn my-1 ml-auto flex cursor-pointer items-center gap-1.5 rounded px-2 text-fg-muted hover:bg-surface-2 hover:text-fg aria-pressed:bg-surface-2 aria-pressed:text-fg"
              >
                <Icon name={viewer ? "dockBack" : "popout"} />
                <span className="hidden text-[12px] md:inline">{viewer ? "Sekmeye al" : "Ayrı pencere"}</span>
              </button>
            )}
            </div>
            <div className="ui-sunken ui-console min-h-0 flex-1" hidden={bottom !== "terminal"}>
              <TerminalPane ref={term} theme={theme} />
            </div>
            <div className="ui-well min-h-0 flex-1 overflow-auto" hidden={bottom !== "problems"}>
              <ProblemsList items={state.diagnostics} onGoto={gotoProblem} web={web} />
            </div>
            {/* Görüntü alanı hep bağlı kalır (gizlenir): çalışan programın tuvali sekme değişince kaybolmaz */}
            <div className="ui-sunken flex min-h-0 flex-1 flex-col" hidden={bottom !== "video"}>
              {viewer && (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-stage p-4 text-center text-fg-muted">
                  <p>Görüntü {viewer.win ? "ayrı pencerede" : "genişletilmiş panelde"} gösteriliyor; program çalışmaya devam ediyor.</p>
                  <div className="flex gap-2">
                    {viewer.win && (
                      <button type="button" onClick={() => viewer.win?.focus()} className="ui-btn h-8 cursor-pointer rounded border border-border px-3 text-fg hover:bg-surface-2">
                        Pencereyi öne getir
                      </button>
                    )}
                    <button type="button" onClick={() => dockViewer(true)} className="ui-btn h-8 cursor-pointer rounded border border-border px-3 text-fg hover:bg-surface-2">
                      Sekmeye geri al
                    </button>
                  </div>
                </div>
              )}
              <div
                ref={mountPanelSlot}
                data-testid="view-slot"
                className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-stage"
                hidden={!!viewer}
              />
            </div>
          </section>
        </main>
      </div>

      <footer className="ui-statusbar flex h-6 shrink-0 items-center gap-4 border-t border-border bg-surface px-3 text-[12px] text-fg-muted">
        <span
          className={
            !state.project || state.connection === "connected"
              ? undefined
              : state.connection === "connecting" || state.connection === "reconnecting"
                ? "text-warning"
                : "text-danger"
          }
        >
          {state.project ? CONNECTION_LABEL[state.connection] : "Proje seçilmedi"}
        </span>
        {web && <span className="text-info">Tarayıcı modu — kod bu bilgisayarda, tarayıcıda çalışır</span>}
        {web && state.project && !readOnly && !temporaryStorage && <span>{hasDirty ? "Kaydediliyor…" : "Kaydedildi"}</span>}
        {downloads && <DownloadStatus store={downloads} />}
        {health?.toolchain.ok && <span>{health.toolchain.versions.gcc ?? health.toolchain.versions.clang ?? "gcc"}</span>}
        {state.lastExit && <span className="ml-auto">{exitSummary(state.lastExit)}</span>}
      </footer>

      {showTour && (
        <Tour
          steps={TOUR_STEPS(web)}
          onClose={() => {
            markTourDone();
            setShowTour(false);
          }}
        />
      )}
      {deps.tools && (
        <>
          <input
            ref={zipInput}
            type="file"
            accept=".zip"
            hidden
            data-testid="zip-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // aynı dosya yeniden seçilebilsin
              if (file) void importProject(file);
            }}
          />
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT}
            multiple
            hidden
            data-testid="file-input"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              void addFiles(files);
            }}
          />
        </>
      )}
      {showRename && state.project && (
        <RenameProjectDialog current={state.project.name} onRename={renameProject} onClose={() => setShowRename(false)} />
      )}
      {showNew && <NewProjectDialog examples={examples} onCreate={createProject} onClose={() => setShowNew(false)} />}
      {!web &&
        (bottom === "video" || viewer) &&
        createPortal(
          health?.stream && !health.stream.available ? (
            <p className="p-3 text-warning">{health.stream.reason}</p>
          ) : state.job?.kind === "run" ? (
            <StreamView key={state.job.id} send={sendSignal} event={streamEvent} />
          ) : (
            <p className="p-3 text-fg-muted">
              Program çalışırken görüntüsü burada gösterilir; tıklama ve tuşlar programa iletilir. Çalıştır'a basın.
            </p>
          ),
          localHost,
        )}
      {viewer && viewHost && (
        <ViewerWindow
          win={viewer.win}
          host={viewHost}
          home={() => panelSlot.current}
          title={`Görüntü — ${state.project?.name ?? "proje yok"} · OpenGL Web IDE`}
          theme={theme}
          onDock={dockViewer}
        />
      )}
    </div>
  );
}
