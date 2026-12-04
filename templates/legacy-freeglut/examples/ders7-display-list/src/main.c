/* DERS 7 — Display list
 * Display list, bir dizi OpenGL komutunu bir kez KAYDEDİP sonra tek bir çağrıyla tekrar çalıştırmaktır.
 * Aynı şekli çok kez çizerken kodu kısaltır ve (gerçek GPU'larda) hızlandırır. */
#include <GL/freeglut.h>

static GLuint agac;   /* listenin numarası (glGenLists verir) */

/* Program başında bir kez çağrılır: "ağaç" şeklini listeye kaydeder. */
static void listeleri_hazirla(void)
{
    agac = glGenLists(1);                 /* kullanılmamış 1 liste numarası al */
    glNewList(agac, GL_COMPILE);          /* GL_COMPILE: şimdi çizme, yalnız kaydet */
        /* Gövde (kahverengi) */
        glColor3f(0.5f, 0.3f, 0.15f);
        glBegin(GL_QUADS);
            glVertex2f(-0.2f, 0.0f); glVertex2f(0.2f, 0.0f);
            glVertex2f( 0.2f, 1.0f); glVertex2f(-0.2f, 1.0f);
        glEnd();
        /* Yapraklar: rengi listede VERMİYORUZ — çağırmadan önceki glColor kullanılacak. */
        glBegin(GL_TRIANGLES);
            glVertex2f(-1.2f, 1.0f); glVertex2f(1.2f, 1.0f); glVertex2f(0.0f, 3.2f);
        glEnd();
    glEndList();                          /* kayıt bitti */
}

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);

    /* Aynı listeyi 5 kez, farklı yer, boyut ve yaprak rengiyle çağır. */
    static const float yer[5][3] = {      /* x, y, ölçek */
        {-7.0f, -5.0f, 1.2f}, {-3.5f, -2.0f, 0.9f}, {0.0f, -1.5f, 1.6f}, {3.5f, -2.0f, 0.9f}, {7.0f, -5.0f, 1.2f}
    };
    for (int i = 0; i < 5; i++) {
        glLoadIdentity();
        glTranslatef(yer[i][0], yer[i][1], 0.0f);
        glScalef(yer[i][2], yer[i][2], 1.0f);
        glColor3f(0.2f, 0.5f + 0.1f * (float)i, 0.25f);  /* her ağaca biraz farklı yeşil */
        glCallList(agac);                 /* kaydedilen komutları çalıştır */
    }

    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Ders 7: Display list");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(-10.0, 10.0, -7.5, 7.5);
    listeleri_hazirla();                  /* pencere (OpenGL bağlamı) oluştuktan SONRA */
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
