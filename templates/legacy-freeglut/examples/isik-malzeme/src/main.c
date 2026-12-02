/* Işık ve malzeme: sabit işlevli OpenGL ışıklandırması (Legacy OpenGL + FreeGLUT). */
#include <GL/freeglut.h>

static void display(void)
{
    static const GLfloat isik_konum[] = {2.0f, 3.0f, 4.0f, 0.0f};  /* yönlü ışık */
    static const GLfloat beyaz[] = {1.0f, 1.0f, 1.0f, 1.0f};
    static const GLfloat kirmizi[] = {0.8f, 0.1f, 0.1f, 1.0f};
    static const GLfloat mavi[] = {0.1f, 0.3f, 0.9f, 1.0f};

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    gluLookAt(0.0, 0.0, 6.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0);
    glLightfv(GL_LIGHT0, GL_POSITION, isik_konum);

    glMaterialfv(GL_FRONT, GL_DIFFUSE, kirmizi);
    glMaterialfv(GL_FRONT, GL_SPECULAR, beyaz);
    glMaterialf(GL_FRONT, GL_SHININESS, 40.0f);
    glutSolidSphere(1.2, 32, 24);             /* ortada parlak kırmızı küre */

    glPushMatrix();
    glTranslatef(-2.6f, 0.0f, 0.0f);
    glRotatef(60.0f, 1.0f, 0.0f, 0.0f);
    glMaterialfv(GL_FRONT, GL_DIFFUSE, mavi);
    glutSolidTorus(0.25, 0.7, 16, 32);        /* solda mavi simit */
    glPopMatrix();

    glDisable(GL_LIGHTING);
    glColor3f(0.9f, 0.9f, 0.3f);
    glPushMatrix();
    glTranslatef(2.6f, 0.0f, 0.0f);
    glRotatef(30.0f, 1.0f, 1.0f, 0.0f);
    glutWireCube(1.2);                        /* sağda tel kafes küp (ışıksız) */
    glPopMatrix();
    glEnable(GL_LIGHTING);

    glFlush();
}

static void reshape(int w, int h)
{
    glViewport(0, 0, w, h);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluPerspective(45.0, (double)w / (double)(h ? h : 1), 1.0, 20.0);
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB | GLUT_DEPTH);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Işık ve malzeme");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glEnable(GL_DEPTH_TEST);
    glEnable(GL_LIGHTING);
    glEnable(GL_LIGHT0);
    glShadeModel(GL_SMOOTH);
    glutDisplayFunc(display);
    glutReshapeFunc(reshape);
    glutMainLoop();
    return 0;
}
