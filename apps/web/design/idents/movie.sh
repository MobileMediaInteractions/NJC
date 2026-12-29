# movie.sh <film> <name> <frames>: renders 4K scope (4096 x 1716, 24 frames a second) in two halves, then makes the 4K film and the 2K copy the site plays.
F=$1 N=$2 C=$3 FF=./node_modules/ffmpeg-static/ffmpeg; mkdir -p v2/out; H=$((C/2))
# ONLY=1 or ONLY=2 renders one half again. One at a time: two at 4K can exhaust the graphics card.
[ "$ONLY" = 2 ] || node shoot.mjs $F movie 0 $H || exit 1
[ "$ONLY" = 1 ] || node shoot.mjs $F movie $H $C || exit 1
printf "file 'part-$F-0000.mkv'\nfile 'part-$F-$(printf %04d $H).mkv'\n" > v2/$F.txt
S=$(python3 -c "print($C/24)"); X="-pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -g 48 -x264-params aq-mode=3:aq-strength=0.9 -c:a aac -b:a 320k -ar 48000 -t $S -movflags +faststart"
$FF -v error -y -f concat -safe 0 -i v2/$F.txt -i $N.wav -map 0:v -map 1:a -af apad -c:v libx264 -preset medium -crf 19 -maxrate 45M -bufsize 60M -level 5.1 $(echo $X) v2/out/$N-4k.mp4
$FF -v error -y -f concat -safe 0 -i v2/$F.txt -i $N.wav -map 0:v -map 1:a -af apad -vf scale=2048:858:flags=lanczos -c:v libx264 -preset slow -crf 19 -maxrate 12M -bufsize 18M -level 4.1 $(echo $X) v2/out/$N.mp4
ls -la v2/out/$N*.mp4
