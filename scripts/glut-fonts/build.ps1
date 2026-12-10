# GLUT yazı tiplerini yerel FreeGLUT'tan yakalayıp tarayıcı verisini üretir (GPU penceresi kısa süre açılır).
$ErrorActionPreference = "Stop"
$out = Join-Path $env:TEMP "oglide-glut-fonts"
New-Item -ItemType Directory -Force $out | Out-Null
$env:PATH = "C:\msys64\ucrt64\bin;$env:PATH"
& C:\msys64\ucrt64\bin\gcc.exe -O1 -Wall -o "$out\capture.exe" "$PSScriptRoot\capture.c" -lfreeglut -lglu32 -lopengl32
& "$out\capture.exe" "$out\fonts.json" "$out\yazi.ppm"
node "$PSScriptRoot\build.mjs" $out
