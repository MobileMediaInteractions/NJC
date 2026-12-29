# movie.sh <film> <name> <frames>: renders in two halves, then joins picture and sound.
F=$1 N=$2 C=$3 FF=./node_modules/ffmpeg-static/ffmpeg; rm -f part-$F-*.mkv; H=$((C/2))
node shoot.mjs $F movie 0 $H & node shoot.mjs $F movie $H $C & wait
printf "file 'part-$F-0000.mkv'\nfile 'part-$F-$(printf %04d $H).mkv'\n" > $F.txt
$FF -v error -y -f concat -safe 0 -i $F.txt -i $N.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -level 4.1 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -g 60 -c:a aac -b:a 256k -ar 48000 -t $(python3 -c "print($C/30)") -movflags +faststart out/$N.mp4 && ls -la out/$N.mp4
