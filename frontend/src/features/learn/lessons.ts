// Öğrenme yolu: 8 ders, kolaydan zora. Her ders templates/legacy-freeglut/examples/<example> altındaki bir örnek
// projedir (kod + Türkçe yorumlar orada); burada yalnız ders kartındaki bilgiler var.
// Konular, kullanıcının ders arşivindeki (ZIP) örneklerin sırasını izler: noktalar/çizgiler → üçgen → dönüşüm →
// matris yığını (robot) → 3B ve kamera (gezegen) → ışık/malzeme → display list → etkileşim.

export interface Lesson {
  order: number;
  /** Örnek proje kimliği; ders projesi bu adla oluşturulur */
  example: string;
  title: string;
  summary: string;
  topic: string;
  difficulty: "Kolay" | "Orta" | "Zor";
  /** Bu örnekte ne öğreneceksin? */
  learn: string;
  functions: string[];
  /** Beklenen görüntü */
  expected: string;
  /** Dikkat edilmesi gereken nokta */
  tip: string;
}

export const LESSONS: Lesson[] = [
  {
    order: 1,
    example: "ders1-nokta-cizgi",
    title: "Nokta ve çizgi",
    summary: "OpenGL'de her şeyin yapı taşı: köşeler ve onları birleştirme kipleri.",
    topic: "glBegin / glEnd kipleri",
    difficulty: "Kolay",
    learn: "glBegin'e verilen kipin (GL_POINTS, GL_LINES, GL_LINE_STRIP, GL_LINE_LOOP) aynı köşeleri nasıl farklı birleştirdiğini; nokta ve çizgi kalınlığını.",
    functions: ["glBegin", "glEnd", "glVertex2f", "glColor3f", "glPointSize", "glLineWidth", "gluOrtho2D"],
    expected: "Koyu zeminde: sol üstte üç sarı nokta, sağ üstte iki mavi çizgi, solda yeşil zikzak, sağda pembe dikdörtgen çerçeve ve ortadan geçen kalın beyaz çizgi.",
    tip: "Renk bir durumdur: glColor3f'i değiştirene kadar sonraki bütün köşeler o rengi alır. glFlush'ı unutursan tek tamponlu pencerede hiçbir şey görünmeyebilir.",
  },
  {
    order: 2,
    example: "ders2-ucgen-renk",
    title: "Üçgen ve renkler",
    summary: "Dolu üçgen, köşe başına renk ve gölgeleme modları.",
    topic: "Renk ve gölgeleme",
    difficulty: "Kolay",
    learn: "Köşe başına renk vermeyi ve GL_SMOOTH (renkler karışır) ile GL_FLAT (tek renk) arasındaki farkı.",
    functions: ["GL_TRIANGLES", "glColor3f", "glShadeModel", "glPushMatrix", "glPopMatrix"],
    expected: "Ortada kırmızı-yeşil-mavi köşeleri yumuşakça karışan büyük üçgen; sağ üstte aynı üçgenin tek renk (mavi) küçük kopyası; sol üstte turuncu küçük üçgen.",
    tip: "GL_FLAT'ta OpenGL üçgenin SON köşesinin rengini kullanır. Köşelerin sırasını değiştirip farkı gözle.",
  },
  {
    order: 3,
    example: "ders3-oteleme-dondurme",
    title: "Öteleme ve döndürme",
    summary: "glTranslatef ve glRotatef; dönüşüm sırası neden önemli?",
    topic: "Dönüşümler",
    difficulty: "Orta",
    learn: "Dönüşümlerin şekli değil koordinat sistemini taşıdığını ve koda yazılan son dönüşümün şekle ilk uygulandığını.",
    functions: ["glTranslatef", "glRotatef", "glLoadIdentity", "glMatrixMode", "GL_QUADS"],
    expected: "Ortada gri kare; sağ üstte kendi merkezi etrafında 45° dönmüş yeşil kare; orijin etrafında dönüp başka yere düşmüş kırmızı kare; sol altta mavi kare.",
    tip: "Yeşil ve kırmızı karede aynı iki komut var, yalnız sıraları farklı. glLoadIdentity çağırmazsan dönüşümler birikir.",
  },
  {
    order: 4,
    example: "ders4-olcek-yigin",
    title: "Ölçekleme ve matris yığını",
    summary: "glScalef ve glPushMatrix/glPopMatrix ile parçalı bir robot.",
    topic: "Matris yığını",
    difficulty: "Orta",
    learn: "Bir parçanın dönüşümünü diğerlerini bozmadan uygulamayı: glPushMatrix kaydet, çiz, glPopMatrix geri dön.",
    functions: ["glScalef", "glPushMatrix", "glPopMatrix", "glTranslatef", "glRotatef"],
    expected: "Mavi gövdeli, gri başlı, iki yana aşağı eğik turuncu kollu ve iki bacaklı basit bir robot.",
    tip: "Her glPushMatrix'in bir glPopMatrix'i olmalı. Ölçeği yalnız bir kareye uygulamak için onu ayrı bir Push/Pop arasına al.",
  },
  {
    order: 5,
    example: "ders5-kamera-3b",
    title: "3B şekiller ve kamera",
    summary: "Perspektif, gluLookAt ile kamera, derinlik testi ve hazır şekiller.",
    topic: "3B ve kamera",
    difficulty: "Orta",
    learn: "İzdüşüm (GL_PROJECTION) ile kamera/nesne (GL_MODELVIEW) matrislerinin ayrımını, gluLookAt ile kamerayı yerleştirmeyi ve derinlik testini.",
    functions: ["gluPerspective", "gluLookAt", "glEnable(GL_DEPTH_TEST)", "glutSolidCube", "glutWireSphere", "glutWireTorus"],
    expected: "Yukarıdan-yandan bakılan sahne: kırmızı/yeşil/mavi eksenler, ortada turuncu dolu küp, onu saran tel kafes küre ve arkada yatık mavi tel simit.",
    tip: "GLUT_DEPTH istemeden ve glClear'a GL_DEPTH_BUFFER_BIT eklemeden derinlik testi düzgün çalışmaz. gluLookAt'ın göz noktasını değiştirip kamerayı gezdir.",
  },
  {
    order: 6,
    example: "isik-malzeme",
    title: "Işıklandırma ve malzeme",
    summary: "glLight ve glMaterial ile ışıklı, parlak 3B nesneler.",
    topic: "Işık ve malzeme",
    difficulty: "Zor",
    learn: "Işık açıkken rengi glColor'ın değil ışık + malzemenin belirlediğini; dağınık, parlama (speküler) ve parlaklık değerlerinin etkisini.",
    functions: ["glEnable(GL_LIGHTING)", "glLightfv", "glMaterialfv", "glMaterialf", "glutSolidSphere", "glutSolidTorus"],
    expected: "Ortada sağ üstünde beyaz parlama noktası olan kırmızı küre, solda mavi simit, sağda ışıksız sarı tel kafes küp.",
    tip: "Işığın konumunu kameradan (gluLookAt) SONRA verirsen ışık sahneye sabitlenir. GL_SHININESS değerini 5 ile 120 arasında deneyip parlamayı izle.",
  },
  {
    order: 7,
    example: "ders7-display-list",
    title: "Display list",
    summary: "Komutları bir kez kaydedip tekrar tekrar çağırmak.",
    topic: "Display list",
    difficulty: "Orta",
    learn: "glNewList/glEndList ile bir şekli kaydetmeyi, glCallList ile farklı yer, boyut ve renkte tekrar çizmeyi.",
    functions: ["glGenLists", "glNewList", "glEndList", "glCallList", "GL_COMPILE"],
    expected: "Koyu zeminde farklı boyut ve yeşil tonlarında beş ağaç (kahverengi gövde, üçgen yaprak).",
    tip: "Listeyi pencere oluşturulduktan sonra kaydet. Listede rengi vermezsen, glCallList'ten önceki glColor kullanılır — bu örnekteki yeşil tonları böyle değişiyor.",
  },
  {
    order: 8,
    example: "ders8-klavye-fare-animasyon",
    title: "Klavye, fare ve animasyon",
    summary: "Zamanlayıcıyla animasyon, tuşlar ve fare tıklaması.",
    topic: "Etkileşim ve animasyon",
    difficulty: "Zor",
    learn: "GLUT'un olay tabanlı yapısını: glutTimerFunc ile animasyon, glutKeyboardFunc/glutSpecialFunc ile tuşlar, glutMouseFunc ile tıklama ve çift tampon.",
    functions: ["glutTimerFunc", "glutPostRedisplay", "glutKeyboardFunc", "glutSpecialFunc", "glutMouseFunc", "glutSwapBuffers"],
    expected: "Ortada dönen turuncu kare. Boşluk durdurur, + / - hızlandırır, oklar taşır, tıklama rengini değiştirir; terminalde her tuş yazılır.",
    tip: "Tuşların gelmesi için önce görüntüye tıkla (odak). Animasyonda GLUT_DOUBLE + glutSwapBuffers kullan; tek tamponda titreme olur.",
  },
];
