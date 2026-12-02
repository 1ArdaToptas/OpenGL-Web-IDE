/* OpenGL Web IDE tarayıcı çalışma ortamı: GLU taklidi (runtime/gl.js). */
#ifndef OGLIDE_GLU_H
#define OGLIDE_GLU_H
#include <GL/gl.h>

#ifdef __cplusplus
extern "C" {
#endif

void gluOrtho2D(GLdouble left, GLdouble right, GLdouble bottom, GLdouble top);
void gluPerspective(GLdouble fovy, GLdouble aspect, GLdouble zNear, GLdouble zFar);
void gluLookAt(GLdouble eyeX, GLdouble eyeY, GLdouble eyeZ, GLdouble centerX, GLdouble centerY, GLdouble centerZ,
               GLdouble upX, GLdouble upY, GLdouble upZ);

#ifdef __cplusplus
}
#endif
#endif
