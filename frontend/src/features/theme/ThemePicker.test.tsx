import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ThemePicker } from "./ThemePicker";

describe("<ThemePicker>", () => {
  it("düğme etkin temayı söyler; açınca on bir tema, ad + önizleme + etkin işareti", async () => {
    render(<ThemePicker value="orman" onChange={() => {}} />);
    const btn = screen.getByRole("button", { name: "Tema: Orman" });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent?.replace("✓", "").trim())).toEqual([
      "Standart (koyu)", "Sakura (toz pembe)", "Standart açık", "Orman", "Gökyüzü", "Koyu yeşil", "Endüstri", "Lila",
      "Yakut", "Lagün", "Windows 98 Klasik",
    ]);
    expect(screen.getByRole("option", { name: "Orman" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "Koyu yeşil" }).querySelectorAll("[data-swatch]")).toHaveLength(3);
  });

  it("tek tıklamayla seçer ve kapanır", async () => {
    const onChange = vi.fn();
    render(<ThemePicker value="standart" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: /Tema:/ }));
    await userEvent.click(screen.getByRole("option", { name: "Endüstri" }));
    expect(onChange).toHaveBeenCalledWith("valve");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("klavye: oklarla gezinir, Enter seçer, Esc kapatıp düğmeye döner", async () => {
    const onChange = vi.fn();
    render(<ThemePicker value="standart" onChange={onChange} />);
    const btn = screen.getByRole("button", { name: /Tema:/ });
    btn.focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith("acik");
    await userEvent.click(btn);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(btn).toHaveFocus();
  });

  it("dışarı tıklayınca kapanır", async () => {
    render(
      <div>
        <ThemePicker value="standart" onChange={() => {}} />
        <p>dışarısı</p>
      </div>,
    );
    await userEvent.click(screen.getByRole("button", { name: /Tema:/ }));
    await userEvent.click(screen.getByText("dışarısı"));
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});
