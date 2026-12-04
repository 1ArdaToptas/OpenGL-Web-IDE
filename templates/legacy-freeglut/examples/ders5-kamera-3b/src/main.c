/* DERS 5 — 3B şekiller ve kamera
 * İki matris var: GL_PROJECTION "objektif" (perspektif), GL_MODELVIEW "kameranın yeri + sahnedeki nesneler".
 * gluLookAt kamerayı yerleştirir: nereden bakıyor, nereye bakıyor, yukarısı neresi. */
#include <GL/freeglut.h>

/* x (kırmızı), y (yeşil), z (mavi) eksenleri — 3B'de yön bulmak için. */
static void eksenler(void)
{
    glLineWidth(2.0f);
    glBegin(GL_LINES);
        glColor3f(1.0f, 0.3f, 0.3f); glVertex3f(0, 0, 0); glVertex3f(4, 0, 0);
        glColor3f(0.3f, 1.0f, 0.3f); glVertex3f(0, 0, 0); glVertex3f(0, 4, 0);
        glColor3f(0.3f, 0.5f, 1.0f); glVertex3f(0, 0, 0); glVertex3f(0, 0, 4);
    glEnd();
    glLineWidth(1.0f);
}

static void display(void)
{
    /* Derinlik tamponunu da temizle: yoksa önceki karenin derinliği yeni çizimi saklar. */
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    /* Kamera (5, 4, 7) noktasında, orijine (0,0,0) bakıyor; +y yukarı. */
    gluLookAt(5.0, 4.0, 7.0,   0.0, 0.0, 0.0,   0.0, 1.0, 0.0);

    eksenler();

    /* Ortada dolu küp: derinlik testi sayesinde arkadaki çizgileri kapatır. */
    glColor3f(0.95f, 0.55f, 0.15f);
    glutSolidCube(1.5);

    /* Küpün çevresinde tel kafes küre (iç içe: küre küpü sarar). */
    glColor3f(0.7f, 0.7f, 0.8f);
    glutWireSphere(2.2, 20, 14);

    /* Sağ arkada yatık bir simit: önce taşı, sonra 90° yatır. */
    glPushMatrix();
        glTranslatef(-3.0f, 0.0f, -2.5f);
        glRotatef(90.0f, 1.0f, 0.0f, 0.0f);
        glColor3f(0.3f, 0.8f, 0.9f);
        glutWireTorus(0.3, 1.0, 10, 24);
    glPopMatrix();

    glFlush();
}

/* Pencere boyutu değişince perspektifi pencerenin oranına göre yeniden kur. */
static void reshape(int w, int h)
{
    glViewport(0, 0, w, h);
    glMatrixMode(GL_PROJECTION);
    glLoadIdentity();
    /* 45° görüş açısı, en-boy oranı, yakın düzlem 1, uzak düzlem 50 (bu aralık dışı görünmez) */
    gluPerspective(45.0, (double)w / (double)(h ? h : 1), 1.0, 50.0);
}

int main(int argc, char **argv)
{
    glutInit(&argc, argv);
    glutInitDisplayMode(GLUT_SINGLE | GLUT_RGB | GLUT_DEPTH);   /* GLUT_DEPTH: derinlik tamponu iste */
    glutInitWindowSize(800, 600);
    glutCreateWindow("Ders 5: 3B şekiller ve kamera");
    glClearColor(0.1f, 0.1f, 0.12f, 1.0f);
    glEnable(GL_DEPTH_TEST);   /* yakındaki yüzey uzaktakini örtsün */
    glutDisplayFunc(display);
    glutReshapeFunc(reshape);
    glutMainLoop();
    return 0;
}
