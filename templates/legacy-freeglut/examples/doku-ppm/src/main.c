/* Dosyadan doku (Legacy OpenGL + FreeGLUT): src/doku.ppm (ikili P6 PPM) okunur ve kareye kaplanır.
 * PPM en basit resim biçimidir: "P6", genişlik, yükseklik, en büyük değer, sonra satır satır RGB baytları. */
#include <GL/freeglut.h>
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>

#ifndef GL_CLAMP_TO_EDGE
#define GL_CLAMP_TO_EDGE 0x812F   /* OpenGL 1.2; Windows'un gl.h'ı 1.1 olduğundan tanımlı değil */
#endif

static GLuint doku;

/* Başlıktaki bir sayıyı okur; aradaki boşlukları ve '#' ile başlayan yorum satırlarını atlar. */
static int sayi_oku(FILE *f)
{
    int c, deger;
    do {
        c = fgetc(f);
        if (c == '#')
            while (c != '\n' && c != EOF) c = fgetc(f);
    } while (c != EOF && isspace(c));
    if (c == EOF) return -1;
    ungetc(c, f);
    return fscanf(f, "%d", &deger) == 1 ? deger : -1;
}

/* İkili PPM okur. OpenGL'de 0. satır resmin ALTI, PPM'de ÜSTÜdür: satırlar ters sırayla yerleştirilir. */
static unsigned char *ppm_oku(const char *yol, int *genislik, int *yukseklik)
{
    FILE *f = fopen(yol, "rb");               /* "rb": ikili kip — Windows'ta "r" baytları bozar */
    unsigned char *veri = NULL;
    int w, h, en_buyuk, y;
    if (!f) {
        fprintf(stderr, "%s açılamadı\n", yol);
        return NULL;
    }
    if (fgetc(f) != 'P' || fgetc(f) != '6') {
        fprintf(stderr, "%s bir P6 PPM değil\n", yol);
        fclose(f);
        return NULL;
    }
    w = sayi_oku(f);
    h = sayi_oku(f);
    en_buyuk = sayi_oku(f);
    fgetc(f);                                  /* başlıktan sonraki tek boşluk karakteri */
    if (w <= 0 || h <= 0 || en_buyuk != 255) {
        fprintf(stderr, "%s: desteklenmeyen başlık\n", yol);
        fclose(f);
        return NULL;
    }
    veri = malloc((size_t)w * h * 3);
    for (y = h - 1; veri && y >= 0; y--) {
        if (fread(veri + (size_t)y * w * 3, 1, (size_t)w * 3, f) != (size_t)w * 3) {
            fprintf(stderr, "%s: veri eksik\n", yol);
            free(veri);
            veri = NULL;
        }
    }
    fclose(f);
    *genislik = w;
    *yukseklik = h;
    return veri;
}

static void doku_yukle(void)
{
    int w, h;
    unsigned char *resim = ppm_oku("src/doku.ppm", &w, &h);
    if (!resim) exit(1);
    printf("doku.ppm: %dx%d\n", w, h);

    glGenTextures(1, &doku);
    glBindTexture(GL_TEXTURE_2D, doku);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    /* 30 piksellik RGB satırı 90 bayt: 4'ün katı değil. Varsayılan hizalama (4) ile resim kayardı. */
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, w, h, 0, GL_RGB, GL_UNSIGNED_BYTE, resim);
    free(resim);                               /* OpenGL kendi kopyasını aldı */
}

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glEnable(GL_TEXTURE_2D);
    glTexEnvi(GL_TEXTURE_ENV, GL_TEXTURE_ENV_MODE, GL_REPLACE);
    glBindTexture(GL_TEXTURE_2D, doku);
    glBegin(GL_QUADS);
        glTexCoord2f(0.0f, 0.0f); glVertex2f(-0.75f, -0.75f);
        glTexCoord2f(1.0f, 0.0f); glVertex2f( 0.75f, -0.75f);
        glTexCoord2f(1.0f, 1.0f); glVertex2f( 0.75f,  0.75f);
        glTexCoord2f(0.0f, 1.0f); glVertex2f(-0.75f,  0.75f);
    glEnd();
    glDisable(GL_TEXTURE_2D);
    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(512, 512);
    glutCreateWindow("Doku: PPM dosyasından");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    doku_yukle();
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
