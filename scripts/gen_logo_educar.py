"""Logo de educ.ar lab Mendoza redibujado en píxeles para PyCraft OS.

Los dibujos están a mano en esta grilla (1 letra = 1 píxel) y el círculo sale de
su ecuación. Escribe components/presentacion/logo-educar.ts con dos trazos: uno
por cada color del logo original (azul -> tinta fuerte, rojo -> tinta suave).

Uso: python scripts/gen_logo_educar.py
"""
W, H = 119, 38
g = [['.'] * W for _ in range(H)]


def poner(x, base, filas, c):
    """Dibuja una letra apoyada en la fila `base` (c='.' la cala)."""
    y0 = base - len(filas) + 1
    for j, f in enumerate(filas):
        for i, ch in enumerate(f):
            if ch == '#':
                g[y0 + j][x + i] = c


def r(*partes):
    out = []
    for p in partes:
        f, n = p if isinstance(p, tuple) else (p, 1)
        out += [f] * n
    return out


E = r('..#######..', '.#########.', '####...####', ('###.....###', 2), ('###########', 2),
      ('###........', 2), '####.......', '.##########', '..#########')
D = r(('........###', 5), '..#########', '.##########', '####...####', ('###.....###', 6),
      '####...####', '.##########', '..#########')
U = r(('###.....###', 9), '####...####', '.##########', '..#########')
C = r('..########', '.#########', '####......', ('###.......', 6), '####......', '.#########', '..########')
A = r('.########.', '.#########', ('.......###', 2), '.#########', '##########', ('###....###', 3),
      '###...####', '##########', '.#########')
R = r('###.#####', '#########', '####.....', ('###......', 9))
L = r(('##', 17))
A2 = r('.########.', '.#########', ('........##', 2), '..########', '.#########', ('##......##', 4),
       '.#########', '..########')
B = r(('##.........', 5), '#########..', '##########.', '##......###', ('##.......##', 6),
      '##......###', '##########.', '#########..')
m = {
    'M': r('##....##', '###..###', '########', ('##.##.##', 2), ('##....##', 5)),
    'e': r('.####.', ('##..##', 2), '######', ('##....', 2), '.#####'),
    'n': r('#####.', ('##..##', 6)),
    'd': r(('....##', 3), '.#####', ('##..##', 5), '.#####'),
    'o': r('.####.', ('##..##', 5), '.####.'),
    'z': r('######', '....##', '...##.', '..##..', '.##...', '##....', '######'),
    'a': r('.####.', '....##', '.#####', ('##..##', 3), '.#####'),
}

BASE = 22
CX, CY, RADIO = 69.5, 15.5, 16
PX, PY = 53.5, 20.5  # el punto de "educ.ar"
for y in range(H):
    for x in range(W):
        if (x - CX) ** 2 + (y - CY) ** 2 < RADIO ** 2 and (x - PX) ** 2 + (y - PY) ** 2 > 4.2 ** 2:
            g[y][x] = '#'
for x, letra in ((0, E), (13, D), (27, U), (40, C)):
    poner(x, BASE, letra, '#')
poner(59, BASE, A, '.')
poner(72, BASE, R, '.')
poner(52, BASE, r('.##.', ('####', 2), '.##.'), 'o')
for x, letra in ((90, L), (95, A2), (108, B)):
    poner(x, BASE, letra, 'o')
x = 0
for ch in 'Mendoza':
    poner(x, H - 1, m[ch], 'o')
    x += len(m[ch][0]) + 2


def trazo(c):
    d = ''
    for y in range(H):
        x = 0
        while x < W:
            if g[y][x] != c:
                x += 1
                continue
            x0 = x
            while x < W and g[y][x] == c:
                x += 1
            d += f'M{x0} {y}h{x - x0}v1h-{x - x0}z'
    return d


with open('components/presentacion/logo-educar.ts', 'w', encoding='utf-8', newline='\n') as f:
    f.write('// Generado por scripts/gen_logo_educar.py: no editar a mano.\n')
    f.write(f'export const LOGO_EDUCAR = {{\n  w: {W},\n  h: {H},\n')
    f.write("  /** educ.ar (azul en el original). */\n")
    f.write(f"  fuerte: '{trazo('#')}',\n")
    f.write("  /** El punto, lab y Mendoza (rojo en el original). */\n")
    f.write(f"  suave: '{trazo('o')}',\n}} as const\n")

if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:  # vista previa opcional
        from PIL import Image
        im = Image.new('RGB', (W, H))
        for y in range(H):
            for x in range(W):
                im.putpixel((x, y), {'.': (0, 0, 0), '#': (245, 245, 245), 'o': (163, 163, 163)}[g[y][x]])
        im.resize((W * 8, H * 8), Image.NEAREST).save(sys.argv[1])
