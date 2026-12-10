/* GLUT yazı tiplerini gerçek FreeGLUT'tan (MSYS2 libfreeglut 3.8.0) yakalar → tarayıcı taklidinin veri dosyası.
 * Bitmap: her karakter glRasterPos2i(64,64) + glutBitmapCharacter ile çizilir, glReadPixels ile okunur (yakalanan
 *         pikseller = gerçek çıktı; tarayıcıda aynı konuma glBitmap ile basılır).
 * Stroke: her karakter geri besleme (GL_FEEDBACK) kipinde çizilir; çizgi parçalarından şeritler yeniden kurulur.
 * Ayrıca templates/legacy-freeglut/examples/yazi örneğinin referans görüntüsünü (PPM) yazar (E2E karşılaştırması).
 * Derleme/çalıştırma: build.ps1. Yazı tipi verisi FreeGLUT'a aittir (X Consortium tarzı lisans; bkz. glutFonts.ts). */
#include <GL/freeglut.h>
#include <stdio.h>
#include <string.h>

#define main yazi_ornegi_main
#include "../../templates/legacy-freeglut/examples/yazi/src/main.c"
#undef main

static FILE *out;

static void bitmap_font(void *font, int id, int first)
{
    static unsigned char px[256 * 256];
    int c, x, y;
    fprintf(out, "%s{\"id\":%d,\"height\":%d,\"glyphs\":[", first ? "" : ",", id, glutBitmapHeight(font));
    for (c = 0; c < 256; c++) {
        int minx = 999, miny = 999, maxx = -999, maxy = -999;
        glClear(GL_COLOR_BUFFER_BIT);
        glRasterPos2i(64, 64);
        glutBitmapCharacter(font, c);
        glFinish();
        glReadPixels(0, 0, 256, 256, GL_RED, GL_UNSIGNED_BYTE, px);
        for (y = 0; y < 256; y++)
            for (x = 0; x < 256; x++)
                if (px[y * 256 + x] > 127) {
                    if (x < minx) minx = x;
                    if (x > maxx) maxx = x;
                    if (y < miny) miny = y;
                    if (y > maxy) maxy = y;
                }
        fprintf(out, "%s[%d", c ? "," : "", glutBitmapWidth(font, c));
        if (maxx >= minx) {
            int w = maxx - minx + 1, h = maxy - miny + 1;
            fprintf(out, ",%d,%d,%d,%d,\"", minx - 64, miny - 64, w, h);
            for (y = miny; y <= maxy; y++) /* alt satırdan üste, satır başına ceil(w/8) bayt, yüksek bit = sol */
                for (x = 0; x < (w + 7) / 8; x++) {
                    int b, v = 0;
                    for (b = 0; b < 8; b++)
                        if (x * 8 + b < w && px[y * 256 + minx + x * 8 + b] > 127) v |= 0x80 >> b;
                    fprintf(out, "%02x", v);
                }
            fprintf(out, "\"");
        }
        fprintf(out, "]");
    }
    fprintf(out, "]}");
}

static void stroke_font(void *font, int id, int first)
{
    static GLfloat fb[1 << 16];
    int c;
    fprintf(out, "%s{\"id\":%d,\"height\":%.4f,\"glyphs\":[", first ? "" : ",", id, glutStrokeHeight(font));
    for (c = 0; c < 128; c++) {
        int n, i = 0, open = 0;
        float lx = 1e9f, ly = 1e9f;
        glFeedbackBuffer(1 << 16, GL_2D, fb);
        glRenderMode(GL_FEEDBACK);
        glMatrixMode(GL_MODELVIEW);
        glLoadIdentity();
        glutStrokeCharacter(font, c);
        n = glRenderMode(GL_RENDER);
        fprintf(out, "%s[%.4f,%d,[", c ? "," : "", glutStrokeWidthf(font, c), glutStrokeWidth(font, c));
        while (i < n) {
            int tok = (int)fb[i++];
            if (tok == GL_LINE_TOKEN || tok == GL_LINE_RESET_TOKEN) {
                float x0 = fb[i] - 500, y0 = fb[i + 1] - 500, x1 = fb[i + 2] - 500, y1 = fb[i + 3] - 500;
                i += 4;
                if (tok == GL_LINE_RESET_TOKEN || !open || x0 != lx || y0 != ly) {
                    fprintf(out, "%s[%.3f,%.3f", open ? "]," : "", x0, y0);
                    open = 1;
                }
                fprintf(out, ",%.3f,%.3f", x1, y1);
                lx = x1;
                ly = y1;
            } else if (tok == GL_POINT_TOKEN || tok == GL_BITMAP_TOKEN || tok == GL_DRAW_PIXEL_TOKEN || tok == GL_COPY_PIXEL_TOKEN) {
                i += 2;
            } else if (tok == GL_PASS_THROUGH_TOKEN) {
                i += 1;
            } else {
                fprintf(stderr, "beklenmeyen geri besleme ogesi %d (karakter %d)\n", tok, c);
                break;
            }
        }
        fprintf(out, "%s]]", open ? "]" : "");
    }
    fprintf(out, "]}");
}

int main(int argc, char **argv)
{
    static unsigned char img[GENISLIK * YUKSEKLIK * 3];
    void *bitmaps[] = {GLUT_BITMAP_9_BY_15, GLUT_BITMAP_8_BY_13, GLUT_BITMAP_TIMES_ROMAN_10, GLUT_BITMAP_TIMES_ROMAN_24,
                       GLUT_BITMAP_HELVETICA_10, GLUT_BITMAP_HELVETICA_12, GLUT_BITMAP_HELVETICA_18};
    void *strokes[] = {GLUT_STROKE_ROMAN, GLUT_STROKE_MONO_ROMAN};
    int i, y;
    FILE *ppm;
    if (argc < 3) {
        fprintf(stderr, "kullanim: capture <fonts.json> <yazi.ppm>\n");
        return 2;
    }
    out = fopen(argv[1], "w");
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB);
    glutInitWindowSize(256, 256);
    glutCreateWindow("glut-fonts");
    glClearColor(0, 0, 0, 1);
    glViewport(0, 0, 256, 256);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    glOrtho(0, 256, 0, 256, -1, 1);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    glColor3f(1, 1, 1);
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    fprintf(out, "{\"bitmap\":[");
    for (i = 0; i < 7; i++) bitmap_font(bitmaps[i], (int)(size_t)bitmaps[i], i == 0);
    /* Stroke: 1 birim = 1 pencere pikseli, orijin pencere (500,500) */
    glViewport(0, 0, 1000, 1000);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    glOrtho(-500, 500, -500, 500, -1, 1);
    fprintf(out, "],\"stroke\":[");
    for (i = 0; i < 2; i++) stroke_font(strokes[i], (int)(size_t)strokes[i], i == 0);
    fprintf(out, "]}\n");
    fclose(out);

    /* Örneğin referans görüntüsü: aynı display() gerçek OpenGL ile */
    glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB);
    glutInitWindowSize(GENISLIK, YUKSEKLIK);
    glutCreateWindow("yazi-referans");
    glViewport(0, 0, GENISLIK, YUKSEKLIK);
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glDrawBuffer(GL_BACK);
    display();
    glFinish();
    glReadBuffer(GL_BACK);
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    glReadPixels(0, 0, GENISLIK, YUKSEKLIK, GL_RGB, GL_UNSIGNED_BYTE, img);
    ppm = fopen(argv[2], "wb");
    fprintf(ppm, "P6\n%d %d\n255\n", GENISLIK, YUKSEKLIK);
    for (y = YUKSEKLIK - 1; y >= 0; y--) fwrite(img + y * GENISLIK * 3, 1, GENISLIK * 3, ppm); /* üstten alta */
    fclose(ppm);
    return 0;
}
