/* OpenGL Web IDE tarayıcı çalışma ortamı: FreeGLUT taklidi. Pencere = sayfadaki <canvas>.
 * glutMainLoop() geri dönmez gibi davranır; olay döngüsünü tarayıcı yürütür (runtime/glut.js). */
#ifndef OGLIDE_FREEGLUT_H
#define OGLIDE_FREEGLUT_H
/* Gerçek FreeGLUT, Windows'ta windows.h'ı da ekler (Sleep vb. oradan gelir): aynı davranış */
#include <windows.h>
#include <GL/gl.h>
#include <GL/glu.h>

#ifdef __cplusplus
extern "C" {
#endif

#define GLUT_RGB 0x0000
#define GLUT_RGBA 0x0000
#define GLUT_SINGLE 0x0000
#define GLUT_DOUBLE 0x0002
#define GLUT_DEPTH 0x0010

#define GLUT_LEFT_BUTTON 0x0000
#define GLUT_MIDDLE_BUTTON 0x0001
#define GLUT_RIGHT_BUTTON 0x0002
#define GLUT_DOWN 0x0000
/* glutSpecialFunc tuş kodları */
#define GLUT_KEY_F1 0x0001
#define GLUT_KEY_F2 0x0002
#define GLUT_KEY_F3 0x0003
#define GLUT_KEY_F4 0x0004
#define GLUT_KEY_F5 0x0005
#define GLUT_KEY_F6 0x0006
#define GLUT_KEY_F7 0x0007
#define GLUT_KEY_F8 0x0008
#define GLUT_KEY_F9 0x0009
#define GLUT_KEY_F10 0x000A
#define GLUT_KEY_F11 0x000B
#define GLUT_KEY_F12 0x000C
#define GLUT_KEY_LEFT 0x0064
#define GLUT_KEY_UP 0x0065
#define GLUT_KEY_RIGHT 0x0066
#define GLUT_KEY_DOWN 0x0067
#define GLUT_KEY_PAGE_UP 0x0068
#define GLUT_KEY_PAGE_DOWN 0x0069
#define GLUT_KEY_HOME 0x006A
#define GLUT_KEY_END 0x006B
#define GLUT_KEY_INSERT 0x006C
#define GLUT_UP 0x0001

#define GLUT_ACTION_ON_WINDOW_CLOSE 0x01F9
#define GLUT_ACTION_EXIT 0
#define GLUT_ACTION_GLUTMAINLOOP_RETURNS 1
#define GLUT_ACTION_CONTINUE_EXECUTION 2
#define GLUT_COMPATIBILITY_PROFILE 0x0002
#define GLUT_CORE_PROFILE 0x0001

#define GLUT_WINDOW_WIDTH 0x0066
#define GLUT_WINDOW_HEIGHT 0x0067
#define GLUT_ELAPSED_TIME 0x02BC

void glutInit(int *argc, char **argv);
void glutInitDisplayMode(unsigned int mode);
void glutInitWindowSize(int width, int height);
void glutInitWindowPosition(int x, int y);
void glutInitContextVersion(int major, int minor);
void glutInitContextProfile(int profile);
int glutCreateWindow(const char *title);
void glutSetOption(GLenum what, int value);
int glutGetWindow(void);
int glutGet(GLenum what);

void glutDisplayFunc(void (*callback)(void));
void glutReshapeFunc(void (*callback)(int width, int height));
void glutTimerFunc(unsigned int msecs, void (*callback)(int value), int value);
void glutIdleFunc(void (*callback)(void));
void glutKeyboardFunc(void (*callback)(unsigned char key, int x, int y));
void glutMouseFunc(void (*callback)(int button, int state, int x, int y));
void glutSpecialFunc(void (*callback)(int key, int x, int y));
void glutMotionFunc(void (*callback)(int x, int y));
void glutPassiveMotionFunc(void (*callback)(int x, int y));

/* Hazır 3B şekiller (FreeGLUT 3.0 ile aynı üçgenleme) */
void glutSolidSphere(GLdouble radius, GLint slices, GLint stacks);
void glutWireSphere(GLdouble radius, GLint slices, GLint stacks);
void glutSolidCube(GLdouble size);
void glutWireCube(GLdouble size);
void glutSolidTorus(GLdouble innerRadius, GLdouble outerRadius, GLint sides, GLint rings);
void glutWireTorus(GLdouble innerRadius, GLdouble outerRadius, GLint sides, GLint rings);

/* Yazı tipleri (FreeGLUT'un Windows değerleri) ve yazı fonksiyonları. Bitmap yazı glRasterPos konumuna, o andaki
 * renkle çizilir (renk glRasterPos'tan önce verilmeli); vektör (stroke) yazı model-görünüm matrisiyle ölçeklenir. */
#define GLUT_STROKE_ROMAN ((void *)0x0000)
#define GLUT_STROKE_MONO_ROMAN ((void *)0x0001)
#define GLUT_BITMAP_9_BY_15 ((void *)0x0002)
#define GLUT_BITMAP_8_BY_13 ((void *)0x0003)
#define GLUT_BITMAP_TIMES_ROMAN_10 ((void *)0x0004)
#define GLUT_BITMAP_TIMES_ROMAN_24 ((void *)0x0005)
#define GLUT_BITMAP_HELVETICA_10 ((void *)0x0006)
#define GLUT_BITMAP_HELVETICA_12 ((void *)0x0007)
#define GLUT_BITMAP_HELVETICA_18 ((void *)0x0008)
void glutBitmapCharacter(void *font, int character);
int glutBitmapWidth(void *font, int character);
int glutBitmapLength(void *font, const unsigned char *string);
int glutBitmapHeight(void *font);
void glutBitmapString(void *font, const unsigned char *string);
void glutStrokeCharacter(void *font, int character);
int glutStrokeWidth(void *font, int character);
GLfloat glutStrokeWidthf(void *font, int character);
int glutStrokeLength(void *font, const unsigned char *string);
GLfloat glutStrokeLengthf(void *font, const unsigned char *string);
GLfloat glutStrokeHeight(void *font);
void glutStrokeString(void *font, const unsigned char *string);

void glutPostRedisplay(void);
void glutSwapBuffers(void);
void glutMainLoop(void);
void glutLeaveMainLoop(void);

#ifdef __cplusplus
}
#endif
#endif
