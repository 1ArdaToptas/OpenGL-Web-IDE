/* Çizgi deseni (glLineStipple) ve düz gölgeleme (glShadeModel) — Legacy OpenGL + FreeGLUT. */
#include <GL/freeglut.h>

static void kesikli_cizgi(GLint carpan, GLushort desen, GLfloat y)
{
    glLineStipple(carpan, desen); /* desenin her biti 'carpan' piksel boyunca tekrarlanır */
    glBegin(GL_LINES);
        glVertex2f(-0.9f, y);
        glVertex2f( 0.9f, y);
    glEnd();
}

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);

    /* GL_FLAT: üçgen, son köşesinin (mavi) rengiyle tek renk dolar. GL_SMOOTH olsaydı renkler karışırdı. */
    glShadeModel(GL_FLAT);
    glBegin(GL_TRIANGLES);
        glColor3f(1.0f, 0.0f, 0.0f); glVertex2f(-0.4f, -0.3f);
        glColor3f(0.0f, 1.0f, 0.0f); glVertex2f( 0.4f, -0.3f);
        glColor3f(0.0f, 0.0f, 1.0f); glVertex2f( 0.0f,  0.4f);
    glEnd();
    glShadeModel(GL_SMOOTH);

    glColor3f(1.0f, 1.0f, 1.0f);
    glLineWidth(3.0f);
    glEnable(GL_LINE_STIPPLE);
    kesikli_cizgi(4, 0x00FF, -0.55f); /* 32 piksel çizgi, 32 piksel boşluk */
    kesikli_cizgi(1, 0x0F0F, -0.70f); /* sık kesik */
    kesikli_cizgi(2, 0x1C47, -0.85f); /* nokta-çizgi */
    glDisable(GL_LINE_STIPPLE);

    glFlush();
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Çizgi deseni");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
