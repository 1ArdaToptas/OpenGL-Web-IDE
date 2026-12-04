/* DERS 3 — Öteleme (glTranslatef) ve döndürme (glRotatef)
 * Dönüşümler şekli değil, "koordinat sistemini" taşır. Sonra çizilen her şey taşınmış sistemde çizilir.
 * ÖNEMLİ: koda yazılan SON dönüşüm şekle İLK uygulanır. Bu yüzden sıra sonucu değiştirir. */
#include <GL/freeglut.h>

/* Orijinde (0,0) duran 2x2'lik kare. Dönüşümler bu kareyi başka yere/açıya götürür. */
static void kare(void)
{
    glBegin(GL_QUADS);
        glVertex2f(-1.0f, -1.0f);
        glVertex2f( 1.0f, -1.0f);
        glVertex2f( 1.0f,  1.0f);
        glVertex2f(-1.0f,  1.0f);
    glEnd();
}

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);

    /* 0) Başlangıç: dönüşüm yok — kare tam ortada (gri). */
    glLoadIdentity();                       /* matrisi sıfırla: önceki dönüşümler silinir */
    glColor3f(0.6f, 0.6f, 0.65f);
    kare();

    /* 1) Önce döndür, sonra ötele (koddaki sıra: Translate, Rotate)
     *    → kare kendi merkezi etrafında 45° döner, sonra sağa gider. */
    glLoadIdentity();
    glTranslatef(6.0f, 3.0f, 0.0f);         /* (x, y, z) kadar kaydır */
    glRotatef(45.0f, 0.0f, 0.0f, 1.0f);     /* z ekseni etrafında 45° (saat yönünün tersi) */
    glColor3f(0.2f, 0.8f, 0.3f);            /* yeşil */
    kare();

    /* 2) Önce ötele, sonra döndür (koddaki sıra: Rotate, Translate)
     *    → kare önce sağa gider, sonra ORİJİN etrafında 45° döner: yörüngede başka yere düşer. */
    glLoadIdentity();
    glRotatef(45.0f, 0.0f, 0.0f, 1.0f);
    glTranslatef(6.0f, 3.0f, 0.0f);
    glColor3f(0.9f, 0.3f, 0.3f);            /* kırmızı */
    kare();

    /* 3) Yalnız öteleme: sola aşağı. */
    glLoadIdentity();
    glTranslatef(-6.0f, -3.5f, 0.0f);
    glColor3f(0.3f, 0.6f, 1.0f);            /* mavi */
    kare();

    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Ders 3: Öteleme ve döndürme");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(-10.0, 10.0, -7.5, 7.5);
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
