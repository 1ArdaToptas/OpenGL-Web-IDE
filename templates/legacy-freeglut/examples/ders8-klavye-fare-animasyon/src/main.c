/* DERS 8 — Klavye, fare ve animasyon
 * GLUT olay tabanlıdır: sen "şu olunca şunu çağır" dersin (geri çağırma = callback), döngüyü GLUT yürütür.
 *   glutTimerFunc   → belirli süre sonra çağır (animasyonun kalbi)
 *   glutKeyboardFunc→ harf/rakam tuşları      glutSpecialFunc → ok ve F tuşları
 *   glutMouseFunc   → fare tıklaması
 * Kontroller: boşluk = dur/devam, + / - = hız, oklar = kareyi taşı, tık = renk değiştir, Esc = çık. */
#include <GL/freeglut.h>
#include <stdio.h>
#include <stdlib.h>

static float aci = 0.0f;       /* karenin dönüş açısı (derece) */
static float hiz = 2.0f;       /* her karede eklenecek açı */
static int duraklat = 0;
static float x = 0.0f, y = 0.0f;
static int renk = 0;
static const float RENKLER[3][3] = {{0.95f, 0.55f, 0.15f}, {0.3f, 0.8f, 0.4f}, {0.4f, 0.6f, 1.0f}};

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    glTranslatef(x, y, 0.0f);
    glRotatef(aci, 0.0f, 0.0f, 1.0f);
    glColor3fv(RENKLER[renk]);
    glBegin(GL_QUADS);
        glVertex2f(-2.0f, -2.0f); glVertex2f(2.0f, -2.0f);
        glVertex2f( 2.0f,  2.0f); glVertex2f(-2.0f, 2.0f);
    glEnd();
    glutSwapBuffers();         /* çift tampon: arkada çizilen kare tek seferde gösterilir (titreme olmaz) */
}

/* Her 16 ms'de bir (~60 kare/sn) çağrılır; açıyı artırıp yeniden çizim ister, sonra kendini tekrar kurar. */
static void zamanlayici(int deger)
{
    (void)deger;
    if (glutGetWindow() == 0) return;   /* pencere kapandıysa dur */
    if (!duraklat) {
        aci += hiz;
        if (aci >= 360.0f) aci -= 360.0f;
        glutPostRedisplay();            /* "bir sonraki fırsatta display'i çağır" */
    }
    glutTimerFunc(16, zamanlayici, 0);
}

static void klavye(unsigned char tus, int fx, int fy)
{
    (void)fx; (void)fy;                 /* fare konumu bu örnekte kullanılmıyor */
    if (tus == ' ') duraklat = !duraklat;
    else if (tus == '+') hiz += 1.0f;
    else if (tus == '-' && hiz > 0.0f) hiz -= 1.0f;
    else if (tus == 27) exit(0);        /* 27 = Esc */
    printf("tuş '%c' → hız %.0f%s\n", tus == 27 ? '?' : tus, hiz, duraklat ? " (duraklatıldı)" : "");
    glutPostRedisplay();
}

static void ozel_tus(int tus, int fx, int fy)
{
    (void)fx; (void)fy;
    if (tus == GLUT_KEY_LEFT) x -= 0.5f;
    else if (tus == GLUT_KEY_RIGHT) x += 0.5f;
    else if (tus == GLUT_KEY_UP) y += 0.5f;
    else if (tus == GLUT_KEY_DOWN) y -= 0.5f;
    glutPostRedisplay();
}

static void fare(int dugme, int durum, int fx, int fy)
{
    if (dugme == GLUT_LEFT_BUTTON && durum == GLUT_DOWN) {
        renk = (renk + 1) % 3;
        printf("tıklama (%d, %d) → renk %d\n", fx, fy, renk);
        glutPostRedisplay();
    }
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB);   /* animasyonda çift tampon kullan */
    glutInitWindowSize(800, 600);
    glutCreateWindow("Ders 8: Klavye, fare ve animasyon");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(-10.0, 10.0, -7.5, 7.5);
    printf("Boşluk: dur/devam  +/-: hız  oklar: taşı  tık: renk  Esc: çık\n");
    glutDisplayFunc(display);
    glutKeyboardFunc(klavye);
    glutSpecialFunc(ozel_tus);
    glutMouseFunc(fare);
    glutTimerFunc(16, zamanlayici, 0);
    glutMainLoop();
    return 0;
}
