#!/bin/sh
# Cuts the shots used by offer.html out of the residence's two videos: ./clips.sh tour.mp4 reel.mp4
# tour (1280x720, 50 fps) is slowed to 0.6 so every source frame is shown once at 30 fps.
set -e
rm -rf clips; mkdir clips
cut() { mkdir "clips/$1"; ffmpeg -v error -ss "$3" -t "$4" -i "$2" -an -vf "$5" -q:v 3 "clips/$1/%03d.jpg"; }
slow="setpts=PTS*50/30,fps=30"
cut drone "$1" 112.6 1.9 "$slow,crop=520:720:380:0" &
cut bed1  "$1" 48.76 2.1 "$slow,scale=768:-2" &
cut sal1  "$1" 42.50 1.4 "$slow,scale=768:-2" &
cut bed2  "$1" 57.74 2.1 "$slow,scale=768:-2" &
wait
cut twin  "$1" 89.26 1.4 "$slow,scale=768:-2" &
cut sal2  "$1" 82.36 1.8 "$slow,scale=768:-2" &
cut kit   "$1" 54.06 2.0 "$slow" &
cut bath  "$1" 46.44 2.1 "$slow" &
wait
cut tv     "$1" 41.14 1.2 "$slow" &
cut ac     "$1" 51.04 1.2 "$slow" &
cut fridge "$1" 92.26 1.1 "$slow" &
cut heater "$1" 93.54 0.6 "$slow" &
cut desk   "$2" 1.21 2.24 "fps=30,crop=720:836:0:444" &
cut walk   "$2" 9.14 2.02 "fps=30" &
wait
# how many frames each shot has
{ printf 'const CLIPS={'; for d in clips/*/; do n=$(basename "$d"); printf '%s:%s,' "$n" "$(ls "$d" | wc -l)"; done; printf '};\n'; } > clips/list.js
