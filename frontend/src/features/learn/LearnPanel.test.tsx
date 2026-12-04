import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LearnPanel, type LearnPanelProps } from "./LearnPanel";
import { LESSONS } from "./lessons";

function setup(over: Partial<LearnPanelProps> = {}) {
  const props: LearnPanelProps = {
    progress: { completed: [LESSONS[0].example, LESSONS[2].example, LESSONS[5].example], last: LESSONS[3].example },
    selected: null,
    activeProject: null,
    canRun: true,
    onSelect: vi.fn(),
    onStart: vi.fn(),
    onRun: vi.fn(),
    onReset: vi.fn(),
    onToggle: vi.fn(),
    ...over,
  };
  render(<LearnPanel {...props} />);
  return props;
}

describe("<LearnPanel> liste", () => {
  it("ilerlemeyi yazı ve çubukla gösterir (8'de 3 → %37,5)", () => {
    setup();
    expect(screen.getByText("8 dersten 3'ü tamamlandı")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Öğrenme ilerlemesi" });
    expect(bar).toHaveAttribute("aria-valuenow", "37.5");
    expect(screen.getByText("%37,5")).toBeInTheDocument();
  });

  it("8 ders kartı: numara, ad, konu, zorluk, Başlat, tamamlandı işareti", () => {
    setup();
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(8);
    const first = within(cards[0]);
    expect(first.getByText("1")).toBeInTheDocument();
    expect(first.getByText("Nokta ve çizgi")).toBeInTheDocument();
    expect(first.getByText("Kolay")).toBeInTheDocument();
    expect(first.getByText("glBegin / glEnd kipleri")).toBeInTheDocument();
    expect(first.getByLabelText("Tamamlandı")).toBeInTheDocument();
    expect(within(cards[1]).queryByLabelText("Tamamlandı")).toBeNull();
    expect(first.getByRole("button", { name: "Başlat: Nokta ve çizgi" })).toBeInTheDocument();
  });

  it("Başlat dersi açar; karta tıklamak ayrıntıyı seçer; kaldığı yerden devam", async () => {
    const p = setup();
    await userEvent.click(screen.getByRole("button", { name: "Başlat: Display list" }));
    expect(p.onStart).toHaveBeenCalledWith(LESSONS[6]);
    await userEvent.click(screen.getByRole("button", { name: "Ayrıntı: Işıklandırma ve malzeme" }));
    expect(p.onSelect).toHaveBeenCalledWith(LESSONS[5].example);
    await userEvent.click(screen.getByRole("button", { name: /Kaldığın yerden devam et: Ölçekleme ve matris yığını/ }));
    expect(p.onStart).toHaveBeenCalledWith(LESSONS[3]);
  });
});

describe("<LearnPanel> ayrıntı", () => {
  it("ders bilgileri: ne öğreneceksin, fonksiyonlar, beklenen görüntü, dikkat", () => {
    setup({ selected: LESSONS[4].example });
    expect(screen.getByRole("heading", { name: "5. 3B şekiller ve kamera" })).toBeInTheDocument();
    for (const h of ["Bu örnekte ne öğreneceksin?", "Kullanılan OpenGL fonksiyonları", "Beklenen görüntü", "Dikkat"]) {
      expect(screen.getByText(h)).toBeInTheDocument();
    }
    expect(screen.getByText("gluLookAt")).toBeInTheDocument();
  });

  it("önceki/sonraki ders, listeye dönüş", async () => {
    const p = setup({ selected: LESSONS[4].example });
    await userEvent.click(screen.getByRole("button", { name: "Önceki ders" }));
    expect(p.onSelect).toHaveBeenLastCalledWith(LESSONS[3].example);
    await userEvent.click(screen.getByRole("button", { name: "Sonraki ders" }));
    expect(p.onSelect).toHaveBeenLastCalledWith(LESSONS[5].example);
    await userEvent.click(screen.getByRole("button", { name: "Ders listesi" }));
    expect(p.onSelect).toHaveBeenLastCalledWith(null);
  });

  it("ilk ve son derste olmayan yön pasif", () => {
    setup({ selected: LESSONS[0].example });
    expect(screen.getByRole("button", { name: "Önceki ders" })).toBeDisabled();
  });

  it("kodu yükle / çalıştır / yeniden başlat / tamamlandı düğmeleri", async () => {
    const p = setup({ selected: LESSONS[1].example, activeProject: LESSONS[1].example });
    await userEvent.click(screen.getByRole("button", { name: "Kodu editöre yükle" }));
    expect(p.onStart).toHaveBeenCalledWith(LESSONS[1]);
    await userEvent.click(screen.getByRole("button", { name: "Dersi çalıştır" }));
    expect(p.onRun).toHaveBeenCalledWith(LESSONS[1]);
    await userEvent.click(screen.getByRole("button", { name: "Yeniden başlat" }));
    expect(p.onReset).toHaveBeenCalledWith(LESSONS[1]);
    const done = screen.getByRole("checkbox", { name: "Tamamlandı olarak işaretle" });
    expect(done).not.toBeChecked();
    await userEvent.click(done);
    expect(p.onToggle).toHaveBeenCalledWith(LESSONS[1].example);
  });

  it("açık proje bu ders değilse 'yükle' önce çıkar; çalıştır yine dersi açıp çalıştırır", () => {
    setup({ selected: LESSONS[1].example, activeProject: "baska" });
    expect(screen.getByText(/Kodu görmek ve değiştirmek için önce yükle/)).toBeInTheDocument();
  });
});
