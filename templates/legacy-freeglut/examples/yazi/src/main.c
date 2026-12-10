/* Ekrana yazı: bitmap ve vektör (stroke) yazı tipleri — Legacy OpenGL + FreeGLUT.
 * Bitmap yazı piksel piksel çizilir: glRasterPos ile konum verilir, boyutu sabittir (ölçeklenmez/dönmez).
 * Vektör yazı çizgilerden oluşur: glTranslatef/glScalef/glRotatef ile istenen boyuta ve açıya getirilir.
 * Not: GLUT yazı tiplerinde Türkçe ş, ğ, ı, İ yok; metinleri ASCII yazın. */
#include <GL/freeglut.h>
#include <stdio.h>

#define GENISLIK 640
#define YUKSEKLIK 360

static int skor = 1250;

/* (x, y) piksel konumuna bitmap yazı; '\n' alt satıra geçer */
static void yaz(void *font, float x, float y, const char *metin)
{
    glRasterPos2f(x, y);
    glutBitmapString(font, (const unsigned char *)metin);
}

static void display(void)
{
    char satir[64];
    const char *p;
    const char *alt = "Ortalanmis metin: glutBitmapLength";

    glClear(GL_COLOR_BUFFER_BIT);
    /* 1 birim = 1 piksel, (0,0) sol alt köşe */
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(0, GENISLIK, 0, YUKSEKLIK);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();

    glColor3f(1.0f, 0.85f, 0.2f); /* renk glRasterPos'tan ÖNCE verilmeli */
    yaz(GLUT_BITMAP_TIMES_ROMAN_24, 20, 320, "OpenGL ile yazi");

    glColor3f(1.0f, 1.0f, 1.0f);
    snprintf(satir, sizeof satir, "Skor: %d", skor);
    yaz(GLUT_BITMAP_HELVETICA_18, 20, 288, satir);
    yaz(GLUT_BITMAP_HELVETICA_12, 20, 264, "Helvetica 12");
    yaz(GLUT_BITMAP_HELVETICA_10, 20, 246, "Helvetica 10: kucuk etiketler");
    yaz(GLUT_BITMAP_TIMES_ROMAN_10, 20, 230, "Times Roman 10");
    yaz(GLUT_BITMAP_8_BY_13, 20, 208, "8x13 sabit genislik\nikinci satir");
    yaz(GLUT_BITMAP_9_BY_15, 20, 160, "9x15: 0123456789 !?#%");

    /* Karakter karakter: her glutBitmapCharacter konumu bir harf ilerletir */
    glColor3f(0.5f, 1.0f, 0.5f);
    glRasterPos2i(20, 130);
    for (p = "glutBitmapCharacter"; *p; p++)
        glutBitmapCharacter(GLUT_BITMAP_HELVETICA_12, *p);

    /* Yatayda ortala: metnin piksel genişliği */
    glColor3f(1.0f, 0.6f, 0.6f);
    yaz(GLUT_BITMAP_HELVETICA_12, (GENISLIK - glutBitmapLength(GLUT_BITMAP_HELVETICA_12, (const unsigned char *)alt)) / 2.0f, 20, alt);

    /* Vektör yazı: yazı tipi birimi ~120 = bir satır; 0.25 ile ~30 piksel */
    glColor3f(0.4f, 0.8f, 1.0f);
    glPushMatrix();
    glTranslatef(330.0f, 260.0f, 0.0f);
    glScalef(0.25f, 0.25f, 1.0f);
    glutStrokeString(GLUT_STROKE_ROMAN, (const unsigned char *)"Stroke");
    glPopMatrix();

    glColor3f(1.0f, 0.5f, 1.0f);
    glPushMatrix();
    glTranslatef(330.0f, 150.0f, 0.0f);
    glRotatef(15.0f, 0.0f, 0.0f, 1.0f);
    glScalef(0.18f, 0.18f, 1.0f);
    glutStrokeString(GLUT_STROKE_MONO_ROMAN, (const unsigned char *)"Mono 42");
    glPopMatrix();

    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(GENISLIK, YUKSEKLIK);
    glutCreateWindow("Yazi");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
