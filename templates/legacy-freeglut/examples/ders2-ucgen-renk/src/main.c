/* DERS 2 — Üçgen ve renkler
 * glColor3f(kırmızı, yeşil, mavi): her bileşen 0.0 (yok) ile 1.0 (tam) arası.
 * Renk bir "durum"dur: değiştirene kadar sonraki bütün köşeler o rengi alır. */
#include <GL/freeglut.h>

/* Aynı üçgeni verilen yere çizer: üç köşe, üç farklı renk. */
static void renkli_ucgen(float x)
{
    glBegin(GL_TRIANGLES);
        glColor3f(1.0f, 0.0f, 0.0f); glVertex2f(x - 4.0f, -3.5f);   /* sol alt: kırmızı */
        glColor3f(0.0f, 1.0f, 0.0f); glVertex2f(x + 4.0f, -3.5f);   /* sağ alt: yeşil */
        glColor3f(0.0f, 0.0f, 1.0f); glVertex2f(x,          4.5f);  /* tepe: mavi */
    glEnd();
}

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);

    /* GL_SMOOTH (varsayılan): renkler köşeden köşeye karışır — ortada gri/karışık bir ton çıkar. */
    glShadeModel(GL_SMOOTH);
    renkli_ucgen(0.0f);

    /* GL_FLAT: üçgenin tamamı tek renk olur — OpenGL son köşenin rengini kullanır (burada mavi). */
    glShadeModel(GL_FLAT);
    glPushMatrix();
    glTranslatef(7.0f, 2.0f, 0.0f);   /* küçük kopyayı sağ üste taşı */
    glScalef(0.35f, 0.35f, 1.0f);     /* ve küçült (Ders 3–4'te ayrıntılı) */
    renkli_ucgen(0.0f);
    glPopMatrix();

    /* Tek renk dolu üçgen: rengi bir kez ver, üç köşe de onu alır. */
    glColor3f(1.0f, 0.6f, 0.1f);      /* turuncu */
    glBegin(GL_TRIANGLES);
        glVertex2f(-9.0f, 3.0f);
        glVertex2f(-6.0f, 3.0f);
        glVertex2f(-7.5f, 6.0f);
    glEnd();

    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Ders 2: Üçgen ve renkler");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(-10.0, 10.0, -7.5, 7.5);
    glMatrixMode(GL_MODELVIEW);
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
