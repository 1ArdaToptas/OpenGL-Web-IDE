import { describe, expect, it } from "vitest";
import { findIncludes, functionAdvice, headerStatus, isAvailableFunction } from "./libraries";

describe("headerStatus (tarayıcı modu)", () => {
  it.each([
    ["GL/gl.h", "var"],
    ["GL/glut.h", "var"],
    ["GL/freeglut.h", "var"],
    ["GL/glaux.h", "var"],
    ["glad/gl.h", "var"],
    ["GLFW/glfw3.h", "var"],
    ["stdio.h", "var"],
    ["math.h", "var"],
    ["iostream", "var"],
    ["vector", "var"],
    ["pthread.h", "kısmen"],
    ["windows.h", "kısmen"],
    ["GL/glew.h", "yok"],
    ["conio.h", "yok"],
    ["bilinmeyen/kutuphane.h", "yok"],
  ])("%s → %s", (h, status) => {
    expect(headerStatus(h).status).toBe(status);
  });

  it("eksik kütüphane için ne yapılacağını söyler", () => {
    expect(headerStatus("GL/glew.h").advice).toContain("glad/gl.h");
    expect(headerStatus("conio.h").advice).toContain("glutKeyboardFunc");
  });

  it("var olan kütüphanenin ne işe yaradığını söyler", () => {
    expect(headerStatus("GL/glut.h").label).toMatch(/pencere/i);
  });
});

describe("findIncludes", () => {
  it("#include satırlarını satır ve sütunuyla bulur; projedeki dosyaları tanır", () => {
    const code = ['#include <GL/glut.h>', '  #  include "yardimci.h"', '#include "yok.h"', "int x;"].join("\n");
    const found = findIncludes(code, ["src/main.c", "src/yardimci.h"]);
    expect(found.map((f) => [f.line, f.header, f.status])).toEqual([
      [1, "GL/glut.h", "var"],
      [2, "yardimci.h", "var"],
      [3, "yok.h", "yok"],
    ]);
    expect(found[1].label).toMatch(/projede/);
    expect(found[2].label).toMatch(/projede bulunamadı/);
    expect(found[0].endColumn).toBe('#include <GL/glut.h>'.length + 1);
  });

  it("#ifdef _WIN32 içindeki windows.h tarayıcıda atlanır: uyarı değil bilgi", () => {
    const code = ["#ifdef _WIN32", "#include <windows.h>", "#endif", "#include <windows.h>"].join("\n");
    const [inGuard, outside] = findIncludes(code, []);
    expect(inGuard.status).toBe("atlanır");
    expect(outside.status).toBe("kısmen"); // eski örnekler için temel tanımlar var
  });
});

describe("fonksiyonlar", () => {
  it("taklit başlıklarındaki fonksiyonları tanır", () => {
    expect(isAvailableFunction("glBegin")).toBe(true);
    expect(isAvailableFunction("glfwCreateWindow")).toBe(true);
    expect(isAvailableFunction("glutSolidSphere")).toBe(true); // 2026-12-02: ZIP envanteri için eklendi
    expect(isAvailableFunction("gluLookAt")).toBe(true);
    expect(isAvailableFunction("glutSolidTeapot")).toBe(false);
  });

  it.each([
    ["glVertex2d", "glVertex2f"], // aynı komutun başka sayı türü
    ["glColor3d", "glColor3f"],
    ["glBegn", "glBegin"], // yazım hatası
    ["glutSolidTeapot", "yerel modda"],
    ["glutWireCone", "glutSolidSphere"],
    ["glFooBar", "henüz yok"],
  ])("%s → öneri %s içerir", (name, part) => {
    expect(functionAdvice(name, true)).toContain(part);
  });

  it("yerel modda (gerçek kütüphaneler) 'henüz yok' denmez; yazım kontrolü önerilir", () => {
    expect(functionAdvice("glFooBar", false)).not.toContain("henüz yok");
    expect(functionAdvice("glBegn", false)).toContain("glBegin");
  });
});

describe("GLAUX", () => {
  it("auxInitWindow, auxSolidSphere gibi GLAUX komutlarını tanır", () => {
    expect(isAvailableFunction("auxInitDisplayMode")).toBe(true);
    expect(isAvailableFunction("auxSolidSphere")).toBe(true);
    expect(isAvailableFunction("auxMainLoop")).toBe(true);
  });
  it("olmayan GLAUX özellikleri için açıklama", () => {
    expect(functionAdvice("auxDIBImageLoadA", true)).toContain("resim yükleme");
  });
});
