// Derleyici iletilerinin herkesin anlayacağı Türkçe açıklaması + nasıl düzeltileceği.
// Tarayıcı modu clang, yerel mod gcc iletileri üretir; ikisinin en sık iletileri burada.
// Eşleşmeyen ileti İngilizce kalır (yanlış açıklama göstermemek için).
import { functionAdvice, headerStatus } from "../editor/libraries";

/** Tırnaklı ad: clang 'x', gcc 'x' veya ‘x’, bağlayıcı `x' */
const Q = String.raw`([\x60'‘][^'’]*['’])`;
const bare = (quoted: string) => quoted.replace(/^[\x60'‘]|['’]$/g, "");

export interface Context {
  /** Tarayıcı modu mu (taklit kütüphaneler) — yoksa yerel mod (gerçek kütüphaneler) */
  web: boolean;
}

export interface Explanation {
  /** Ne oldu (teknik terimsiz) */
  text: string;
  /** Nasıl düzeltilir; bilgi iletilerinde yok */
  fix?: string;
}

type Rule = [RegExp, (ctx: Context, hint: string | undefined, ...groups: string[]) => Explanation];

const rx = (body: string) => new RegExp(`^${body}$`);

const UNKNOWN_NAME = (n: string, hint?: string): Explanation => ({
  text: `${n} adı tanınmıyor: daha önce oluşturulmamış ya da yanlış yazılmış`,
  fix: hint ? `büyük ihtimalle ${hint} yazmak istediniz` : "adın yazımını kontrol edin; yeni bir değişkense önce tanımlayın, ör. int x = 0;",
});

const UNKNOWN_FUNCTION = (ctx: Context, n: string, hint?: string): Explanation => ({
  text: `${n} adında bir komut bulunamadı`,
  fix: hint ? `büyük ihtimalle ${hint} yazmak istediniz` : functionAdvice(bare(n), ctx.web),
});

function missingFile(ctx: Context, shown: string): Explanation {
  const info = headerStatus(bare(shown));
  if (ctx.web && info.status === "yok" && info.advice && !info.advice.startsWith("bu IDE'de bulunan")) {
    return { text: `${shown} kütüphanesi bu IDE'de yok`, fix: info.advice };
  }
  return {
    text: `${shown} bulunamadı`,
    fix: ctx.web
      ? `adını kontrol edin; kendi dosyanızsa projeye ekleyin. ${headerStatus("?").advice}`
      : "adını kontrol edin; kendi dosyanızsa projeye ekleyin",
  };
}

const RULES: Rule[] = [
  // Tanınmayan adlar ve komutlar
  [rx(`use of undeclared identifier ${Q}`), (_c, h, n) => UNKNOWN_NAME(n, h)],
  [rx(`${Q} undeclared \\(first use in this function\\)`), (_c, h, n) => UNKNOWN_NAME(n, h)],
  [rx(`${Q} undeclared here \\(not in a function\\)`), (_c, h, n) => UNKNOWN_NAME(n, h)],
  [rx(`call to undeclared function ${Q}(?:; ISO C99 and later do not support implicit function declarations)?`),
    (c, h, n) => UNKNOWN_FUNCTION(c, n, h)],
  [rx(`implicit declaration of function ${Q}(?: is invalid in C99)?`), (c, h, n) => UNKNOWN_FUNCTION(c, n, h)],
  [rx(`unknown type name ${Q}`), (_c, h, n) => ({
    text: `${n} diye bir veri türü yok`,
    fix: h ? `büyük ihtimalle ${h} yazmak istediniz` : "yazımını kontrol edin (büyük/küçük harf önemli, ör. GLint); türün bulunduğu kütüphaneyi #include ile ekleyin",
  })],
  [rx(`each undeclared identifier is reported only once for each function it appears in`),
    () => ({ text: "Aynı tanınmayan ad, bir fonksiyonda yalnızca bir kez bildirilir" })],

  // Yazım (noktalama) hataları
  [rx(`expected ${Q} after expression`), (_c, _h, t) => ({ text: `Satırın sonunda ${t} eksik`, fix: `komutun sonuna ${t} ekleyin` })],
  [rx(`expected ${Q} after return statement`), (_c, _h, t) => ({ text: `return satırının sonunda ${t} eksik`, fix: `satırın sonuna ${t} ekleyin` })],
  [rx(`expected ${Q} after top level declarator`), (_c, _h, t) => ({ text: `Tanımın sonunda ${t} eksik`, fix: `satırın sonuna ${t} ekleyin` })],
  [rx(`expected ${Q} at end of declaration`), (_c, _h, t) => ({ text: `Tanımın sonunda ${t} eksik`, fix: `satırın sonuna ${t} ekleyin` })],
  [rx(`expected ${Q} before ${Q}(?: token)?`), (_c, _h, t, b) => ({
    text: `${b} öncesinde ${t} eksik`,
    fix: `bir önceki satırın sonuna ${t} ekleyin`,
  })],
  [rx(`expected ${Q}`), (_c, _h, t) => ({
    text: `${t} eksik`,
    fix: `her açılan parantezin kapandığını kontrol edin; eksik ${t} işaretini ekleyin`,
  })],
  [rx(`expected expression(?: before ${Q}(?: token)?)?`), () => ({
    text: "Burada bir değer yazılmamış",
    fix: "eksik değeri yazın, ör. int a = ; yerine int a = 5;",
  })],
  [rx(`expected identifier or ${Q}(?: before ${Q}(?: token)?)?`), () => ({
    text: "Burada bir ad bekleniyordu ama başka bir işaret var",
    fix: "fazladan ya da yanlış yerde bir işaret olabilir; bu satırı ve bir öncekini kontrol edin",
  })],
  [rx(`extraneous closing brace \\(${Q}\\)`), (_c, _h, t) => ({ text: `Fazladan bir ${t} var`, fix: `açılmamış bu ${t} işaretini silin` })],

  // Dosyalar ve kütüphaneler
  [rx(`${Q} file not found`), (c, _h, f) => missingFile(c, f)],
  [rx(`(.+): No such file or directory`), (c, _h, f) => missingFile(c, f)],

  // Komutlara verilen değerler
  [rx(`too few arguments to function call, expected (\\d+), have (\\d+)`), (_c, _h, e, h) => ({
    text: `Komuta eksik değer verilmiş: ${e} değer bekliyor, ${h} verilmiş`,
    fix: "parantez içine eksik değerleri ekleyin",
  })],
  [rx(`too many arguments to function call, expected (\\d+), have (\\d+)`), (_c, _h, e, h) => ({
    text: `Komuta fazla değer verilmiş: ${e} değer bekliyor, ${h} verilmiş`,
    fix: "parantez içindeki fazla değerleri çıkarın",
  })],
  [rx(`too few arguments to function ${Q}`), (_c, _h, n) => ({ text: `${n} komutuna eksik değer verilmiş`, fix: "parantez içine eksik değerleri ekleyin" })],
  [rx(`too many arguments to function ${Q}`), (_c, _h, n) => ({ text: `${n} komutuna fazla değer verilmiş`, fix: "parantez içindeki fazla değerleri çıkarın" })],
  [rx(`redefinition of ${Q}`), (_c, _h, n) => ({ text: `${n} iki kez tanımlanmış`, fix: "birini silin ya da birinin adını değiştirin" })],
  [rx(`conflicting types for ${Q}(?:; have ${Q})?`), (_c, _h, n) => ({
    text: `${n} farklı yerlerde farklı biçimde tanımlanmış`,
    fix: "tanımların aynı olmasını sağlayın (dönüş türü ve parantez içindeki değerler)",
  })],
  [rx(`${Q} redeclared as different kind of symbol`), (_c, _h, n) => ({ text: `${n} adı başka bir şey için zaten kullanılıyor`, fix: "farklı bir ad seçin" })],
  [rx(`previous definition (?:of ${Q} )?(?:was|is) here`), () => ({ text: "İlk tanım burada" })],
  [rx(`format specifies type ${Q} but the argument has type ${Q}`), (_c, _h, a, b) => ({
    text: `printf'teki biçim ${a} bekliyor ama verilen değer ${b}`,
    fix: "biçimi değere uygun seçin: tam sayı için %d, ondalıklı sayı için %f",
  })],

  // Uyarılar (program yine çalışır)
  [rx(`unused variable ${Q}`), (_c, _h, n) => ({ text: `${n} oluşturulmuş ama hiç kullanılmamış; program yine çalışır`, fix: "kullanmıyorsanız silebilirsiniz" })],
  [rx(`unused parameter ${Q}`), (_c, _h, n) => ({ text: `${n} değeri alınmış ama hiç kullanılmamış; program yine çalışır`, fix: `istemiyorsanız fonksiyonun başına (void)${bare(n)}; yazabilirsiniz` })],
  [rx(`variable ${Q} is uninitialized when used here`), (_c, _h, n) => ({
    text: `${n} içine değer konmadan kullanılmış`,
    fix: `tanımlarken bir başlangıç değeri verin, ör. int ${bare(n)} = 0;`,
  })],
  [rx(`(?:non-void function does not return a value(?: in all control paths)?|control reaches end of non-void function)`), () => ({
    text: "Bu fonksiyon bir sonuç döndürmeli ama return satırı yok",
    fix: "fonksiyonun sonuna return ekleyin, ör. main için return 0;",
  })],

  // Birleştirme (bağlama)
  [rx(`undefined reference to ${Q}`), (c, _h, n) => linkMissing(c, n)],
  [rx(`undefined symbol: (.+)`), (c, _h, n) => linkMissing(c, n)],
  [rx(`(?:ld returned (\\d+) exit status|linker command failed with exit code (\\d+).*)`), () => ({
    text: "Program parçaları birleştirilemedi",
    fix: "yukarıdaki hataları düzeltin",
  })],
];

function linkMissing(ctx: Context, n: string): Explanation {
  return {
    text: `${n} komutunun içi bulunamadı: adı yazılmış ama ne yapacağı hiçbir yerde yazılmamış`,
    fix: `kendi fonksiyonunuzsa gövdesini yazın ({ ... } kısmı); ${functionAdvice(bare(n), ctx.web)}`,
  };
}

const FLAG = /\s*\[-W[^\]]+\]$/;
const HINT = new RegExp(`; did you mean ${Q}\\?$`);

/** İletinin açıklaması; tanınmayan iletide null. */
export function explain(message: string, ctx: Context = { web: true }): Explanation | null {
  let core = message.trim().replace(FLAG, "");
  const hint = core.match(HINT)?.[1];
  if (hint) core = core.replace(HINT, "");
  for (const [re, make] of RULES) {
    const m = core.match(re);
    if (m) return make(ctx, hint, ...m.slice(1).filter((g) => g !== undefined));
  }
  return null;
}

/** Tek satır: açıklama (Düzeltmek için: …). */
export function translateMessage(message: string, ctx: Context = { web: true }): string | null {
  const e = explain(message, ctx);
  if (!e) return null;
  return e.fix ? `${e.text} (Düzeltmek için: ${e.fix})` : e.text;
}

/** Editörde üzerine gelince: açıklama + alt satırda derleyicinin özgün iletisi. */
export function describeTurkish(message: string, ctx: Context = { web: true }): string {
  const tr = translateMessage(message, ctx);
  return tr ? `${tr}\nDerleyicinin özgün iletisi: ${message}` : message;
}
