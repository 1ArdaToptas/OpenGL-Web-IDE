/* OpenGL Web IDE tarayıcı modu: windows.h'ın en küçük hali.
 * Eski OpenGL/GLAUX örnekleri çoğu zaman #include <windows.h> ile başlar; tarayıcıda Windows yoktur.
 * Bu dosya yalnız sık kullanılan tür ve makro adlarını tanımlar ki bu programlar derlenebilsin.
 * Windows'un kendi komutlarından yalnız Sleep vardır (eski örnekler çizip Sleep ile bekler);
 * MessageBox, CreateWindow… yoktur. */
#ifndef OGLIDE_WINDOWS_H
#define OGLIDE_WINDOWS_H

#define WINAPI
#define APIENTRY
#define CALLBACK

typedef int BOOL;
typedef unsigned char BYTE;
typedef unsigned short WORD;
typedef unsigned long DWORD;
typedef unsigned int UINT;
typedef long LONG;
typedef char CHAR;
typedef const char *LPCSTR;
typedef char *LPSTR;
typedef void *LPVOID;
typedef void *HANDLE;
typedef void *HWND;
typedef void *HDC;
typedef void *HGLRC;
typedef void *HINSTANCE;

#ifdef __cplusplus
extern "C" {
#endif
/* main içinde gerçekten bekler (çizim ekranda kalır); GLUT geri çağırmalarında en çok 5 sn. */
void Sleep(DWORD dwMilliseconds);
#ifdef __cplusplus
}
#endif

#ifndef TRUE
#define TRUE 1
#endif
#ifndef FALSE
#define FALSE 0
#endif

#endif
