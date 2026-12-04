// Öğrenme yolu paneli (sol kenar çubuğunda "Öğren" sekmesi): 8 ders kartı, ilerleme, ders ayrıntısı.
// Ders = örnek proje; "Başlat"/"Kodu editöre yükle" o dersin projesini açar (yoksa örnekten oluşturur).
import type { Progress } from "./progress";
import { summary } from "./progress";
import { LESSONS, type Lesson } from "./lessons";

export interface LearnPanelProps {
  progress: Progress;
  /** Ayrıntısı açık ders (örnek kimliği) ya da liste */
  selected: string | null;
  /** Editörde açık proje adı */
  activeProject: string | null;
  canRun: boolean;
  onSelect: (example: string | null) => void;
  onStart: (lesson: Lesson) => void;
  onRun: (lesson: Lesson) => void;
  onReset: (lesson: Lesson) => void;
  onToggle: (example: string) => void;
}

const DIFF = { Kolay: "text-accent", Orta: "text-warning", Zor: "text-danger" } as const;
const pct = (n: number) => `%${n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;
const small = "h-7 cursor-pointer rounded border border-border bg-bg px-2 text-[12px] text-fg hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-40";

function ProgressHeader({ progress }: { progress: Progress }) {
  const s = summary(progress);
  return (
    <div className="border-b border-border px-3 py-2">
      <div className="flex items-baseline justify-between gap-2 text-[12px]">
        <span>{s.text}</span>
        <span className="font-mono text-fg-muted">{pct(s.percent)}</span>
      </div>
      <div
        role="progressbar"
        aria-label="Öğrenme ilerlemesi"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={s.percent}
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2"
      >
        <span className="block h-full bg-accent transition-[width]" style={{ width: `${s.percent}%` }} />
      </div>
    </div>
  );
}

export function LearnPanel(p: LearnPanelProps) {
  const lesson = LESSONS.find((l) => l.example === p.selected);
  if (lesson) return <LessonDetail {...p} lesson={lesson} />;
  const last = LESSONS.find((l) => l.example === p.progress.last);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ProgressHeader progress={p.progress} />
      {last && (
        <button
          type="button"
          onClick={() => p.onStart(last)}
          className="mx-3 mt-2 cursor-pointer rounded border border-accent px-2 py-1 text-left text-[12px] text-fg hover:bg-surface-2"
          aria-label={`Kaldığın yerden devam et: ${last.title}`}
        >
          ▶ Kaldığın yerden devam et: <strong>{last.order}. {last.title}</strong>
        </button>
      )}
      <ul className="min-h-0 flex-1 space-y-1.5 overflow-auto p-2" aria-label="Dersler">
        {LESSONS.map((l) => {
          const done = p.progress.completed.includes(l.example);
          return (
            <li key={l.example} className="rounded-md border border-border bg-bg p-2">
              <div className="flex items-start gap-2">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${done ? "bg-accent text-on-accent" : "bg-surface-2 text-fg"}`}
                >
                  {l.order}
                </span>
                <button
                  type="button"
                  aria-label={`Ayrıntı: ${l.title}`}
                  onClick={() => p.onSelect(l.example)}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <span className="block font-semibold leading-tight">{l.title}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-fg-muted">{l.summary}</span>
                </button>
                {done && (
                  <span aria-label="Tamamlandı" title="Tamamlandı" className="shrink-0 text-accent">
                    ✓
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="rounded bg-surface-2 px-1.5 py-0.5 text-fg-muted">{l.topic}</span>
                <span className={`font-semibold ${DIFF[l.difficulty]}`}>{l.difficulty}</span>
                <button type="button" aria-label={`Başlat: ${l.title}`} onClick={() => p.onStart(l)} className={`${small} ml-auto`}>
                  Başlat
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function LessonDetail(p: LearnPanelProps & { lesson: Lesson }) {
  const { lesson: l } = p;
  const i = LESSONS.indexOf(l);
  const done = p.progress.completed.includes(l.example);
  const loaded = p.activeProject === l.example;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ProgressHeader progress={p.progress} />
      <div className="flex items-center gap-1 border-b border-border px-2 py-1.5">
        <button type="button" aria-label="Ders listesi" onClick={() => p.onSelect(null)} className={small}>
          ☰ Liste
        </button>
        <button type="button" aria-label="Önceki ders" disabled={i === 0} onClick={() => p.onSelect(LESSONS[i - 1].example)} className={`${small} ml-auto`}>
          ‹
        </button>
        <span className="px-1 font-mono text-[11px] text-fg-muted">
          {l.order}/{LESSONS.length}
        </span>
        <button type="button" aria-label="Sonraki ders" disabled={i === LESSONS.length - 1} onClick={() => p.onSelect(LESSONS[i + 1].example)} className={small}>
          ›
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3 text-[12px] leading-relaxed">
        <h2 className="text-[14px] font-semibold">
          {l.order}. {l.title}
        </h2>
        <p className="mt-0.5 text-fg-muted">
          {l.topic} · <span className={DIFF[l.difficulty]}>{l.difficulty}</span>
        </p>
        {!loaded && <p className="mt-2 rounded bg-surface-2 px-2 py-1">Kodu görmek ve değiştirmek için önce yükle.</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" onClick={() => p.onStart(l)} className={small}>
            Kodu editöre yükle
          </button>
          <button
            type="button"
            aria-label="Dersi çalıştır"
            disabled={!p.canRun}
            onClick={() => p.onRun(l)}
            className="glow h-7 cursor-pointer rounded bg-accent px-2 text-[12px] font-medium text-on-accent hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Çalıştır
          </button>
          <button type="button" onClick={() => p.onReset(l)} className={small}>
            Yeniden başlat
          </button>
        </div>
        <label className="mt-2 flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={done} onChange={() => p.onToggle(l.example)} className="accent-[var(--color-accent)]" />
          Tamamlandı olarak işaretle
        </label>
        <h3 className="mt-3 font-semibold">Bu örnekte ne öğreneceksin?</h3>
        <p>{l.learn}</p>
        <h3 className="mt-3 font-semibold">Kullanılan OpenGL fonksiyonları</h3>
        <div className="mt-1 flex flex-wrap gap-1">
          {l.functions.map((f) => (
            <code key={f} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px]">
              {f}
            </code>
          ))}
        </div>
        <h3 className="mt-3 font-semibold">Beklenen görüntü</h3>
        <p>{l.expected}</p>
        <h3 className="mt-3 font-semibold">Dikkat</h3>
        <p className="rounded border-l-2 border-warning bg-surface-2 px-2 py-1">{l.tip}</p>
      </div>
    </div>
  );
}
