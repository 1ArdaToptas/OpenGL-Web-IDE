/* Doku kaplama (Legacy OpenGL + FreeGLUT): kodla üretilen dama dokusu, glTexEnv kipleri ve mipmap.
 * Dosya gerekmez: dokular programın içinde bir dizi olarak üretilir. */
#include <GL/freeglut.h>

#define DAMA 40   /* 40x40: 2'nin kuvveti olmayan (NPOT) boyut da çalışır (OpenGL 2.0+) */
#define HALKA 64
#define ZEMIN 64

static GLubyte dama[DAMA][DAMA][3];           /* RGB */
static GLubyte halka[HALKA][HALKA][4];        /* RGBA: ortası opak turuncu daire, dışı saydam */
static GLubyte zemin[ZEMIN][ZEMIN][3];        /* RGB: mipmap'li zemin */
static GLuint dokular[4];

static void dokulari_uret(void)
{
    int i, j;
    for (i = 0; i < DAMA; i++)            /* i = satır (t), j = sütun (s); 8x8 karelik dama */
        for (j = 0; j < DAMA; j++) {
            int acik = ((i / 8) + (j / 8)) % 2 == 0;
            dama[i][j][0] = acik ? 240 : 30;
            dama[i][j][1] = acik ? 240 : 90;
            dama[i][j][2] = acik ? 240 : 200;
        }
    for (i = 0; i < HALKA; i++)
        for (j = 0; j < HALKA; j++) {
            int dx = j - HALKA / 2, dy = i - HALKA / 2;
            int icinde = dx * dx + dy * dy < 20 * 20;
            halka[i][j][0] = 255;
            halka[i][j][1] = 140;
            halka[i][j][2] = 0;
            halka[i][j][3] = icinde ? 255 : 0;
        }
    for (i = 0; i < ZEMIN; i++)
        for (j = 0; j < ZEMIN; j++) {
            GLubyte c = ((i / 8) + (j / 8)) % 2 ? 60 : 220;
            zemin[i][j][0] = c;
            zemin[i][j][1] = c;
            zemin[i][j][2] = c;
        }
}

static void dokulari_yukle(void)
{
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);    /* satırlar bayt bayt bitişik (RGB satırı 4'ün katı olmayabilir) */
    glGenTextures(4, dokular);

    /* 0: dama — tek düzey; mipmap olmadığı için küçültme süzgeci GL_NEAREST olmalı */
    glBindTexture(GL_TEXTURE_2D, dokular[0]);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, DAMA, DAMA, 0, GL_RGB, GL_UNSIGNED_BYTE, dama);

    /* 1: halka (RGBA) — GL_DECAL ile saydam yerlerde çokgenin kendi rengi görünür */
    glBindTexture(GL_TEXTURE_2D, dokular[1]);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, HALKA, HALKA, 0, GL_RGBA, GL_UNSIGNED_BYTE, halka);

    /* 2: zemin — gluBuild2DMipmaps tüm küçük düzeyleri üretir; tekrar eden (GL_REPEAT) uzak zemin */
    glBindTexture(GL_TEXTURE_2D, dokular[2]);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    gluBuild2DMipmaps(GL_TEXTURE_2D, GL_RGB, ZEMIN, ZEMIN, GL_RGB, GL_UNSIGNED_BYTE, zemin);

    /* 3: sık yapılan hata — süzgeç verilmedi (varsayılan GL_NEAREST_MIPMAP_LINEAR) ama mipmap yok:
     * doku "eksik" sayılır ve OpenGL dokuyu kapalı tutar; kare kendi rengiyle (sarı) çizilir. */
    glBindTexture(GL_TEXTURE_2D, dokular[3]);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, DAMA, DAMA, 0, GL_RGB, GL_UNSIGNED_BYTE, dama);
}

static void kare(float x1, float y1, float x2, float y2, float s, float t)
{
    glBegin(GL_QUADS);
        glTexCoord2f(0.0f, 0.0f); glVertex2f(x1, y1);
        glTexCoord2f(s, 0.0f);    glVertex2f(x2, y1);
        glTexCoord2f(s, t);       glVertex2f(x2, y2);
        glTexCoord2f(0.0f, t);    glVertex2f(x1, y2);
    glEnd();
}

static void yazi(float x, float y, const char *metin)
{
    glRasterPos2f(x, y);
    glutBitmapString(GLUT_BITMAP_HELVETICA_12, (const unsigned char *)metin);
}

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glEnable(GL_TEXTURE_2D);

    /* Solda GL_MODULATE: doku rengi x çokgen rengi (pembe ton) */
    glBindTexture(GL_TEXTURE_2D, dokular[0]);
    glTexEnvi(GL_TEXTURE_ENV, GL_TEXTURE_ENV_MODE, GL_MODULATE);
    glColor3f(1.0f, 0.5f, 0.5f);
    kare(-0.95f, -0.35f, -0.35f, 0.35f, 1.0f, 1.0f);

    /* Ortada GL_REPLACE: yalnız doku rengi */
    glTexEnvi(GL_TEXTURE_ENV, GL_TEXTURE_ENV_MODE, GL_REPLACE);
    kare(-0.3f, -0.35f, 0.3f, 0.35f, 1.0f, 1.0f);

    /* Sağda GL_DECAL: opak yerde doku, saydam yerde çokgenin yeşili */
    glBindTexture(GL_TEXTURE_2D, dokular[1]);
    glTexEnvi(GL_TEXTURE_ENV, GL_TEXTURE_ENV_MODE, GL_DECAL);
    glColor3f(0.2f, 0.8f, 0.3f);
    kare(0.35f, -0.35f, 0.95f, 0.35f, 1.0f, 1.0f);

    /* Altta mipmap'li zemin: doku 256 kez tekrar eder; her ekran pikseline ~20 doku pikseli düşer, OpenGL küçük
     * mipmap düzeylerini kullanır ve dama karışıp düz griye döner (mipmap'siz GL_NEAREST'te titreşen gürültü olurdu) */
    glBindTexture(GL_TEXTURE_2D, dokular[2]);
    glTexEnvi(GL_TEXTURE_ENV, GL_TEXTURE_ENV_MODE, GL_MODULATE);
    glColor3f(1.0f, 1.0f, 1.0f);
    kare(-0.95f, -0.9f, 0.95f, -0.6f, 256.0f, 1.0f);

    /* Sağ üstte eksik doku: sarı görünür (siyah değil) */
    glBindTexture(GL_TEXTURE_2D, dokular[3]);
    glColor3f(0.9f, 0.9f, 0.2f);
    kare(0.55f, 0.55f, 0.95f, 0.9f, 1.0f, 1.0f);

    glDisable(GL_TEXTURE_2D);
    glColor3f(1.0f, 1.0f, 1.0f);
    yazi(-0.8f, 0.42f, "GL_MODULATE");
    yazi(-0.13f, 0.42f, "GL_REPLACE");
    yazi(0.55f, 0.42f, "GL_DECAL");
    yazi(0.47f, 0.93f, "eksik mipmap: doku kapali");
    yazi(-0.95f, -0.55f, "gluBuild2DMipmaps + GL_REPEAT");

    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Doku kaplama: dama, glTexEnv ve mipmap");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    dokulari_uret();
    dokulari_yukle();
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
