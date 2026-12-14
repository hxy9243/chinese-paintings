# Qingming film export

From the repository root, run the following after `npm ci`.

```sh
bash artworks/qingming/scripts/film/render.sh /tmp/qingming-film
```

Use Linux with Node.js 24 and its headers, a C++17 compiler, OpenGL core headers, Mesa EGL with surfaceless GLES 3, esbuild on PATH, and FFmpeg with libx264, AAC and ffprobe. Set `NODE_INCLUDE` if Node headers are installed separately. The script builds the native module and bundles the scene in a temporary directory.

The export follows the 58-second **River & street life** flight. It uses the same boat clock, ox-cart poses, Baimiao rendering and street and guzheng mix as the viewer. The last frame holds for five seconds including the fade. The two outputs are 1080p and 720p MP4 files at 24 fps. Use an empty output directory to avoid overwriting a previous render.
