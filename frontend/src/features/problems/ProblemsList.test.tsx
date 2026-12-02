import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ProblemsList } from "./ProblemsList";

const items = [
  { file: "src/main.c", line: 12, col: 5, severity: "error" as const, message: "'x' undeclared" },
  { file: "src/main.c", line: 3, col: 1, severity: "warning" as const, message: "unused" },
  { file: "", line: 0, col: 0, severity: "error" as const, message: "ld returned 1 exit status" },
];

describe("ProblemsList", () => {
  it("konumlu teşhise tıklayınca dosya ve satırı bildirir", async () => {
    const onGoto = vi.fn();
    render(<ProblemsList items={items} onGoto={onGoto} />);
    await userEvent.click(screen.getByRole("button", { name: /Satır 12.*src\/main\.c/ }));
    expect(onGoto).toHaveBeenCalledWith("src/main.c", 12, 5);
  });

  it("konumsuz teşhisi tıklanamaz metin olarak gösterir", () => {
    render(<ProblemsList items={items} onGoto={() => {}} />);
    expect(screen.getByTitle("ld returned 1 exit status").closest("button")).toBeNull();
  });

  it("şiddeti metinle de belirtir ve sayar", () => {
    render(<ProblemsList items={items} onGoto={() => {}} />);
    expect(screen.getAllByText("hata")).toHaveLength(2);
    expect(screen.getByText("uyarı")).toBeInTheDocument();
  });

  it("boşken bilgi verir", () => {
    render(<ProblemsList items={[]} onGoto={() => {}} />);
    expect(screen.getByText("Sorun yok")).toBeInTheDocument();
  });

  it("Türkçe açıklamayı gösterir, özgün İngilizce ileti ipucunda kalır", () => {
    render(<ProblemsList items={items} onGoto={() => {}} />);
    const tr = screen.getByText("Program parçaları birleştirilemedi (Düzeltmek için: yukarıdaki hataları düzeltin)");
    expect(tr).toHaveAttribute("title", "ld returned 1 exit status");
  });

  it("satır numarasını ayrı, belirgin bir etiketle gösterir", () => {
    render(<ProblemsList items={items} onGoto={() => {}} />);
    const label = screen.getByText("Satır 12");
    expect(label).toHaveClass("oglide-line-badge");
    expect(screen.getByText("Satır 3")).toBeInTheDocument();
  });

  it("yerel modda açıklamalar gerçek kütüphanelere göre", () => {
    const d = [{ file: "src/main.c", line: 1, col: 1, severity: "error" as const, message: "call to undeclared function 'glutSolidTeapot'" }];
    const { unmount } = render(<ProblemsList items={d} onGoto={() => {}} web />);
    expect(screen.getByText(/yerel modda çalışır/)).toBeInTheDocument();
    unmount();
    render(<ProblemsList items={d} onGoto={() => {}} web={false} />);
    expect(screen.queryByText(/yerel modda çalışır/)).toBeNull();
  });
});
