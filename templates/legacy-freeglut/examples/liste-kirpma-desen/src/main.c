/* Display list, kırpma düzlemi ve çokgen deseni (Legacy OpenGL + FreeGLUT). */
#include <GL/freeglut.h>

static GLuint kare_listesi;

static void listeyi_hazirla(void)
{
    kare_listesi = glGenLists(1);
    glNewList(kare_listesi, GL_COMPILE);     /* bir kez kaydedilir, istenildiği kadar çağrılır */
        glBegin(GL_POLYGON);
            glVertex2f(-0.15f, -0.15f);
            glVertex2f( 0.15f, -0.15f);
            glVertex2f( 0.15f,  0.15f);
            glVertex2f(-0.15f,  0.15f);
        glEnd();
    glEndList();
}

static void display(void)
{
    static GLubyte capraz[128];
    static const GLdouble sag_yari[4] = {1.0, 0.0, 0.0, 0.0};  /* x >= 0 kalır */
    int i;
    for (i = 0; i < 128; i++) capraz[i] = (GLubyte)((i / 4) % 2 ? 0xAA : 0x55); /* dama */

    glClear(GL_COLOR_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();

    /* Üstte: aynı liste üç yerde, üç renkte */
    for (i = 0; i < 3; i++) {
        glPushMatrix();
        glTranslatef(-0.5f + 0.5f * (float)i, 0.55f, 0.0f);
        glColor3f(i == 0 ? 1.0f : 0.2f, i == 1 ? 1.0f : 0.2f, i == 2 ? 1.0f : 0.2f);
        glCallList(kare_listesi);
        glPopMatrix();
    }

    /* Ortada: daire benzeri büyük çokgen, sol yarısı kırpma düzlemiyle kesilir */
    glClipPlane(GL_CLIP_PLANE0, sag_yari);
    glEnable(GL_CLIP_PLANE0);
    glColor3f(0.2f, 0.8f, 0.4f);
    glRectf(-0.3f, -0.25f, 0.3f, 0.25f);
    glDisable(GL_CLIP_PLANE0);

    /* Altta: desenli dolgu ve kenar bayrağıyla gizlenen kenar */
    glEnable(GL_POLYGON_STIPPLE);
    glPolygonStipple(capraz);
    glColor3f(0.9f, 0.6f, 0.1f);
    glRectf(-0.8f, -0.85f, -0.2f, -0.45f);
    glDisable(GL_POLYGON_STIPPLE);

    glPolygonMode(GL_FRONT_AND_BACK, GL_LINE);
    glColor3f(1.0f, 1.0f, 1.0f);
    glBegin(GL_POLYGON);
        glEdgeFlag(GL_TRUE);  glVertex2f(0.2f, -0.85f);
        glEdgeFlag(GL_FALSE); glVertex2f(0.8f, -0.85f);   /* bu kenar (sağ) çizilmez */
        glEdgeFlag(GL_TRUE);  glVertex2f(0.8f, -0.45f);
                              glVertex2f(0.2f, -0.45f);
    glEnd();
    glPolygonMode(GL_FRONT_AND_BACK, GL_FILL);

    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Display list, kırpma ve desen");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    listeyi_hazirla();
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
