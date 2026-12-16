"""Rodolfo con gorrito de fiesta (la Fiesta de despedida del taller).

Toma el GIF de siempre (public/rodolfo/rodolfo.gif, 32×32 dibujado a 12× por
píxel) y le pone un gorrito cónico a rayas con pompón arriba de la cabeza, en
cada cuadro. La cabeza se busca por la primera fila con tinta, así el gorrito
acompaña a Rodolfo mientras entra caminando desde la derecha.

Salida: public/rodolfo/fiesta.gif (mismo tamaño y tiempos que el original).

Uso:  python scripts/sprites/fiesta.py
"""
from __future__ import annotations

import os

from PIL import Image, ImageSequence

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'public', 'rodolfo', 'rodolfo.gif')
OUT = os.path.join(ROOT, 'public', 'rodolfo', 'fiesta.gif')

SCALE = 12  # píxeles del GIF por píxel de dibujo

# Gorrito: 10 de ancho × 7 de alto, apoyado sobre la fila de arriba de la
# cabeza. Inclinado un poquito a la derecha, rayas en diagonal.
# A tinta · Y amarillo · C celeste · W pompón · . transparente
HAT = [
    '.....AWWA.',
    '.....AWWA.',
    '....AYCA..',
    '...AYCCYA.',
    '..AYCCYYCA',
    '.ACCYYCCYA',
    'AAAAAAAAAA',
]
COLORS = {
    'A': (0, 0, 0, 255),
    'Y': (255, 205, 64, 255),
    'C': (94, 196, 255, 255),
    'W': (255, 255, 255, 255),
}
# Columna (en píxeles de dibujo) donde empieza el gorrito, medida desde el
# borde izquierdo de la cabeza en el cuadro quieto (la cabeza arranca en x=9).
HAT_DX = 3
HEAD_LEFT_REST = 9


def head_top(frame: Image.Image) -> tuple[int, int] | None:
    """(fila, columna izquierda) de la primera fila con tinta, en píxeles de dibujo."""
    a = frame.split()[3]
    w, h = frame.size
    for y in range(0, h, SCALE):
        xs = [x for x in range(0, w, SCALE) if a.getpixel((x + SCALE // 2 if x + SCALE // 2 < w else x, y + SCALE // 2)) > 0]
        if xs:
            return y // SCALE, min(xs) // SCALE
    return None


def main() -> None:
    src = Image.open(SRC)
    frames, durations = [], []
    for f in ImageSequence.Iterator(src):
        rgba = f.convert('RGBA')
        durations.append(f.info.get('duration', 200))
        small = rgba.resize((rgba.width // SCALE, rgba.height // SCALE), Image.NEAREST)
        top = head_top(rgba)
        if top:
            row, left = top
            # Mientras entra caminando, la cabeza está cortada por el borde: el
            # borde izquierdo real es el de reposo corrido lo mismo que el cuerpo.
            shift = left - HEAD_LEFT_REST
            x0 = HEAD_LEFT_REST + shift + HAT_DX
            y0 = row - (len(HAT) - 1)
            for dy, line in enumerate(HAT):
                for dx, ch in enumerate(line):
                    if ch == '.':
                        continue
                    x, y = x0 + dx, y0 + dy
                    if 0 <= x < small.width and 0 <= y < small.height:
                        small.putpixel((x, y), COLORS[ch])
        frames.append(small.resize(rgba.size, Image.NEAREST))

    # Paleta común: el índice 0 queda transparente, como en el original.
    pal = []
    for fr in frames:
        p = fr.convert('RGB').convert('P', palette=Image.ADAPTIVE, colors=255)
        # Reconstruimos con transparencia explícita
        out = Image.new('P', fr.size, 0)
        merged = Image.new('RGBA', fr.size, (0, 0, 0, 0))
        merged.paste(fr, (0, 0), fr)
        q = merged.convert('RGB').quantize(colors=254)
        qpal = q.getpalette()[: 254 * 3]
        out.putpalette([0, 0, 0] + qpal)
        alpha = merged.split()[3]
        qdata = q.load()
        odata = out.load()
        adata = alpha.load()
        for y in range(fr.height):
            for x in range(fr.width):
                odata[x, y] = 0 if adata[x, y] == 0 else qdata[x, y] + 1
        pal.append(out)
        del p
    pal[0].save(OUT, save_all=True, append_images=pal[1:], duration=durations,
                disposal=2, transparency=0, optimize=False)  # sin loop: entra una vez, como el original
    print(f'rodolfo fiesta {frames[0].size[0]}x{frames[0].size[1]} ({len(frames)} cuadros) -> {OUT}')


if __name__ == '__main__':
    main()
