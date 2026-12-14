#!/usr/bin/env bash
# Export the River & street life flight with the same clock and color as the gallery.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=${1:?Pass the output directory for the two MP4 files}
mkdir -p "$out"
cd "$out"
for p in Qingming-Bridge-to-Gate-{1080p,720p}.mp4; do
  if [[ -e "$p" ]]; then echo "Already exists: $p" >&2; exit 1; fi
done
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export PATH="$here/../../../../node_modules/.bin:$PATH"
export EGL_PLATFORM=surfaceless
headers=${NODE_INCLUDE:-$(node -p 'require("path").resolve(process.execPath,"../../include/node")')}
"${CXX:-g++}" -O2 -std=c++17 -shared -fPIC -I"$headers" "$here/gl.cpp" \
  -l:libEGL.so.1 -l:libGLESv2.so.2 -o "$work/gl.node"
esbuild "$here/film.js" --bundle --platform=node --external:./gl.node --outfile="$work/film.cjs"

# Include the first frame of the five-second hold and clone it for 119 more.
frames=$((53 * 24 + 1))
node "$work/film.cjs" "$frames" 3>&1 1>&2 | ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s 1920x1080 -r 24 -i - -filter_threads 2 -vf 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -c:v libx264 -threads 3 -preset fast -crf 16 -g 48 -maxrate 22M -bufsize 44M -profile:v high -level:v 4.1 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags frag_keyframe+empty_moov+default_base_moof "$work/moving.mp4"

ffmpeg -y -v error -xerror -threads 5 -i "$work/moving.mp4" -f null -
n=$(ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of csv=p=0 "$work/moving.mp4")
test "$n" = "$frames"
ffmpeg -v error -n -threads 4 -i "$work/moving.mp4" -i "$here/../../public/audio/bian.mp3" \
  -filter_complex_threads 4 -filter_complex "[0:v]setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=119,fade=in:d=0.85:color=0xefe6cb,fade=out:st=55.5:d=2.4:color=0xefe6cb,split=2[big][small];[small]scale=1280:720:flags=lanczos[sd];[1:a]atrim=duration=58,asetpts=PTS-STARTPTS,afade=in:d=0.85,afade=out:st=54.8:d=3.15,asplit=2[score][amb]" \
  -map '[big]' -map '[score]' -c:v libx264 -threads 7 -preset fast -crf 17 -g 48 -maxrate 16M -bufsize 32M -profile:v high -level:v 4.1 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -movflags +faststart -metadata title='清明小景 · From Rainbow Bridge to the City Gate' Qingming-Bridge-to-Gate-1080p.mp4 \
  -map '[sd]' -map '[amb]' -c:v libx264 -threads 4 -preset fast -crf 21 -g 48 -maxrate 4700k -bufsize 9M -profile:v main -level:v 3.1 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 160k -movflags +faststart -metadata title='清明小景 · From Rainbow Bridge to the City Gate' Qingming-Bridge-to-Gate-720p.mp4
for p in Qingming-Bridge-to-Gate-{1080p,720p}.mp4; do
 ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration,pix_fmt,sample_rate,channels,avg_frame_rate -show_entries format=size -of compact "$p"
 ffmpeg -v error -xerror -threads 5 -i "$p" -f null -
done
