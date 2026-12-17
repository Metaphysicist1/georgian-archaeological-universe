# Vani bronze torso photograph

Jonathan Cardy photographed the bronze torso at the Georgian National Museum on 14 June 2014. The Commons file record identifies it as his own work. [Wikimedia Commons file record](https://commons.wikimedia.org/wiki/File:Van_bronze_Torso.jpg)

The photograph and this WebP are available under the Creative Commons Attribution-ShareAlike 3.0 Unported license (CC BY-SA 3.0). [License](https://creativecommons.org/licenses/by-sa/3.0/)

| File | Dimensions | Size |
| --- | ---: | ---: |
| [Wikimedia Commons original JPEG](https://upload.wikimedia.org/wikipedia/commons/1/19/Van_bronze_Torso.jpg) | 1,729 × 3,177 px | 905,977 bytes |
| `explorer/vani-detail.webp` | 1,197 × 2,200 px | 510,002 bytes |
| `public/assets/vani.jpg` | 330 × 606 px | |

The WebP was downsampled directly from the original JPEG using Pillow's Lanczos resampler and exported as lossy WebP at quality 100 (method 6). The conversion preserves the full frame and its orientation. The width is rounded to the nearest pixel. The export omits the original JPEG metadata.

The atlas JPEG matches the same framing. At 606 pixels high, the original's aspect ratio predicts a width of 329.8 pixels, which rounds to 330. Comparing the original resized to 330 × 606 with the atlas JPEG, the lowest mean absolute luminance difference occurred at zero horizontal and vertical shift across the tested ±4-pixel range. The zero-shift mean difference was 2.16 on the 0–255 luminance scale.

Original JPEG SHA-256 `6751b5025102901e95f23091ab344a61f0eea73f61b47e78af445162b4b6e7b4`.

In the exhibit, an SVG outline follows the bronze in the photograph. The masked display shares the same CC BY-SA 3.0 licence. Inspect opens the uncropped frame. The loupe samples the photograph at the pointer position. Keyboard users can zoom with + and −, pan with the arrow keys and press 0 to fit the image. [Panzoom 4.6.0](https://github.com/timmywil/panzoom) is bundled under its MIT licence.

## Flight over western Georgia

The silent film approaches Vani from the southwest. Its hills come from the same Mapzen elevation tiles as the map, with 1.65× vertical exaggeration and simulated lighting and haze. [Mapzen elevation data credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) include NASA SRTM, USGS, GMTED2010 and ETOPO1.

Run `python3 explorer/flight.py` from the repository root with the cached tiles, NumPy, SciPy, Pillow, Mesa EGL/OpenGL and FFmpeg to render the film and its poster. Run `python3 explorer/build.py` to rebuild the explorer. The map, sources, still image and photograph viewer work from the single HTML file. For offline playback keep the cinema directory next to explorer.html.
