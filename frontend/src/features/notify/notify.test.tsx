import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { type ConfirmOptions, NotifyProvider, useNotify } from "./NotifyProvider";
import { MAX_VISIBLE, NotifyStore } from "./notifyStore";

function fakeClock() {
  let t = 0;
  const timers: { at: number; fn: () => void; h: number }[] = [];
  let h = 0;
  return {
    set: (fn: () => void, ms: number) => (timers.push({ at: t + ms, fn, h: ++h }), h),
    clear: (handle: unknown) => {
      const i = timers.findIndex((x) => x.h === handle);
      if (i >= 0) timers.splice(i, 1);
    },
    advance(ms: number) {
      t += ms;
      for (const x of timers.filter((x) => x.at <= t)) {
        timers.splice(timers.indexOf(x), 1);
        x.fn();
      }
    },
  };
}

describe("NotifyStore", () => {
  it("başarı ve bilgi kendiliğinden kaybolur; hata ve uyarı kullanıcı kapatana dek kalır", () => {
    const c = fakeClock();
    const s = new NotifyStore(c);
    s.push({ kind: "success", title: "Kaydedildi" });
    s.push({ kind: "info", title: "Bilgi" });
    s.push({ kind: "warning", title: "Bağlantı koptu" });
    s.push({ kind: "error", title: "Dosya kaydedilemedi" });
    c.advance(60_000);
    expect(s.getSnapshot().map((n) => n.title)).toEqual(["Bağlantı koptu", "Dosya kaydedilemedi"]);
    s.dismiss(s.getSnapshot()[1].id);
    expect(s.getSnapshot().map((n) => n.title)).toEqual(["Bağlantı koptu"]);
  });

  it("aynı hata tekrar edince yeni kart açılmaz, sayaç artar (spam yok)", () => {
    const s = new NotifyStore(fakeClock());
    for (let i = 0; i < 5; i++) s.push({ kind: "error", title: "Sunucuya bağlanılamadı" });
    expect(s.getSnapshot()).toHaveLength(1);
    expect(s.getSnapshot()[0].count).toBe(5);
  });

  it("aynı anahtarlı bildirim yerinde güncellenir (ör. bağlantı koptu → geri geldi)", () => {
    const s = new NotifyStore(fakeClock());
    s.push({ kind: "warning", title: "Bağlantı koptu", key: "baglanti" });
    s.push({ kind: "success", title: "Bağlantı yeniden kuruldu", key: "baglanti" });
    expect(s.getSnapshot()).toHaveLength(1);
    expect(s.getSnapshot()[0]).toMatchObject({ kind: "success", count: 1, sticky: false });
  });

  it(`en çok ${MAX_VISIBLE} bildirim; önce kalıcı olmayan en eski düşer`, () => {
    const s = new NotifyStore(fakeClock());
    s.push({ kind: "error", title: "kritik" });
    for (let i = 0; i < MAX_VISIBLE + 2; i++) s.push({ kind: "info", title: `b${i}` });
    const titles = s.getSnapshot().map((n) => n.title);
    expect(titles).toHaveLength(MAX_VISIBLE);
    expect(titles[0]).toBe("kritik");
  });
});

function Harness({ onResult, options }: { onResult: (ok: boolean) => void; options: ConfirmOptions }) {
  const { confirm, notify } = useNotify();
  return (
    <>
      <button type="button" onClick={() => confirm(options).then(onResult)}>
        sor
      </button>
      <button type="button" onClick={() => notify({ kind: "error", title: "Beklenmeyen bir hata oluştu", detail: "ayrıntı" })}>
        hata
      </button>
    </>
  );
}

const DELETE: ConfirmOptions = {
  title: "Projeyi silmek istiyor musun?",
  body: "Bu proje ve içindeki dosyalar silinecek. Bu işlem geri alınamaz.",
  confirmLabel: "Projeyi sil",
  danger: true,
};

describe("Onay penceresi", () => {
  function setup() {
    const results: boolean[] = [];
    render(
      <NotifyProvider>
        <Harness options={DELETE} onResult={(ok) => results.push(ok)} />
      </NotifyProvider>,
    );
    return results;
  }

  it("ne yapılacağını anlatır; odak Vazgeç'te başlar, Enter tehlikeli işlemi yapmaz", async () => {
    const results = setup();
    await userEvent.click(screen.getByRole("button", { name: "sor" }));
    const dlg = screen.getByRole("alertdialog", { name: DELETE.title });
    expect(dlg).toHaveAccessibleDescription(DELETE.body);
    expect(screen.getByRole("button", { name: "Vazgeç" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(results).toEqual([false]));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("Esc iptal eder; Tab odak pencerede kalır; onay düğmesiyle true döner", async () => {
    const results = setup();
    await userEvent.click(screen.getByRole("button", { name: "sor" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(results).toEqual([false]));

    await userEvent.click(screen.getByRole("button", { name: "sor" }));
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Projeyi sil" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Vazgeç" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Projeyi sil" }));
    await waitFor(() => expect(results).toEqual([false, true]));
  });

  it("aynı işlem için üst üste ikinci pencere açılmaz", async () => {
    const results = setup();
    const ask = screen.getByRole("button", { name: "sor" });
    act(() => {
      ask.click();
      ask.click();
    });
    expect(screen.getAllByRole("alertdialog")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Projeyi sil" }));
    await waitFor(() => expect(results).toEqual([true, true])); // ikisi de aynı kararı alır
  });

  it("hata bildirimi role=alert ile duyurulur, kapat düğmesiyle kapanır", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "hata" }));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Beklenmeyen bir hata oluştu");
    expect(screen.getByRole("button", { name: "hata" })).toHaveFocus(); // odak çalınmadı
    await userEvent.click(screen.getByRole("button", { name: "Bildirimi kapat" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
