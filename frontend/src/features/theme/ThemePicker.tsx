// Araç çubuğundaki tema seçici: küçük açılır liste (büyük pencere değil). Her temada ad, 3 renkli önizleme ve
// etkin işareti. Klavye: Enter/boşluk aç, oklar gez, Enter seç, Esc kapat.
import { useEffect, useId, useRef, useState } from "react";
import { THEMES, type ThemeId } from "./theme";

const LIST_W = 232;

const Swatches = ({ colors }: { colors: readonly string[] }) => (
  <span className="flex shrink-0 overflow-hidden rounded border border-border-strong" aria-hidden="true">
    {colors.map((c, i) => (
      <span key={i} data-swatch className="block h-4 w-2.5" style={{ background: c }} />
    ))}
  </span>
);

export function ThemePicker({ value, onChange }: { value: ThemeId; onChange: (id: ThemeId) => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [at, setAt] = useState({ left: 0, top: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = THEMES.find((t) => t.id === value) ?? THEMES[0];

  const show = () => {
    setActive(Math.max(0, THEMES.findIndex((t) => t.id === value)));
    // Araç çubuğu taşanı kırptığından liste sabit konumda; düğmenin sağına hizalı, ekran dışına taşmaz
    const r = btn.current?.getBoundingClientRect();
    const w = Math.min(LIST_W, window.innerWidth - 16);
    if (r) setAt({ left: Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)), top: r.bottom + 4 });
    setOpen(true);
  };
  const close = (focusButton: boolean) => {
    setOpen(false);
    if (focusButton) btn.current?.focus();
  };
  const choose = (id: ThemeId) => {
    onChange(id);
    close(true);
  };

  // Dışarı tıklayınca kapan
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <div ref={box} className="relative shrink-0" data-tour="theme">
      <button
        ref={btn}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Tema: ${current.label}`}
        title="Tema"
        onClick={() => (open ? close(false) : show())}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") && !open) {
            e.preventDefault();
            show();
          }
        }}
        className="ui-btn inline-flex h-8 cursor-pointer items-center gap-2 rounded border border-border bg-bg px-2 text-fg hover:border-border-strong"
      >
        <Swatches colors={current.preview} />
        <span className="hidden whitespace-nowrap xl:inline">{current.label}</span>
      </button>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Temalar"
          tabIndex={-1}
          ref={(el) => el?.focus()}
          aria-activedescendant={`${listId}-${active}`}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setActive((i) => (i + 1) % THEMES.length);
            else if (e.key === "ArrowUp") setActive((i) => (i - 1 + THEMES.length) % THEMES.length);
            else if (e.key === "Home") setActive(0);
            else if (e.key === "End") setActive(THEMES.length - 1);
            else if (e.key === "Enter" || e.key === " ") choose(THEMES[active].id);
            else if (e.key === "Escape" || e.key === "Tab") close(e.key === "Escape");
            else return;
            e.preventDefault();
          }}
          style={{ left: at.left, top: at.top, width: Math.min(LIST_W, window.innerWidth - 16), maxHeight: window.innerHeight - at.top - 8 }}
          className="ui-menu glow fixed z-50 overflow-y-auto rounded-md border border-border-strong bg-surface p-1 shadow-lg outline-none"
        >
          {THEMES.map((t, i) => (
            <div
              key={t.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={t.id === value}
              data-active={i === active || undefined}
              ref={i === active ? (el) => el?.scrollIntoView?.({ block: "nearest" }) : undefined}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(t.id)}
              className={`ui-option flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-fg ${i === active ? "bg-surface-2" : ""}`}
            >
              <Swatches colors={t.preview} />
              <span className="flex-1">{t.label}</span>
              <span className="w-4 text-accent-fg" aria-hidden="true">
                {t.id === value ? "✓" : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
