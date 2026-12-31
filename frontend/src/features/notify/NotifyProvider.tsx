// Uygulamanın tek bildirim + onay altyapısı. Tarayıcının alert/confirm/prompt pencereleri kullanılmaz.
// - useNotify(): kısa bilgi/başarı (kendiliğinden kaybolur), uyarı ve hata (kullanıcı kapatana dek kalır).
// - useConfirm(): veriyi etkileyen işlemlerden önce "Emin misin?" — Promise<boolean>.
// Hatalar mümkünse ilgili panelde gösterilir (derleme → Sorunlar/Terminal, bağlantı → durum çubuğu); buraya yalnız
// başka yeri olmayanlar gelir.
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Icon, type IconName } from "../../ui/Icon";
import { type Notice, type NoticeInput, type NoticeKind, NotifyStore } from "./notifyStore";

export interface ConfirmOptions {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Geri alınamaz / veri kaybettiren işlem: onay düğmesi tehlike renginde. */
  danger?: boolean;
  /** Aynı anahtarla ikinci kez istenirse yeni pencere açılmaz, açık olanın sonucu döner. */
  key?: string;
}

interface NotifyApi {
  notify: (n: NoticeInput) => number;
  dismiss: (id: number) => void;
  dismissKey: (key: string) => void;
  confirm: (o: ConfirmOptions) => Promise<boolean>;
}

const Ctx = createContext<NotifyApi | null>(null);

export function useNotify(): NotifyApi {
  const api = useContext(Ctx);
  if (!api) throw new Error("NotifyProvider eksik");
  return api;
}

interface Pending {
  options: ConfirmOptions;
  key: string;
  promise: Promise<boolean>;
  resolve: (ok: boolean) => void;
}

export function NotifyProvider({ children, store: injected }: { children: ReactNode; store?: NotifyStore }) {
  const store = useMemo(() => injected ?? new NotifyStore(), [injected]);
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    const key = options.key ?? options.title;
    const open = pendingRef.current;
    // Üst üste onay penceresi açılmaz: aynı işlemse açık olanın sonucunu bekle, başka işlemse reddet
    if (open) return open.key === key ? open.promise : Promise.resolve(false);
    let resolve!: (ok: boolean) => void;
    const promise = new Promise<boolean>((r) => (resolve = r));
    const p: Pending = { options, key, promise, resolve };
    pendingRef.current = p;
    setPending(p);
    return promise;
  }, []);

  const settle = useCallback((ok: boolean) => {
    const p = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    p?.resolve(ok);
  }, []);

  const api = useMemo<NotifyApi>(
    () => ({
      notify: (n) => store.push(n),
      dismiss: (id) => store.dismiss(id),
      dismissKey: (k) => store.dismissKey(k),
      confirm,
    }),
    [store, confirm],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <Toaster store={store} />
      {pending && <ConfirmDialog options={pending.options} onDone={settle} />}
    </Ctx.Provider>
  );
}

const KIND: Record<NoticeKind, { icon: IconName; color: string; label: string }> = {
  success: { icon: "check", color: "border-l-success", label: "Başarılı" },
  info: { icon: "info", color: "text-info border-l-info", label: "Bilgi" },
  warning: { icon: "warning", color: "text-warning border-l-warning", label: "Uyarı" },
  error: { icon: "error", color: "text-danger border-l-danger", label: "Hata" },
};

function Toaster({ store }: { store: NotifyStore }) {
  const items = useSyncExternalStore(store.subscribe, store.getSnapshot);
  // Odak çalmaz; bilgi/başarı/uyarı "polite", hata role=alert ile hemen okunur.
  return (
    <section
      aria-label="Bildirimler"
      aria-live="polite"
      className="pointer-events-none fixed right-2 bottom-8 left-2 z-50 flex flex-col items-end gap-2 sm:left-auto sm:w-[22rem]"
    >
      {items.map((n) => (
        <Toast key={n.id} notice={n} onClose={() => store.dismiss(n.id)} />
      ))}
    </section>
  );
}

function Toast({ notice: n, onClose }: { notice: Notice; onClose: () => void }) {
  const k = KIND[n.kind];
  return (
    <div
      role={n.kind === "error" ? "alert" : undefined}
      data-kind={n.kind}
      className={`ui-toast pointer-events-auto flex w-full items-start gap-2 rounded border border-l-4 border-border bg-surface px-3 py-2 text-fg shadow-lg ${k.color}`}
    >
      <Icon name={k.icon} className="mt-0.5" />
      <div className="min-w-0 flex-1 text-fg [overflow-wrap:anywhere]">
        <p className="font-semibold">
          <span className="sr-only">{k.label}: </span>
          {n.title}
          {n.count > 1 && (
            <span className="ml-2 rounded bg-surface-2 px-1.5 text-[11px] font-normal text-fg-muted" aria-label={`${n.count} kez`}>
              ×{n.count}
            </span>
          )}
        </p>
        {n.detail && <p className="text-fg-muted">{n.detail}</p>}
      </div>
      <button
        type="button"
        aria-label="Bildirimi kapat"
        title="Kapat"
        onClick={onClose}
        className="ui-btn -mr-1 grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded text-fg-muted hover:bg-surface-2 hover:text-fg"
      >
        <Icon name="close" />
      </button>
    </div>
  );
}

/** Onay penceresi: odak "Vazgeç"te başlar (yanlışlıkla Enter güvenli), Esc iptal eder, arka plana tıklamak kapatmaz. */
function ConfirmDialog({ options: o, onDone }: { options: ConfirmOptions; onDone: (ok: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    return () => previous?.focus?.();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-3">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cf-title"
        aria-describedby="cf-body"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onDone(false);
          } else if (e.key === "Tab") {
            // Odak pencerede kalır (iki düğme arasında döner)
            e.preventDefault();
            (document.activeElement === cancelRef.current ? okRef : cancelRef).current?.focus();
          }
        }}
        className="ui-window w-full max-w-md rounded border border-border bg-surface p-4 text-fg shadow-lg"
      >
        <h2 id="cf-title" className="ui-titlebar ui-bleed mb-2 flex items-center gap-2 text-[15px] font-semibold">
          <Icon name="warning" className={o.danger ? "text-danger" : "text-warning"} />
          {o.title}
        </h2>
        <p id="cf-body" className="mb-4 text-fg-muted">
          {o.body}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => onDone(false)}
            className="ui-btn h-8 cursor-pointer rounded border border-border-strong bg-surface-2 px-3 font-medium text-fg hover:brightness-110"
          >
            {o.cancelLabel ?? "Vazgeç"}
          </button>
          <button
            ref={okRef}
            type="button"
            onClick={() => onDone(true)}
            className={`ui-btn ui-primary h-8 cursor-pointer rounded px-3 font-medium hover:brightness-110 ${
              o.danger ? "bg-danger text-on-danger" : "bg-accent text-on-accent"
            }`}
          >
            {o.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
