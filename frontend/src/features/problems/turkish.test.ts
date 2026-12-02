import { describe, expect, it } from "vitest";
import { describeTurkish, explain, translateMessage } from "./turkish";

const web = { web: true };

describe("explain: herkesin anlayacağı açıklama + nasıl düzeltilir", () => {
  it.each([
    // [derleyici iletisi, açıklamada geçmeli, düzeltmede geçmeli]
    ["use of undeclared identifier 'x'", "'x' adı tanınmıyor", "önce tanımlayın"],
    ["use of undeclared identifier 'cizz'; did you mean 'ciz'?", "'cizz' adı tanınmıyor", "büyük ihtimalle 'ciz'"],
    ["'x' undeclared (first use in this function)", "'x' adı tanınmıyor", "önce tanımlayın"],
    ["‘x’ undeclared (first use in this function)", "‘x’ adı tanınmıyor", "önce tanımlayın"],
    ["call to undeclared function 'glBegn'; ISO C99 and later do not support implicit function declarations",
      "'glBegn' adında bir komut bulunamadı", "glBegin"],
    ["call to undeclared function 'glutSolidTeapot'; ISO C99 and later do not support implicit function declarations",
      "'glutSolidTeapot' adında bir komut bulunamadı", "yerel modda"],
    ["implicit declaration of function 'glVertex2d' [-Wimplicit-function-declaration]",
      "'glVertex2d' adında bir komut bulunamadı", "glVertex2f"],
    ["unknown type name 'Glint'", "'Glint' diye bir veri türü yok", "büyük/küçük harf"],
    ["expected ';' after expression", "Satırın sonunda ';' eksik", "';' ekleyin"],
    ["expected ';' after return statement", "return satırının sonunda ';' eksik", "';' ekleyin"],
    ["expected ';' before 'glEnd'", "'glEnd' öncesinde ';' eksik", "bir önceki satırın sonuna ';'"],
    ["expected ';' before '}' token", "'}' öncesinde ';' eksik", "bir önceki satırın sonuna ';'"],
    ["expected '}'", "'}' eksik", "her açılan parantezin kapandığını"],
    ["expected expression", "değer yazılmamış", "int a = 5;"],
    ["expected expression before ';' token", "değer yazılmamış", "int a = 5;"],
    ["extraneous closing brace ('}')", "Fazladan bir '}' var", "silin"],
    ["'GL/glaux2.h' file not found", "'GL/glaux2.h' bulunamadı", "bu IDE'de bulunan kütüphaneler"],
    ["'GL/glew.h' file not found", "'GL/glew.h' kütüphanesi bu IDE'de yok", "glad/gl.h"],
    ["GL/glew.h: No such file or directory", "GL/glew.h kütüphanesi bu IDE'de yok", "glad/gl.h"],
    ["too few arguments to function call, expected 2, have 1", "2 değer bekliyor, 1 verilmiş", "eksik değerleri"],
    ["too many arguments to function call, expected 0, have 1", "0 değer bekliyor, 1 verilmiş", "fazla değerleri"],
    ["too few arguments to function 'f'", "'f' komutuna eksik değer", "eksik değerleri"],
    ["redefinition of 'ciz'", "'ciz' iki kez tanımlanmış", "birini silin"],
    ["conflicting types for 'ciz'; have 'int(void)'", "'ciz' farklı yerlerde farklı biçimde", "aynı olmasını"],
    ["unused variable 'a' [-Wunused-variable]", "'a' oluşturulmuş ama hiç kullanılmamış", "silebilirsiniz"],
    ["variable 'n' is uninitialized when used here", "'n' içine değer konmadan", "int n = 0;"],
    ["non-void function does not return a value [-Wreturn-type]", "sonuç döndürmeli ama return", "return 0;"],
    ["control reaches end of non-void function [-Wreturn-type]", "sonuç döndürmeli ama return", "return 0;"],
    ["format specifies type 'int' but the argument has type 'double'", "'int' bekliyor ama verilen değer 'double'", "%f"],
    ["undefined reference to `oglide_yok'", "`oglide_yok' komutunun içi bulunamadı", "gövdesini yazın"],
    ["undefined symbol: oglide_yok", "oglide_yok komutunun içi bulunamadı", "gövdesini yazın"],
    ["ld returned 1 exit status", "Program parçaları birleştirilemedi", "yukarıdaki hataları"],
  ])("%s", (msg, what, fix) => {
    const e = explain(msg, web);
    expect(e?.text).toContain(what);
    expect(e?.fix).toContain(fix);
  });

  it("teknik ayrıntıyı ([-W…] bayrağı) göstermez", () => {
    expect(translateMessage("unused variable 'a' [-Wunused-variable]", web)).not.toContain("-W");
  });

  it("düzeltme önerisi parantez içinde gelir", () => {
    expect(translateMessage("expected ';' after expression", web)).toBe(
      "Satırın sonunda ';' eksik (Düzeltmek için: komutun sonuna ';' ekleyin)",
    );
  });

  it("öneri gerektirmeyen bilgi iletisinde parantez yok", () => {
    expect(translateMessage("each undeclared identifier is reported only once for each function it appears in", web))
      .toBe("Aynı tanınmayan ad, bir fonksiyonda yalnızca bir kez bildirilir");
  });

  it("bilinmeyen ileti için null döner (özgün ileti gösterilir)", () => {
    expect(translateMessage("something completely new", web)).toBeNull();
  });

  it("yerel modda 'tarayıcı sürümünde yok' denmez", () => {
    expect(explain("call to undeclared function 'glFooBar'", { web: false })?.fix).not.toContain("tarayıcı");
  });
});

describe("describeTurkish (editörde üzerine gelince)", () => {
  it("açıklama + düzeltme, altında derleyicinin özgün iletisi", () => {
    expect(describeTurkish("expected expression", web)).toBe(
      "Burada bir değer yazılmamış (Düzeltmek için: eksik değeri yazın, ör. int a = ; yerine int a = 5;)\n"
        + "Derleyicinin özgün iletisi: expected expression",
    );
  });
  it("çeviri yoksa özgün ileti olduğu gibi", () => {
    expect(describeTurkish("xyz", web)).toBe("xyz");
  });
});
