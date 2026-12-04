/* DERS 4 — Ölçekleme (glScalef) ve matris yığını (glPushMatrix / glPopMatrix)
 * glPushMatrix o anki dönüşümü bir kenara kaydeder, glPopMatrix geri getirir.
 * Böylece "gövdeye göre kol", "kola göre el" gibi birbirine bağlı parçalar çizilir;
 * bir parçanın dönüşümü diğerlerini bozmaz. */
#include <GL/freeglut.h>

/* Orijin merkezli 1x1 kare; glScalef ile istenen boyuta getirilir. */
static void birim_kare(void)
{
    glBegin(GL_QUADS);
        glVertex2f(-0.5f, -0.5f);
        glVertex2f( 0.5f, -0.5f);
        glVertex2f( 0.5f,  0.5f);
        glVertex2f(-0.5f,  0.5f);
    glEnd();
}

static void kol(float yon)   /* yon: +1 sağ kol, -1 sol kol */
{
    glPushMatrix();                          /* gövdenin dönüşümünü sakla */
        glTranslatef(yon * 2.2f, 1.2f, 0.0f);    /* omuza git */
        glRotatef(yon * -30.0f, 0.0f, 0.0f, 1.0f); /* kolu aşağı doğru eğ */
        glTranslatef(yon * 1.2f, 0.0f, 0.0f);    /* kolun ortasına git */
        glPushMatrix();
            glScalef(2.4f, 0.6f, 1.0f);          /* ölçek yalnız bu karede kalsın diye ayrı Push */
            glColor3f(0.9f, 0.6f, 0.2f);
            birim_kare();
        glPopMatrix();
        glTranslatef(yon * 1.5f, 0.0f, 0.0f);    /* kolun ucu: el (kolun dönüşümünü miras alır) */
        glScalef(0.7f, 0.7f, 1.0f);
        glColor3f(1.0f, 0.85f, 0.6f);
        birim_kare();
    glPopMatrix();                           /* gövdeye geri dön: sonraki parça etkilenmez */
}

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();

    /* Gövde: birim kareyi 3.5 x 4 boyutuna ölçekle (ortada). */
    glPushMatrix();
        glScalef(3.5f, 4.0f, 1.0f);
        glColor3f(0.3f, 0.5f, 0.9f);
        birim_kare();
    glPopMatrix();

    /* Baş: gövdenin üstünde. */
    glPushMatrix();
        glTranslatef(0.0f, 3.0f, 0.0f);
        glScalef(1.6f, 1.6f, 1.0f);
        glColor3f(0.8f, 0.85f, 0.9f);
        birim_kare();
    glPopMatrix();

    kol(+1.0f);
    kol(-1.0f);

    /* Bacaklar: aynı kareyi iki kez, farklı yerlere. */
    for (int i = -1; i <= 1; i += 2) {
        glPushMatrix();
            glTranslatef((float)i * 0.9f, -3.6f, 0.0f);
            glScalef(0.8f, 3.2f, 1.0f);
            glColor3f(0.25f, 0.4f, 0.75f);
            birim_kare();
        glPopMatrix();
    }

    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Ders 4: Ölçekleme ve matris yığını");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(-10.0, 10.0, -7.5, 7.5);
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
