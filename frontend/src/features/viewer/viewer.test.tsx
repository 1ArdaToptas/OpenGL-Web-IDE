import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App, type Deps } from "../../App";
import { REFIT_EVENT, placeHost, popupFeatures, syncStyles } from "./viewerDom";

vi.mock("../terminal/TerminalPane", () => ({ TerminalPane: () => null }));
vi.mock("../editor/EditorPane", () => ({ EditorPane: () => null }));

function webDeps(): Deps {
  return {
    api: {
      listProjects: vi.fn().mockResolvedValue([]),
      health: vi.fn().mockResolvedValue({ toolchain: { ok: true, missing: [], versions: { clang: "clang (tarayıcı)" } } }),
      examples: vi.fn().mockResolvedValue([]),
    } as unknown as Deps["api"],
    createSocket: vi.fn(() => ({ close: vi.fn(), send: vi.fn() })),
  };
}

/** Program tuvalini taklit eden görüntü düğümü (main.tsx'teki canvasHost gibi). */
function makeHost() {
  const host = document.createElement("div");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "Program penceresi");
  host.appendChild(canvas);
  return { host, canvas };
}

/** Ayrı belgeli sahte tarayıcı penceresi (window.open dönüşü). */
function fakePopup() {
  const doc = document.implementation.createHTMLDocument("popup");
  const listeners = new Map<string, () => void>();
  const win = {
    document: doc,
    closed: false,
    close: vi.fn(() => {
      win.closed = true;
    }),
    focus: vi.fn(),
    addEventListener: (t: string, f: () => void) => listeners.set(t, f),
    removeEventListener: (t: string) => listeners.delete(t),
    fire: (t: string) => listeners.get(t)?.(),
  };
  return win;
}

let open: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("oglide.tour", "done");
});
afterEach(() => open?.mockRestore());

describe("Görüntü penceresi", () => {
  it("düğme alt sekme çubuğunun en sağında; tıklayınca aynı tuval ayrı pencerenin belgesine taşınır", async () => {
    const popup = fakePopup();
    open = vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    const { host, canvas } = makeHost();
    render(<App token={null} mode="web" deps={webDeps()} canvasHost={host} />);
    const button = await screen.findByRole("button", { name: "Ayrı pencerede aç" });
    expect(button).toHaveAttribute("title", "Ayrı pencerede aç");
    // Sekme listesinden sonra gelen son öğe
    expect(button.previousElementSibling).toHaveAttribute("role", "tablist");
    expect(button.nextElementSibling).toBeNull();

    await userEvent.click(button);
    expect(open).toHaveBeenCalledWith("", "oglide-goruntu", expect.stringContaining("popup=yes"));
    expect(popup.document.contains(canvas)).toBe(true); // yeni tuval değil, aynısı
    expect(host.dataset.grow).toBe("1");
    // (jsdom'da ayrı belgenin penceresi yok: rol sorgusu yerine öznitelik)
    expect(popup.document.querySelector('[role="toolbar"][aria-label="Görüntü penceresi denetimleri"]')).not.toBeNull();
    expect(screen.getByText(/ayrı pencerede gösteriliyor/)).toBeInTheDocument();

    // Ayrı penceredeki "Sekmeye geri al" → tuval ana sekmeye döner, pencere kapanır
    act(() => (popup.document.querySelector('button[aria-label="Sekmeye geri al"]') as HTMLButtonElement).click());
    await waitFor(() => expect(screen.getByTestId("view-slot").contains(canvas)).toBe(true));
    expect(popup.close).toHaveBeenCalled();
    expect(host.dataset.grow).toBeUndefined();
    expect(screen.getByRole("tab", { name: "Görüntü" })).toHaveAttribute("aria-selected", "true");
  });

  it("kullanıcı ayrı pencereyi işletim sisteminden kapatırsa görüntü ana sekmeye döner (program durdurulmaz)", async () => {
    const popup = fakePopup();
    open = vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    const { host, canvas } = makeHost();
    const deps = webDeps();
    render(<App token={null} mode="web" deps={deps} canvasHost={host} />);
    await userEvent.click(await screen.findByRole("button", { name: "Ayrı pencerede aç" }));
    act(() => popup.fire("pagehide"));
    await waitFor(() => expect(screen.getByTestId("view-slot").contains(canvas)).toBe(true));
    expect(screen.getByRole("button", { name: "Ayrı pencerede aç" })).toBeInTheDocument();
    expect((deps.api as unknown as { stop?: unknown }).stop).toBeUndefined(); // durdurma çağrısı yapılamazdı bile
  });

  it("açılır pencere engellenirse uygulama içinde genişletilmiş panel açılır; Esc sekmeye geri alır", async () => {
    open = vi.spyOn(window, "open").mockReturnValue(null);
    const { host, canvas } = makeHost();
    render(<App token={null} mode="web" deps={webDeps()} canvasHost={host} />);
    await userEvent.click(await screen.findByRole("button", { name: "Ayrı pencerede aç" }));
    const panel = screen.getByRole("dialog", { name: "Görüntü (ayrı pencere)" });
    expect(panel.contains(canvas)).toBe(true);
    expect(await screen.findByText("Açılır pencere engellendi")).toBeInTheDocument();
    // Küçült / büyüt
    await userEvent.click(within(panel).getByRole("button", { name: "Büyüt" }));
    expect(within(panel).getByRole("button", { name: "Normal boyut" })).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("button", { name: "Küçült" }));
    expect(screen.getByTestId("viewer-stage")).not.toBeVisible();
    expect(panel.contains(canvas)).toBe(true); // küçültülünce de tuval bağlı kalır
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Görüntü (ayrı pencere)" })).not.toBeInTheDocument());
    expect(screen.getByTestId("view-slot").contains(canvas)).toBe(true);
  });
});

describe("viewerDom", () => {
  it("placeHost belge değiştirir, büyütme işaretini koyar/kaldırır, yeniden sığdırma olayı gönderir", () => {
    const { host } = makeHost();
    const other = document.implementation.createHTMLDocument("x");
    const refit = vi.fn();
    host.addEventListener(REFIT_EVENT, refit);
    placeHost(host, other.body, true);
    expect(host.ownerDocument).toBe(other);
    expect(host.dataset.grow).toBe("1");
    placeHost(host, document.body, false);
    expect(host.ownerDocument).toBe(document);
    expect(host.dataset.grow).toBeUndefined();
    expect(refit).toHaveBeenCalledTimes(2);
    host.remove();
  });

  it("syncStyles stil sayfalarını mutlak adresle ve tema değişkenlerini kopyalar; tekrar çağrılınca çoğaltmaz", () => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/assets/index.css";
    document.head.appendChild(link);
    document.documentElement.style.setProperty("--color-bg", "#123456");
    document.documentElement.dataset.theme = "sakura";
    const to = document.implementation.createHTMLDocument("p");
    syncStyles(document, to);
    syncStyles(document, to);
    const links = to.head.querySelectorAll('link[rel="stylesheet"]');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toMatch(/^http:\/\/.+\/assets\/index\.css$/);
    expect(to.documentElement.style.getPropertyValue("--color-bg")).toBe("#123456");
    expect(to.documentElement.dataset.theme).toBe("sakura");
    link.remove();
  });

  it("popupFeatures: programın pencere boyutu + başlık; ekrana sığmazsa oran korunarak küçülür", () => {
    // 400×200 program → içerik 402×(202 + 41 başlık), ekranda ortalı
    expect(popupFeatures(1920, 1080, [400, 200])).toBe("popup=yes,width=402,height=243,left=759,top=419");
    expect(popupFeatures(1920, 1080)).toContain("width=642,height=523"); // boyut bilinmiyorsa 640×480
    const big = popupFeatures(1920, 1080, [3000, 2000]);
    const [w, h] = [Number(/width=(\d+)/.exec(big)![1]), Number(/height=(\d+)/.exec(big)![1])];
    expect(h).toBeLessThanOrEqual(1080 - 80);
    expect(Math.abs((w - 2) / (h - 41 - 2) - 1.5)).toBeLessThan(0.01);
    const tiny = popupFeatures(400, 300);
    expect(tiny).toContain("width=320");
    expect(tiny).toContain("height=240");
  });
});
