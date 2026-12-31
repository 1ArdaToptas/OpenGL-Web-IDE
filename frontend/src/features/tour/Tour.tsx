// Tanıtım turu kaplaması: ana hedefin çevresi aydınlık, geri kalan karartılmış; ek hedefler çerçeveli.
// Hedef bulunamazsa uygulama hata vermez: balon ortada gösterilir. Esc = Geç.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Rect, type TourStep, placeBubble } from "./tourSteps";

const find = (id: string) => document.querySelector<HTMLElement>(`[data-tour="${id}"]`);
const rectOf = (el: HTMLElement): Rect => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};
const PAD = 4;

export function Tour({ steps, onClose }: { steps: TourStep[]; onClose: (how: "done" | "skipped") => void }) {
  const [i, setI] = useState(0);
  const [rects, setRects] = useState<(Rect | null)[]>([]);
  const [pos, setPos] = useState<ReturnType<typeof placeBubble> | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = steps[i];
  const last = i === steps.length - 1;

  const measure = useCallback(() => {
    const els = step.targets.map(find);
    setRects(els.map((el) => (el && el.offsetParent !== null ? rectOf(el) : el ? rectOf(el) : null)));
  }, [step]);

  // Hedefleri işaretle (testler ve stil için), görünür alana kaydır, ölç
  useLayoutEffect(() => {
    const els = step.targets.map(find).filter((el): el is HTMLElement => !!el);
    for (const el of els) el.dataset.tourActive = "true";
    els[0]?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    measure();
    return () => {
      for (const el of els) delete el.dataset.tourActive;
    };
  }, [step, measure]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure]);

  // Balonun boyutu belli olunca konumla
  useLayoutEffect(() => {
    const b = bubble.current;
    const size = { width: b?.offsetWidth || 320, height: b?.offsetHeight || 160 };
    setPos(placeBubble(rects[0] ?? null, size, { width: window.innerWidth, height: window.innerHeight }));
  }, [rects, i]);

  useEffect(() => next.current?.focus(), [i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose("skipped");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const main = rects[0] ?? null;
  const sheet = pos?.mode === "sheet";
  return (
    <div className="fixed inset-0 z-[60]" data-testid="tour">
      {/* Karartma: hedef varsa çevresine delik açan gölge, yoksa tam ekran */}
      {main ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-md border-2 border-ring"
          style={{
            left: main.left - PAD,
            top: main.top - PAD,
            width: main.width + 2 * PAD,
            height: main.height + 2 * PAD,
            boxShadow: "0 0 0 9999px var(--color-scrim)",
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-scrim" />
      )}
      {rects.slice(1).map((r, k) =>
        r ? (
          <div
            key={k}
            aria-hidden="true"
            className="pointer-events-none fixed rounded-md border-2 border-dashed border-ring"
            style={{ left: r.left - PAD, top: r.top - PAD, width: r.width + 2 * PAD, height: r.height + 2 * PAD }}
          />
        ) : null,
      )}
      <div
        ref={bubble}
        role="dialog"
        aria-modal="true"
        aria-label="Tanıtım turu"
        aria-describedby="tour-text"
        data-placement={pos?.mode ?? (main ? "below" : "center")}
        className={`ui-window glow fixed rounded-lg border border-ring bg-surface p-3 text-fg shadow-xl ${sheet ? "right-2" : "w-80 max-w-[calc(100vw-16px)]"}`}
        style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }}
      >
        <div className="ui-titlebar ui-bleed flex items-baseline justify-between gap-2">
          <h2 className="text-[14px] font-semibold">{step.title}</h2>
          <span className="font-mono text-[12px] text-fg-muted" aria-label={`Adım ${i + 1} / ${steps.length}`}>
            {i + 1}/{steps.length}
          </span>
        </div>
        <p id="tour-text" className="mt-1 text-[13px] leading-relaxed">
          {step.text}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onClose("skipped")}
            className="ui-btn cursor-pointer rounded px-2 py-1 text-[12px] text-fg-muted hover:text-fg"
          >
            Geç
          </button>
          <button
            type="button"
            disabled={i === 0}
            onClick={() => setI(i - 1)}
            className="ui-btn ml-auto h-8 cursor-pointer rounded border border-border bg-bg px-3 text-[12px] hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-40"
          >
            Geri
          </button>
          <button
            ref={next}
            type="button"
            onClick={() => (last ? onClose("done") : setI(i + 1))}
            className="ui-btn ui-primary h-8 cursor-pointer rounded bg-accent px-3 text-[12px] font-medium text-on-accent hover:brightness-110"
          >
            {last ? "Bitir" : "İleri"}
          </button>
        </div>
      </div>
    </div>
  );
}
