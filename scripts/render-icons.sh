#!/bin/sh
# Renders the PWA icons in public/ from the SVG sources in assets/ (needs rsvg-convert).
set -eu
cd "$(dirname "$0")/.."
cp assets/icon.svg public/favicon.svg
rsvg-convert -w 192 -h 192 assets/icon.svg -o public/icon-192.png
rsvg-convert -w 512 -h 512 assets/icon.svg -o public/icon-512.png
rsvg-convert -w 512 -h 512 assets/icon-maskable.svg -o public/icon-maskable-512.png
rsvg-convert -w 180 -h 180 assets/icon-maskable.svg -o public/apple-touch-icon.png
