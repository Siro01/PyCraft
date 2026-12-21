# ════════════════════════════════════════════════════════════════════════════
#  EL JUEGO: de acá para abajo está la máquina que hace pelear a las cartas.
#  Podés leerla, cambiarla y romperla: si algo falla, bajá el archivo de nuevo.
# ════════════════════════════════════════════════════════════════════════════

import contextlib
import io
import random
import sqlite3
import sys
import time

COLORES = REGLAS["colores"]
MARCAS = {"comun": 1, "rara": 2, "epica": 3, "legendaria": 4}


# ─── Tu reino: las cartas viven en una tabla de SQL, como en PyCraft ─────────

def _entre_comillas(nombre):
    return '"' + str(nombre).replace('"', '""') + '"'


def _armar_reino():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    columnas = list(CARTAS[0].keys())
    con.execute("CREATE TABLE cartas (" + ", ".join(_entre_comillas(c) for c in columnas) + ")")
    huecos = ", ".join("?" for _ in columnas)
    for fila in CARTAS:
        con.execute("INSERT INTO cartas VALUES (" + huecos + ")", [fila.get(c) for c in columnas])
    con.execute("CREATE TABLE reglas (rareza TEXT, poder_max INTEGER, max_cartas INTEGER)")
    con.executemany("INSERT INTO reglas VALUES (?, ?, ?)", REGLAS["rarezas"])
    con.execute("CREATE TABLE economia (clave TEXT, valor INTEGER)")
    con.executemany("INSERT INTO economia VALUES (?, ?)", REGLAS["economia"])
    con.commit()
    con.execute("PRAGMA query_only = ON")
    return con


_REINO = _armar_reino()


def mi_reino(orden):
    """Le pide datos a tu reino con SQL. Cada fila se lee por nombre: fila["poder"]"""
    return _REINO.execute(orden).fetchall()


def _carta_de_repuesto(fila):
    return f"| {fila['nombre']} · poder {fila['poder']} · {fila['color']} |"


def correr_codigo():
    """Corre TU_CODIGO y devuelve (lo que imprimió, el error o None, tu función carta)."""
    salida = io.StringIO()
    ambiente = {"__name__": "tu_codigo", "mi_reino": mi_reino, "input": lambda *a: ""}
    hasta = time.time() + 3

    def freno(marco, evento, dato):
        if time.time() > hasta:
            raise TimeoutError("tu código tardó demasiado (¿un while que no termina?)")
        return freno

    error, carta = None, None
    try:
        with contextlib.redirect_stdout(salida):
            sys.settrace(freno)
            exec(compile(TU_CODIGO, "tu_codigo", "exec"), ambiente)
            propia = ambiente.get("carta")
            if callable(propia) and all(str(f["nombre"]) in str(propia(f)) for f in mi_reino("SELECT * FROM cartas")):
                carta = propia
    except BaseException as e:
        error = f"{type(e).__name__}: {e}"
    finally:
        sys.settrace(None)
    return salida.getvalue(), error, carta or _carta_de_repuesto


# ─── Las reglas de la pelea ──────────────────────────────────────────────────

def le_gana(a, b):
    """¿El color a le gana al color b? En círculo: liso, rayas, damero, ondas."""
    return a in COLORES and COLORES[(COLORES.index(a) + 1) % len(COLORES)] == b


def mas_fuerte(mano):
    return max(mano, key=lambda c: c["poder"])


def decidir(estilo, mano, mano_rival):
    """Qué carta juega la compu."""
    if estilo == "azar":
        return random.choice(mano)
    if estilo == "astuta":
        temida = mas_fuerte(mano_rival)
        sirven = [c for c in mano if le_gana(c["color"], temida["color"]) and c["poder"] + REGLAS["ventaja"] > temida["poder"]]
        if sirven:
            return min(sirven, key=lambda c: c["poder"])
    return mas_fuerte(mano)


class Partida:
    def __init__(self, rival):
        self.rival = rival
        self.yo = [dict(c) for c in CARTAS]
        self.cpu = [dict(c) for c in rival["cartas"]]
        self.total = min(REGLAS["rondas"], len(self.yo), len(self.cpu))
        self.ronda = 0
        self.puntos_yo = self.puntos_cpu = 0
        self.elegida = decidir(rival["estilo"], self.cpu, self.yo)

    @property
    def termino(self):
        return self.ronda >= self.total

    def jugar(self, mia):
        suya = self.elegida
        poder_yo = mia["poder"] + (REGLAS["ventaja"] if le_gana(mia["color"], suya["color"]) else 0)
        poder_cpu = suya["poder"] + (REGLAS["ventaja"] if le_gana(suya["color"], mia["color"]) else 0)
        gana = "yo" if poder_yo > poder_cpu else "cpu" if poder_cpu > poder_yo else "empate"
        self.puntos_yo += gana == "yo"
        self.puntos_cpu += gana == "cpu"
        self.yo.remove(mia)
        self.cpu.remove(suya)
        self.ronda += 1
        if not self.termino:
            self.elegida = decidir(self.rival["estilo"], self.cpu, self.yo)
        return {"mia": mia, "suya": suya, "poder_yo": poder_yo, "poder_cpu": poder_cpu, "gana": gana}

    @property
    def resultado(self):
        if self.puntos_yo == self.puntos_cpu:
            return "empate"
        return "yo" if self.puntos_yo > self.puntos_cpu else "cpu"


# ─── La ventana ──────────────────────────────────────────────────────────────

PAPEL, FONDO, GRIS, MEDIO, TINTA = "#000000", "#171717", "#525252", "#A3A3A3", "#F5F5F5"
ANCHO, ALTO = 960, 640

CARA_ARQUITECTO = ["03111130", "11111111", "11211211", "31111113", "11333311", "11111111", "01100110", "01011010"]
GRISES_CARA = {"1": TINTA, "2": PAPEL, "3": MEDIO}


# El mismo color, en chico (6 × 6): el ícono de cada carta.
ICONOS = {
    "liso": ["......"] * 6,
    "rayas": ["######", "......"] * 3,
    "damero": ["##..##", "##..##", "..##..", "..##..", "##..##", "##..##"],
    "ondas": [".#..#.", "#.##.#", "......", ".#..#.", "#.##.#", "......"],
}


def trama(color, x, y):
    """La trama de fondo de cada color de batalla."""
    if color == "rayas":
        return y % 4 == 0
    if color == "damero":
        return (x // 2 + y // 2) % 2 == 0
    if color == "ondas":
        return y % 4 == (0, 1, 2, 1)[x % 4]
    return False


class Juego:
    def __init__(self, tk, tkfont):
        self.tk = tk
        self.raiz = tk.Tk()
        self.raiz.title(f"PyCraft · {TITULO}")
        self.raiz.configure(bg=PAPEL)
        # Todo se dibuja en 960 × 640 y se agranda según la pantalla, de a cuartos.
        entra = min(self.raiz.winfo_screenwidth() * 0.94 / ANCHO, self.raiz.winfo_screenheight() * 0.84 / ALTO)
        self.s = max(0.5, min(3, int(entra * 4) / 4))
        ancho, alto = int(ANCHO * self.s), int(ALTO * self.s)
        x = (self.raiz.winfo_screenwidth() - ancho) // 2
        y = max(0, (self.raiz.winfo_screenheight() - alto) // 3)
        self.raiz.geometry(f"{ancho}x{alto}+{x}+{y}")
        self.raiz.resizable(False, False)
        self.c = tk.Canvas(self.raiz, width=ancho, height=alto, bg=PAPEL, highlightthickness=0)
        self.c.pack()
        familias = set(tkfont.families(self.raiz))
        self.familia = next((f for f in ("Cascadia Mono", "Consolas", "Menlo", "DejaVu Sans Mono") if f in familias), "Courier")
        self.tkfont = tkfont
        self.fuentes, self.imagenes, self.acciones = {}, {}, {}
        self.derrotas = 0
        self.turno = 0  # cambia en cada pantalla: así un temporizador viejo no dibuja en la nueva
        self.salida, self.error, self.carta = correr_codigo()
        self.raiz.bind("<Key>", self.tecla)
        self.menu()

    # ── Dibujar ──────────────────────────────────────────────────────────────

    def fuente(self, tam, negrita=True):
        clave = (tam, negrita)
        if clave not in self.fuentes:
            self.fuentes[clave] = self.tkfont.Font(family=self.familia, size=-max(8, int(tam * self.s)), weight="bold" if negrita else "normal")
        return self.fuentes[clave]

    def caja(self, x, y, w, h, relleno=PAPEL, borde=TINTA, grosor=2, tags=()):
        s, g = self.s, max(1, int(grosor * self.s)) if grosor else 0
        self.c.create_rectangle(x * s, y * s, (x + w) * s, (y + h) * s, fill=relleno, outline=borde if g else "", width=g, tags=tags)

    def texto(self, x, y, t, tam=16, color=TINTA, ancla="nw", negrita=True, tags=()):
        self.c.create_text(x * self.s, y * self.s, text=t, font=self.fuente(tam, negrita), fill=color, anchor=ancla, justify="center" if ancla in ("n", "center") else "left", tags=tags)

    def recortar(self, t, tam, ancho, renglones=1):
        """Parte un nombre en renglones que entran en la carta."""
        f, lugar, filas, resto = self.fuente(tam), ancho * self.s, [], str(t).split()
        while resto and len(filas) < renglones:
            fila = resto.pop(0)
            while resto and f.measure(fila + " " + resto[0]) <= lugar:
                fila += " " + resto.pop(0)
            if f.measure(fila) > lugar or (resto and len(filas) == renglones - 1):
                while fila and f.measure(fila + "…") > lugar:
                    fila = fila[:-1]
                fila += "…"
            filas.append(fila)
        return "\n".join(filas)

    def imagen(self, clave, filas, celda):
        """Un dibujo de píxeles (filas de colores) agrandado sin suavizar."""
        if clave not in self.imagenes:
            chica = self.tk.PhotoImage(master=self.raiz, width=len(filas[0]), height=len(filas))
            chica.put(" ".join("{" + " ".join(f) + "}" for f in filas))
            self.imagenes[clave] = chica.zoom(celda)
        return self.imagenes[clave]

    def dibujo(self, x, y, lado, carta, dibujos, quien, tags=()):
        """El dibujo de la carta sobre la trama de su color, centrado en un cuadrado."""
        celda = max(1, int(lado * self.s / 16))
        p = dibujos.get(carta["id"], "")
        filas = []
        for fy in range(16):
            fila = []
            for fx in range(16):
                ch = p[fy * 16 + fx] if len(p) == 256 else "."
                fila.append(PALETA.get(ch) or ("#3A3A3A" if trama(carta["color"], fx, fy) else FONDO))
            filas.append(fila)
        img = self.imagen((quien, carta["id"], celda), filas, celda)
        self.c.create_image((x + lado / 2) * self.s, (y + lado / 2) * self.s, image=img, tags=tags)
        if len(p) != 256 or not p.strip("."):
            self.texto(x + lado / 2, y + lado / 2, str(carta["nombre"])[:1].upper(), lado * 0.6, TINTA, "center", tags=tags)

    def icono_color(self, x, y, color, lado=16, tags=()):
        celda = max(1, int(lado * self.s / 8))
        dentro = ICONOS.get(color, ICONOS["liso"])
        filas = [[TINTA if x0 in (0, 7) or y0 in (0, 7) or dentro[y0 - 1][x0 - 1] == "#" else PAPEL for x0 in range(8)] for y0 in range(8)]
        img = self.imagen(("icono", color, celda), filas, celda)
        self.c.create_image(x * self.s, y * self.s, image=img, anchor="nw", tags=tags)

    def carta_en(self, x, y, lado, carta, dibujos, quien, tags=(), renglones=2):
        """Una carta boca arriba. `lado` es el tamaño del dibujo; el resto sale de ahí."""
        w, h = self.medidas(lado, renglones)
        tam = 11 if lado < 72 else 13 if lado < 100 else 16
        borde = MARCAS.get(carta["rareza"], 1)
        self.caja(x, y, w, h, PAPEL, TINTA, 2, tags)
        if borde > 1:
            self.caja(x + 4, y + 4, w - 8, h - 8, "", TINTA, 1, tags)
        self.icono_color(x + 8, y + 8, carta["color"], 16, tags)
        if lado >= 72:
            self.texto(x + 27, y + 16, carta["color"], 11, MEDIO, "w", tags=tags)
        self.caja(x + w - 36, y + 6, 30, 20, TINTA, TINTA, 0, tags)
        self.texto(x + w - 21, y + 16, str(carta["poder"]), 17, PAPEL, "center", tags=tags)
        self.dibujo(x + (w - lado) / 2, y + 30, lado, carta, dibujos, quien, tags)
        self.texto(x + w / 2, y + 34 + lado, self.recortar(carta["nombre"], tam, w - 14, renglones), tam, TINTA, "n", tags=tags)
        for i in range(borde):
            self.caja(x + w / 2 - borde * 5 + i * 10 + 2, y + h - 13, 6, 6, TINTA, TINTA, 0, tags)

    def medidas(self, lado, renglones=2):
        tam = 11 if lado < 72 else 13 if lado < 100 else 16
        return lado + 32, lado + 52 + int(tam * 1.4) * renglones

    def dorso(self, x, y, lado, tags=(), renglones=2):
        w, h = self.medidas(lado, renglones)
        self.caja(x, y, w, h, PAPEL, TINTA, 2, tags)
        for i in range(8, int(min(w, h) / 2) - 4, 12):
            self.caja(x + i, y + i, w - 2 * i, h - 2 * i, "", GRIS, 2, tags)

    def boton(self, x, y, w, h, t, accion, lleno=False, tam=18, tecla=None):
        tag = f"b{len(self.acciones)}"
        frente, atras = (PAPEL, TINTA) if lleno else (TINTA, PAPEL)
        self.caja(x + 4, y + 4, w, h, GRIS, GRIS, 0, (tag,))
        self.caja(x, y, w, h, atras, TINTA, 2, (tag, tag + "f"))
        self.texto(x + w / 2, y + h / 2, t, tam, frente, "center", tags=(tag, tag + "t"))
        self.tocable(tag, accion, tecla)
        self.c.tag_bind(tag, "<Enter>", lambda e: (self.c.itemconfig(tag + "f", fill=frente), self.c.itemconfig(tag + "t", fill=atras), self.c.config(cursor="hand2")))
        self.c.tag_bind(tag, "<Leave>", lambda e: (self.c.itemconfig(tag + "f", fill=atras), self.c.itemconfig(tag + "t", fill=frente), self.c.config(cursor="")))

    def tocable(self, tag, accion, tecla=None):
        self.acciones[tecla or tag] = accion
        self.c.tag_bind(tag, "<Button-1>", lambda e: accion())

    def tecla(self, e):
        accion = self.acciones.get(e.keysym.lower()) or self.acciones.get(e.char)
        if accion:
            accion()

    def limpiar(self):
        self.turno += 1
        self.c.delete("all")
        self.c.config(cursor="")
        self.acciones = {}

    def despues(self, ms, accion):
        turno = self.turno
        self.raiz.after(ms, lambda: accion() if turno == self.turno else None)

    def barra(self, t, derecha=""):
        self.caja(0, 0, ANCHO, 34, TINTA, TINTA, 0)
        self.texto(14, 17, t, 17, PAPEL, "w")
        self.texto(ANCHO - 14, 17, derecha, 15, PAPEL, "e")

    # ── Pantallas ────────────────────────────────────────────────────────────

    def menu(self):
        self.limpiar()
        self.barra("PYCRAFT OS", ALIAS)
        self.texto(ANCHO / 2, 78, self.recortar(TITULO, 44, 880), 44, TINTA, "center")
        self.texto(ANCHO / 2, 118, self.recortar(LEMA, 17, 880), 17, MEDIO, "center", False)
        w, h = self.medidas(80)
        x = (ANCHO - (w * len(CARTAS) + 12 * (len(CARTAS) - 1))) / 2
        for c in CARTAS:
            self.carta_en(x, 150, 80, c, DIBUJOS, "yo")
            x += w + 12
        self.texto(ANCHO / 2, 374, "¿CONTRA QUIÉN PELEÁS?", 22, TINTA, "center")
        jefe = RIVALES[-1]
        self.boton(290, 402, 380, 64, "1  " + jefe["titulo"].upper(), lambda: self.empezar(jefe), True, 26, "1")
        for i, r in enumerate(RIVALES[:-1]):
            self.boton(120 + i * 245, 488, 230, 44, f"{i + 2}  {r['titulo']}", lambda r=r: self.empezar(r), False, 17, str(i + 2))
        self.boton(380, 562, 200, 40, "C  VER MI CÓDIGO", self.ver_codigo, False, 15, "c")

    def ver_codigo(self):
        self.limpiar()
        self.barra("MI_CODIGO.PY", "está en este mismo archivo, arriba de todo")
        for x, t, cuerpo in ((20, "TU CÓDIGO", TU_CODIGO.strip() or "# Todavía no hay código guardado"),
                             (490, "LO QUE IMPRIME", (self.salida + ("\n" + self.error if self.error else "")).strip() or "(nada)")):
            self.texto(x, 48, t, 16, MEDIO)
            marco = self.tk.Text(self.c, font=self.fuente(14, False), bg=FONDO, fg=TINTA, relief="flat", wrap="none", padx=10, pady=8,
                                 highlightthickness=2, highlightbackground=TINTA, highlightcolor=TINTA, insertbackground=TINTA)
            marco.insert("1.0", cuerpo)
            marco.config(state="disabled")
            self.c.create_window(x * self.s, 74 * self.s, anchor="nw", width=450 * self.s, height=490 * self.s, window=marco)
        self.boton(380, 584, 200, 40, "VOLVER", self.menu, True, 17, "escape")

    def empezar(self, rival):
        self.partida = Partida(rival)
        self.mesa()

    def mesa(self):
        self.limpiar()
        p = self.partida
        self.barra(f"VOS {p.puntos_yo}  ·  {p.puntos_cpu} {p.rival['titulo'].upper()}", f"RONDA {p.ronda + 1} DE {p.total}")
        self.mano_rival([c for c in p.cpu if c is not p.elegida])
        # Su carta ya está elegida, boca abajo.
        self.dorso(530, 192, 104)
        secreto = p.rival["estilo"] == "azar" and p.rival is RIVALES[-1] and self.derrotas < 2
        if not secreto:
            self.texto(690, 270, "VA A JUGAR", 14, MEDIO)
            self.icono_color(690, 294, p.elegida["color"], 24)
            self.texto(722, 296, p.elegida["color"], 20)
        self.caja(294, 192, *self.medidas(104), "", GRIS, 2)
        self.texto(294 + 68, 290, "ELEGÍ", 20, MEDIO, "center")
        self.circulo()
        w, h = self.medidas(72)
        x = (ANCHO - (w * len(p.yo) + 14 * (len(p.yo) - 1))) / 2
        for i, c in enumerate(p.yo):
            tag = f"mano{i}"
            self.carta_en(x, 456, 72, c, DIBUJOS, "yo", (tag,))
            self.tocable(tag, lambda c=c: self.elegir(c), str(i + 1))
            self.c.tag_bind(tag, "<Enter>", lambda e, t=tag: self.levantar(t, -8))
            self.c.tag_bind(tag, "<Leave>", lambda e, t=tag: self.levantar(t, 8))
            x += w + 14
        self.acciones["escape"] = self.menu

    def levantar(self, tag, dy):
        # <Leave> también llega si la carta no estaba levantada: se anota cuáles lo están.
        arriba = getattr(self, "arriba", None)
        if dy < 0 and arriba != (self.turno, tag):
            self.arriba = (self.turno, tag)
            self.c.move(tag, 0, dy * self.s)
            self.c.config(cursor="hand2")
        elif dy > 0 and arriba == (self.turno, tag):
            self.arriba = None
            self.c.move(tag, 0, dy * self.s)
            self.c.config(cursor="")

    def mano_rival(self, cartas):
        w, h = self.medidas(48, 1)
        x = (ANCHO - (w * len(cartas) + 10 * (len(cartas) - 1))) / 2
        for c in cartas:
            self.carta_en(x, 48, 48, c, self.partida.rival["dibujos"], self.partida.rival["id"], renglones=1)
            x += w + 10

    def circulo(self, activo=None):
        """liso › rayas › damero › ondas › liso. Se enciende el que sumó."""
        self.texto(24, 262, f"LE GANA (+{REGLAS['ventaja']})", 14, MEDIO)
        for i, color in enumerate(COLORES):
            y = 288 + i * 26
            otro = COLORES[(i + 1) % len(COLORES)]
            if activo == color:
                self.caja(20, y - 4, 206, 26, TINTA, TINTA, 0)
            self.icono_color(26, y, color)
            self.texto(50, y + 1, f"{color} › {otro}", 14, PAPEL if activo == color else TINTA)

    def elegir(self, mia):
        self.acciones = {}
        p = self.partida
        resto_cpu = [c for c in p.cpu if c is not p.elegida]
        r = p.jugar(mia)
        self.limpiar()
        self.barra(f"VOS {p.puntos_yo - (r['gana'] == 'yo')}  ·  {p.puntos_cpu - (r['gana'] == 'cpu')} {p.rival['titulo'].upper()}", f"RONDA {p.ronda} DE {p.total}")
        self.mano_rival(resto_cpu)
        self.circulo()
        w, h = self.medidas(72)
        x = (ANCHO - (w * len(p.yo) + 14 * (len(p.yo) - 1))) / 2
        for c in p.yo:
            self.carta_en(x, 456, 72, c, DIBUJOS, "yo")
            x += w + 14
        self.voltear(r, 0)

    def voltear(self, r, paso):
        """El volteo: la carta se angosta de dorso y se abre de frente."""
        self.c.delete("centro")
        w, h = self.medidas(104)
        anchos = [1, 0.6, 0.2, 0.2, 0.6]
        if paso < len(anchos):
            for x in (294, 530):
                a = w * anchos[paso]
                self.caja(x + (w - a) / 2, 192, a, h, PAPEL if paso < 3 else FONDO, TINTA, 2, ("centro",))
            self.despues(70, lambda: self.voltear(r, paso + 1))
            return
        self.carta_en(294, 192, 104, r["mia"], DIBUJOS, "yo", ("centro",))
        self.carta_en(530, 192, 104, r["suya"], self.partida.rival["dibujos"], self.partida.rival["id"], ("centro",))
        self.texto(480, 290, "VS", 28, MEDIO, "center", tags=("centro",))
        self.despues(450, lambda: self.chocar(r))

    def chocar(self, r):
        mia, suya = r["mia"], r["suya"]
        ventaja = mia["color"] if le_gana(mia["color"], suya["color"]) else suya["color"] if le_gana(suya["color"], mia["color"]) else None
        if ventaja:
            self.circulo(ventaja)
        self.c.delete("centro")
        self.carta_en(294, 192, 104, mia, DIBUJOS, "yo", ("centro", "mia"))
        self.carta_en(530, 192, 104, suya, self.partida.rival["dibujos"], self.partida.rival["id"], ("centro", "suya"))
        self.texto(480, 262, str(r["poder_yo"]), 40, TINTA if r["gana"] != "cpu" else GRIS, "center")
        self.texto(480, 292, "contra", 13, MEDIO, "center", False)
        self.texto(480, 322, str(r["poder_cpu"]), 40, TINTA if r["gana"] != "yo" else GRIS, "center")
        cartel = {"yo": "¡PUNTO PARA VOS!", "cpu": "PUNTO DEL RIVAL", "empate": "EMPATE"}[r["gana"]]
        self.texto(480, 412, cartel, 24, TINTA, "center")
        if r["gana"] != "empate":
            pierde = "suya" if r["gana"] == "yo" else "mia"
            for i, dx in enumerate((6, -10, 8, -4)):
                self.despues(50 * i, lambda dx=dx: self.c.move(pierde, dx * self.s, 0))
        # Sigue solo, o antes con un clic o la barra.
        seguir = self.fin if self.partida.termino else self.mesa
        self.acciones["space"] = self.acciones["return"] = seguir
        self.despues(1900, seguir)

    def fin(self):
        self.limpiar()
        p = self.partida
        es_jefe = p.rival is RIVALES[-1]
        gano = p.resultado == "yo"
        if es_jefe and not gano:
            self.derrotas += 1
        self.barra("FIN DEL DUELO", p.rival["titulo"].upper())
        if es_jefe:
            filas = [[GRISES_CARA.get(ch, PAPEL) if not (gano and (x + y) % 3 == 0) else PAPEL for x, ch in enumerate(f)] for y, f in enumerate(CARA_ARQUITECTO)]
            celda = int(20 * self.s)
            self.c.create_image(ANCHO / 2 * self.s, 160 * self.s, image=self.imagen(("cara", gano, celda), filas, celda))
        cartel = {"yo": "¡VENCISTE AL ARQUITECTO!" if es_jefe else "¡GANASTE!", "cpu": "ESTA VEZ NO", "empate": "EMPATE"}[p.resultado]
        self.texto(ANCHO / 2, 300, cartel, 54, TINTA, "center")
        self.texto(ANCHO / 2, 358, f"{p.puntos_yo} a {p.puntos_cpu}", 30, MEDIO, "center")
        if es_jefe and self.derrotas == 2 and not gano:
            self.texto(ANCHO / 2, 400, "Te ayudo: ahora vas a ver qué color va a jugar.", 17, MEDIO, "center", False)
        self.boton(250, 446, 220, 54, "REVANCHA", lambda: self.empezar(p.rival), True, 22, "return")
        self.boton(490, 446, 220, 54, "OTRO RIVAL", self.menu, False, 20, "escape")
        if gano:
            self.confeti([[random.randrange(ANCHO), random.randrange(-300, 0), random.choice((6, 8, 12)), random.randrange(6, 14)] for _ in range(70)], 0)

    def confeti(self, papelitos, paso):
        self.c.delete("confeti")
        if paso > 90:
            return
        for i, p in enumerate(papelitos):
            p[1] += p[3]
            if p[1] > 34:
                self.caja(p[0], p[1], p[2], p[2], (TINTA, MEDIO, GRIS)[i % 3], "", 0, ("confeti",))
        self.c.tag_lower("confeti")
        self.despues(40, lambda: self.confeti(papelitos, paso + 1))


# ─── Sin ventana: la misma pelea en la consola ───────────────────────────────

def en_consola():
    salida, error, carta = correr_codigo()
    print(f"\n{TITULO} · {ALIAS}\n{LEMA}\n")
    for fila in mi_reino("SELECT * FROM cartas ORDER BY poder DESC"):
        print(carta(fila))
    while True:
        print("\n¿Contra quién peleás?")
        for i, r in enumerate(RIVALES):
            print(f"  {i + 1}. {r['titulo']}")
        p = Partida(RIVALES[_pedir(len(RIVALES))])
        while not p.termino:
            print(f"\nRonda {p.ronda + 1} de {p.total} · Vos {p.puntos_yo} a {p.puntos_cpu}")
            for i, c in enumerate(p.yo):
                print(f"  {i + 1}. {c['nombre']} · poder {c['poder']} · {c['color']}")
            r = p.jugar(p.yo[_pedir(len(p.yo))])
            print(f"  {r['mia']['nombre']} ({r['poder_yo']}) contra {r['suya']['nombre']} ({r['poder_cpu']})")
            print({"yo": "  ¡Punto para vos!", "cpu": "  Punto del rival.", "empate": "  Empate."}[r["gana"]])
        print({"yo": "\n¡GANASTE!", "cpu": "\nEsta vez no. ¡Revancha!", "empate": "\nEmpate."}[p.resultado], f"{p.puntos_yo} a {p.puntos_cpu}")


def _pedir(n):
    while True:
        t = input(f"Elegí del 1 al {n} (o 'salir'): ").strip().lower()
        if t == "salir":
            raise SystemExit
        if t.isdigit() and 1 <= int(t) <= n:
            return int(t) - 1


def principal():
    for flujo in (sys.stdout, sys.stderr):
        if flujo and hasattr(flujo, "reconfigure"):
            flujo.reconfigure(errors="replace")
    if "--consola" in sys.argv:
        return en_consola()
    try:
        import tkinter as tk
        from tkinter import font as tkfont
        try:  # En Windows, que se vea nítido en pantallas con zoom.
            import ctypes
            ctypes.windll.shcore.SetProcessDpiAwareness(1)
        except Exception:
            pass
        juego = Juego(tk, tkfont)
    except Exception as e:
        print(f"No se pudo abrir la ventana ({e}). Jugamos acá:")
        return en_consola()
    juego.raiz.mainloop()


if __name__ == "__main__":
    try:
        principal()
    except (KeyboardInterrupt, EOFError):
        pass
