import { type FormEvent, useState } from "react";

interface Props {
  current: string;
  onRename: (name: string) => Promise<void>;
  onClose: () => void;
}

export function RenameProjectDialog({ current, onRename, onClose }: Props) {
  const [name, setName] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim() === current) return onClose();
    setBusy(true);
    setError(null);
    try {
      await onRename(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-scrim" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="rp-title"
        onSubmit={submit}
        className="ui-window w-[24rem] max-w-[calc(100vw-16px)] rounded border border-border bg-surface p-4 shadow-lg"
      >
        <h2 id="rp-title" className="ui-titlebar ui-bleed mb-3 text-[15px] font-semibold">
          Projeyi yeniden adlandır
        </h2>
        <label htmlFor="rp-name" className="mb-1 block text-fg-muted">
          Yeni ad
        </label>
        <input
          id="rp-name"
          autoFocus
          required
          maxLength={64}
          value={name}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setName(e.target.value)}
          aria-describedby="rp-help"
          className="ui-field h-8 w-full rounded border border-border bg-bg px-2 font-mono"
        />
        <p id="rp-help" className="mt-1 text-[12px] text-fg-muted">
          Harf, rakam, - ve _ (Türkçe karakter ve boşluk yok)
        </p>
        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="ui-btn h-8 cursor-pointer rounded px-3 hover:bg-surface-2">
            İptal
          </button>
          <button
            type="submit"
            disabled={busy}
            className="ui-btn ui-primary h-8 cursor-pointer rounded bg-accent px-3 font-medium text-on-accent disabled:opacity-40"
          >
            Adı değiştir
          </button>
        </div>
      </form>
    </div>
  );
}
