import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Tour } from "./Tour";
import { TOUR_STEPS, placeBubble, shouldAutoStart, markTourDone } from "./tourSteps";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("tur adımları ve saklama", () => {
  it("6 adım, sırası ve hedefleri; çalıştırma metni moda göre doğru", () => {
    const web = TOUR_STEPS(true);
    expect(web.map((s) => s.title)).toEqual(["Yeni proje", "Projeler ve örnekler", "Çalıştır", "Çıktı ve hatalar", "Ayrı pencere", "Arayüz"]);
    expect(web.map((s) => s.targets[0])).toEqual(["new-project", "projects", "run", "output", "viewer", "theme"]);
    expect(web[4].text).toMatch(/program durmaz/);
    expect(web[5].targets).toEqual(["theme", "splitter", "help"]);
    expect(web[2].text).toMatch(/tarayıcında/);
    expect(web[2].text).not.toMatch(/sunucu/);
    expect(TOUR_STEPS(false)[2].text).toMatch(/bilgisayarındaki derleyici/);
    expect(web[3].text).toMatch(/Satır/);
    expect(web[3].text).toMatch(/Türkçe/);
    for (const s of web) expect(s.text.split(/[.!?]\s/).length).toBeLessThanOrEqual(3); // kısa
  });

  it("ilk girişte otomatik; bitince ya da geçilince bir daha değil; depo kapalıysa da hata yok", () => {
    const s = memory();
    expect(shouldAutoStart(s)).toBe(true);
    markTourDone(s);
    expect(shouldAutoStart(s)).toBe(false);
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(shouldAutoStart(blocked)).toBe(true);
    expect(() => markTourDone(blocked)).not.toThrow();
  });
});

describe("placeBubble", () => {
  const vp = { width: 1280, height: 800 };
  const size = { width: 300, height: 140 };

  it("hedefin altına, hedefle hizalı", () => {
    expect(placeBubble({ left: 100, top: 10, width: 80, height: 30 }, size, vp)).toEqual({ left: 100, top: 52, mode: "below" });
  });
  it("altta yer yoksa üstüne", () => {
    expect(placeBubble({ left: 100, top: 700, width: 80, height: 30 }, size, vp).mode).toBe("above");
  });
  it("ekran dışına taşmaz (sağ kenar)", () => {
    expect(placeBubble({ left: 1250, top: 10, width: 20, height: 30 }, size, vp).left).toBe(1280 - 300 - 8);
  });
  it("hedef yoksa ortada", () => {
    expect(placeBubble(null, size, vp)).toEqual({ left: 490, top: 330, mode: "center" });
  });
  it("dar ekranda (mobil) alta yaslı tam genişlik", () => {
    expect(placeBubble({ left: 10, top: 10, width: 40, height: 30 }, size, { width: 375, height: 812 }).mode).toBe("sheet");
  });
});

describe("<Tour>", () => {
  afterEach(() => document.body.replaceChildren());
  const steps = TOUR_STEPS(true);

  function withTargets(ids: string[]) {
    for (const id of ids) {
      const el = document.createElement("button");
      el.dataset.tour = id;
      el.textContent = id;
      document.body.appendChild(el);
    }
  }

  it("adım göstergesi, İleri/Geri, son adımda Bitir", async () => {
    withTargets(["new-project", "projects", "run", "output", "viewer", "theme"]);
    const onClose = vi.fn();
    render(<Tour steps={steps} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Tanıtım turu" });
    expect(dialog).toHaveTextContent("1/6");
    expect(screen.getByRole("button", { name: "Geri" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "İleri" }));
    expect(dialog).toHaveTextContent("2/6");
    expect(dialog).toHaveTextContent("Projeler ve örnekler");
    await userEvent.click(screen.getByRole("button", { name: "Geri" }));
    expect(dialog).toHaveTextContent("1/6");
    for (let i = 0; i < 5; i++) await userEvent.click(screen.getByRole("button", { name: /İleri|Bitir/ }));
    expect(dialog).toHaveTextContent("6/6");
    await userEvent.click(screen.getByRole("button", { name: "Bitir" }));
    expect(onClose).toHaveBeenCalledWith("done");
  });

  it("vurgulanan hedef işaretlenir; Geç ve Esc kapatır", async () => {
    withTargets(["new-project"]);
    const onClose = vi.fn();
    render(<Tour steps={steps} onClose={onClose} />);
    expect(document.querySelector('[data-tour="new-project"]')).toHaveAttribute("data-tour-active", "true");
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledWith("skipped");
    onClose.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "Geç" }));
    expect(onClose).toHaveBeenCalledWith("skipped");
  });

  it("hedef sayfada yoksa hata vermez: balon ortada, adım yine gösterilir", async () => {
    render(<Tour steps={steps} onClose={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "Tanıtım turu" });
    expect(dialog).toHaveAttribute("data-placement", "center");
    await act(async () => {});
    expect(dialog).toHaveTextContent("Yeni proje");
  });

  it("adım değişince önceki hedefin işareti kalkar", async () => {
    withTargets(["new-project", "projects"]);
    render(<Tour steps={steps} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "İleri" }));
    expect(document.querySelector('[data-tour="new-project"]')).not.toHaveAttribute("data-tour-active");
    expect(document.querySelector('[data-tour="projects"]')).toHaveAttribute("data-tour-active", "true");
  });
});
