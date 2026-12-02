/* GLAUX ile yazılmış eski tarz bir program (OpenGL Web IDE'de GLUT üzerinden çalışır). */
#ifdef _WIN32
#include <windows.h>
#endif
#include <GL/gl.h>
#include <GL/glu.h>
#include <GL/glaux.h>

static void CALLBACK reshape(GLsizei w, GLsizei h)
{
    glViewport(0, 0, w, h);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    glOrtho(-2.0, 2.0, -1.5, 1.5, -5.0, 5.0); /* 800x600 için oranlı */
    glMatrixMode(GL_MODELVIEW);
}

static void CALLBACK display(void)
{
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glLoadIdentity();
    glRotatef(20.0f, 1.0f, 0.0f, 0.0f);
    glRotatef(30.0f, 0.0f, 1.0f, 0.0f);

    glColor3f(1.0f, 0.8f, 0.0f);
    auxSolidSphere(0.6);   /* ortada dolu küre */

    glColor3f(0.4f, 0.8f, 1.0f);
    auxWireCube(1.8);      /* çevresinde tel kafes küp */

    glFlush();
}

static void CALLBACK cikis(void)
{
    auxQuit();
}

int main(void)
{
    auxInitDisplayMode(AUX_SINGLE | AUX_RGB | AUX_DEPTH);
    auxInitPosition(100, 100, 800, 600);
    auxInitWindow("GLAUX");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    auxReshapeFunc(reshape);
    auxKeyFunc(AUX_q, cikis); /* q: çıkış (Esc de kapatır) */
    auxMainLoop(display);
    return 0;
}
