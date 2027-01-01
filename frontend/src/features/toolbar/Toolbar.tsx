import logo from "../../assets/logo.png";
import type { ProjectInfo } from "../../lib/types";
import type { IdeState } from "../../state/ide";
import { Icon } from "../../ui/Icon";
import { Menu, type MenuItem } from "../../ui/Menu";
import { ThemePicker } from "../theme/ThemePicker";
import type { ThemeId } from "../theme/theme";

export interface ToolbarProps {
  projects: ProjectInfo[];
  current: ProjectInfo | null;
  flags: { canBuild: boolean; canRun: boolean; canStop: boolean };
  phase: IdeState["phase"];
  config: "Debug" | "Release";
  onSelectProject: (name: string) => void;
  onNewProject: () => void;
  onDeleteProject?: () => void;
  /** Tarayıcı modu: ZIP indir/yükle, yeniden adlandır */
  projectActions?: MenuItem[];
  onConfig: (c: "Debug" | "Release") => void;
  onBuild: () => void;
  onRun: () => void;
  onStop: () => void;
  theme?: ThemeId;
  onTheme?: (id: ThemeId) => void;
  /** ? düğmesi: tanıtım turunu yeniden başlat */
  onHelp?: () => void;
}

const PROFILE_LABEL = { legacy: "Legacy · FreeGLUT", modern: "Modern · GLFW 3.3" } as const;
const PHASE_LABEL = { idle: "Hazır", building: "Derleniyor…", running: "Çalışıyor…" } as const;

const btn =
  "ui-btn inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-3 font-medium transition-colors duration-150 " +
  "disabled:cursor-not-allowed disabled:opacity-40";
const select = "ui-field h-8 rounded border border-border bg-bg px-2 text-fg hover:border-border-strong";

export function Toolbar(p: ToolbarProps) {
  return (
    <header className="ui-bar flex h-12 shrink-0 items-center gap-2 overflow-hidden border-b border-border bg-surface px-3">
      {/* Logo yazıyla aynı boyda (13 px yazının satır yüksekliği = 20 px); dar ekranda yalnız logo */}
      <div className="ui-brand flex shrink-0 items-center gap-2">
        <img src={logo} alt="OpenGL" className="h-5 w-auto rounded-sm" draggable={false} />
        <h1 className="hidden font-mono text-[13px] leading-5 font-semibold tracking-tight whitespace-nowrap 2xl:block">
          OpenGL Web IDE
        </h1>
      </div>

      <select
        data-tour="projects"
        aria-label="Proje"
        className={`${select} w-40 min-w-0 sm:min-w-24`}
        value={p.current?.name ?? ""}
        onChange={(e) => p.onSelectProject(e.target.value)}
      >
        <option value="" disabled>
          Proje seçin…
        </option>
        {p.projects.map((x) => (
          <option key={x.name} value={x.name}>
            {x.name}
          </option>
        ))}
      </select>
      <button type="button" className={`${btn} bg-surface-2 hover:bg-border`} data-tour="new-project" onClick={p.onNewProject}>
        <Icon name="plus" />
        Yeni proje
      </button>
      {p.projectActions && p.projectActions.length > 0 && (
        <Menu label="Proje işlemleri" items={p.projectActions} className={`${btn} bg-surface-2 px-2 hover:bg-border`}>
          <Icon name="more" />
        </Menu>
      )}
      {p.current && p.onDeleteProject && (
        <button
          type="button"
          aria-label="Projeyi sil"
          title="Projeyi sil"
          disabled={p.phase !== "idle"}
          onClick={p.onDeleteProject}
          className={`${btn} px-2 text-fg-muted hover:bg-surface-2 hover:text-danger`}
        >
          <Icon name="close" />
        </button>
      )}
      {p.current && (
        <span className="hidden rounded border border-border px-2 py-0.5 text-[12px] whitespace-nowrap text-fg-muted xl:inline">
          {PROFILE_LABEL[p.current.profile]}
        </span>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {p.onTheme && <ThemePicker value={p.theme ?? "standart"} onChange={p.onTheme} />}
        {p.onHelp && (
          <button
            type="button"
            aria-label="Yardım: tanıtım turu"
            title="Yardım: tanıtım turu"
            data-tour="help"
            onClick={p.onHelp}
            className="ui-btn inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded border border-border bg-bg font-semibold text-fg hover:border-border-strong"
          >
            ?
          </button>
        )}
        {/* Derlemede üretilir (vite-plugins.mjs → thirdPartyLicenses): MIT lisansı, marka bildirimi, üçüncü taraf lisanslar */}
        <a
          href={`${import.meta.env.BASE_URL}LICENSES.txt`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Lisanslar ve marka bildirimi"
          title="Lisanslar ve marka bildirimi"
          className="ui-btn inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded border border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg"
        >
          ©
        </a>
        <select
          aria-label="Yapılandırma"
          className={`${select} shrink-0`}
          value={p.config}
          onChange={(e) => p.onConfig(e.target.value as "Debug" | "Release")}
        >
          <option>Debug</option>
          <option>Release</option>
        </select>
        <button type="button" className={`${btn} bg-surface-2 hover:bg-border`} disabled={!p.flags.canBuild} onClick={p.onBuild}>
          <Icon name="build" />
          Derle
        </button>
        <button
          type="button"
          className={`${btn} ui-primary ui-go glow bg-accent text-on-accent hover:brightness-110`}
          data-tour="run"
          disabled={!p.flags.canRun}
          onClick={p.onRun}
        >
          <Icon name="play" />
          Çalıştır
        </button>
        <button
          type="button"
          className={`${btn} ui-stop bg-danger text-on-danger hover:brightness-110`}
          disabled={!p.flags.canStop}
          onClick={p.onStop}
        >
          <Icon name="stop" />
          Durdur
        </button>
        <span role="status" className="w-20 text-right whitespace-nowrap text-fg-muted">
          {PHASE_LABEL[p.phase]}
        </span>
      </div>
    </header>
  );
}
