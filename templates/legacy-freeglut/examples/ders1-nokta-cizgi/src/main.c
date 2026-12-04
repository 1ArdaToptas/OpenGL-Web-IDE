/* DERS 1 — Nokta ve çizgi
 * OpenGL'de her şey glBegin(...) ile glEnd() arasına yazılan köşelerden (glVertex) oluşur.
 * glBegin'e verdiğin kip, bu köşelerin nasıl birleştirileceğini söyler. */
#include <GL/freeglut.h>

static void display(void)
{
    glClear(GL_COLOR_BUFFER_BIT);          /* ekranı glClearColor rengiyle temizle */

    /* 1) Noktalar: her glVertex ayrı bir nokta. glPointSize noktanın piksel boyutu. */
    glPointSize(10.0f);
    glColor3f(1.0f, 0.85f, 0.2f);          /* sarı — renk, sonraki köşelere uygulanır */
    glBegin(GL_POINTS);
        glVertex2f(-8.0f, 5.0f);
        glVertex2f(-6.0f, 5.0f);
        glVertex2f(-4.0f, 5.0f);
    glEnd();

    /* 2) GL_LINES: köşeler ikişer ikişer eşleşir; her çift ayrı bir çizgi. */
    glLineWidth(2.0f);
    glColor3f(0.3f, 0.8f, 1.0f);           /* açık mavi */
    glBegin(GL_LINES);
        glVertex2f(0.0f, 4.0f); glVertex2f(3.0f, 6.0f);    /* 1. çizgi */
        glVertex2f(4.0f, 4.0f); glVertex2f(7.0f, 6.0f);    /* 2. çizgi */
    glEnd();

    /* 3) GL_LINE_STRIP: köşeler sırayla bağlanır, sona dönmez (açık çoklu çizgi). */
    glColor3f(0.4f, 1.0f, 0.4f);           /* yeşil */
    glBegin(GL_LINE_STRIP);
        glVertex2f(-8.0f, -4.0f);
        glVertex2f(-6.0f, -2.0f);
        glVertex2f(-4.0f, -4.0f);
        glVertex2f(-2.0f, -2.0f);
    glEnd();

    /* 4) GL_LINE_LOOP: STRIP gibi ama son köşe ilkine bağlanır (kapalı şekil). */
    glColor3f(1.0f, 0.5f, 0.9f);           /* pembe */
    glBegin(GL_LINE_LOOP);
        glVertex2f(2.0f, -5.0f);
        glVertex2f(7.0f, -5.0f);
        glVertex2f(7.0f, -2.0f);
        glVertex2f(2.0f, -2.0f);
    glEnd();

    /* 5) Kalın yatay çizgi: ekranın ortasından geçer (koordinat ekseni gibi). */
    glLineWidth(4.0f);
    glColor3f(1.0f, 1.0f, 1.0f);
    glBegin(GL_LINES);
        glVertex2f(-9.0f, 0.0f);
        glVertex2f( 9.0f, 0.0f);
    glEnd();

    glFlush();                              /* tek tamponlu pencerede çizimi hemen göster */
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB);
    glutInitWindowSize(800, 600);
    glutCreateWindow("Ders 1: Nokta ve çizgi");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);

    /* Koordinat sistemi: x -10..10, y -7.5..7.5 (pencere oranı 4:3 ile aynı, şekiller ezilmez).
     * Varsayılan -1..1 aralığı yerine daha rahat sayılarla çalışmak için. */
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    gluOrtho2D(-10.0, 10.0, -7.5, 7.5);
    glMatrixMode(GL_MODELVIEW);

    glutDisplayFunc(display);
    glutMainLoop();
    return 0;
}
