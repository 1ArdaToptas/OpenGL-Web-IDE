/* DERS 6 — Işıklandırma ve malzeme (sabit işlevli OpenGL ışıklandırması)
 * Işık açıkken glColor kullanılmaz; yüzeyin rengini MALZEME (glMaterial) ve IŞIK (glLight) birlikte belirler.
 * Parlaklık her köşede hesaplanır: yüzeyin ışığa bakan tarafı aydınlık, öbür tarafı karanlık olur.
 * Bunun için her köşenin bir NORMALİ (yüzeyin dışa baktığı yön) olmalı — glut şekilleri bunu kendisi verir. */
#include <GL/freeglut.h>

static void display(void)
{
    /* Son sayı 0 → "yönlü ışık" (güneş gibi, sonsuz uzakta, bu yönden gelir); 1 olsaydı o noktada bir lamba olurdu. */
    static const GLfloat isik_konum[] = {2.0f, 3.0f, 4.0f, 0.0f};
    static const GLfloat beyaz[] = {1.0f, 1.0f, 1.0f, 1.0f};
    static const GLfloat kirmizi[] = {0.8f, 0.1f, 0.1f, 1.0f};
    static const GLfloat mavi[] = {0.1f, 0.3f, 0.9f, 1.0f};

    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glMatrixMode(GL_MODELVIEW);
    glLoadIdentity();
    gluLookAt(0.0, 0.0, 6.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0);
    /* Işığın konumu, o anki model-görünüm matrisiyle birlikte saklanır: kameradan SONRA verirsek sahneye sabitlenir. */
    glLightfv(GL_LIGHT0, GL_POSITION, isik_konum);

    glMaterialfv(GL_FRONT, GL_DIFFUSE, kirmizi);   /* dağınık renk: yüzeyin "asıl" rengi */
    glMaterialfv(GL_FRONT, GL_SPECULAR, beyaz);    /* parlama rengi: ışığın yansıdığı küçük beyaz nokta */
    glMaterialf(GL_FRONT, GL_SHININESS, 40.0f);    /* 0–128: büyüdükçe parlama noktası küçülür, daha cilalı görünür */
    glutSolidSphere(1.2, 32, 24);             /* ortada parlak kırmızı küre */

    glPushMatrix();
    glTranslatef(-2.6f, 0.0f, 0.0f);
    glRotatef(60.0f, 1.0f, 0.0f, 0.0f);
    glMaterialfv(GL_FRONT, GL_DIFFUSE, mavi);
    glutSolidTorus(0.25, 0.7, 16, 32);        /* solda mavi simit */
    glPopMatrix();

    glDisable(GL_LIGHTING);       /* ışığı kapatınca glColor yeniden geçerli olur */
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
    glEnable(GL_LIGHTING);        /* ışıklandırmayı aç */
    glEnable(GL_LIGHT0);          /* 8 ışıktan ilkini yak (varsayılanı beyaz) */
    glShadeModel(GL_SMOOTH);      /* köşe renkleri yüzey boyunca yumuşakça karışsın */
    glutDisplayFunc(display);
    glutReshapeFunc(reshape);
    glutMainLoop();
    return 0;
}
