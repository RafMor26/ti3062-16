"""Arcana Manager · texturas repetibles (512x512) de personajes, súbditos y criaturas.

Cada material tiene un color (o gris claro, si el visor le pone el color del equipo o del elemento) y un mapa
de normales con el relieve fino: trama de la tela, poros del cuero, rayones del metal, mechones del pelaje,
grietas de la roca, escamas del draco, vetas de la madera.
Uso: python3 generar_texturas_pj.py <carpeta_salida>
"""
import os, sys
import numpy as np
from scipy import ndimage
from PIL import Image

SAL = sys.argv[1] if len(sys.argv) > 1 else '.'
os.makedirs(SAL, exist_ok=True)
N = 512
f32 = np.float32
yy, xx = np.meshgrid(np.arange(N, dtype=f32) / N, np.arange(N, dtype=f32) / N, indexing='ij')   # 0..1, repetible

def ruido(celdas, semilla):
    """Ruido suave repetible: rejilla aleatoria de celdas x celdas, interpolada con spline cúbica envolvente."""
    R = np.random.default_rng(semilla).random((celdas, celdas)).astype(f32)
    R = ndimage.spline_filter(R, order=3, mode='grid-wrap')
    return ndimage.map_coordinates(R, [yy * celdas, xx * celdas], order=3, mode='grid-wrap', prefilter=False).astype(f32)

def fbm(celdas, semilla, oct=4):
    s, a, t = 0, 1.0, 0
    for o in range(oct):
        s = s + a * ruido(celdas * 2 ** o, semilla + 17 * o); t += a; a *= 0.5
    return s / t

def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def voronoi(celdas, semilla):
    """Distancias F1, F2 (en celdas) y un id por celda, repetible."""
    J = np.random.default_rng(semilla).random((celdas, celdas, 2)).astype(f32)
    X, Y = xx * celdas, yy * celdas
    i0, j0 = np.floor(X).astype(int), np.floor(Y).astype(int)
    d1 = np.full(X.shape, 9, f32); d2 = np.full(X.shape, 9, f32); idn = np.zeros(X.shape, f32)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = i0 + di, j0 + dj
            px, py = i + J[j % celdas, i % celdas, 0], j + J[j % celdas, i % celdas, 1]
            d = np.hypot(X - px, Y - py); m = d < d1
            d2 = np.where(m, d1, np.minimum(d2, d)); idn = np.where(m, ((i % celdas) * 0.618 + (j % celdas) * 0.382) % 1, idn); d1 = np.where(m, d, d1)
    return d1, d2, idn

def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], f32)
def mezcla(a, b, w): w = np.asarray(w)[..., None]; return a * (1 - w) + b * w
def lleno(h): return np.broadcast_to(rgb(h), (N, N, 3)).astype(f32)

def guardar(nombre, color, alto, fuerza):
    Image.fromarray(np.clip(color, 0, 255).astype(np.uint8)).save(os.path.join(SAL, nombre + '_c.jpg'), quality=90)
    a = alto.astype(f32)
    gx = (np.roll(a, -1, 1) - np.roll(a, 1, 1)) * 0.5 * N
    gy = -(np.roll(a, -1, 0) - np.roll(a, 1, 0)) * 0.5 * N      # las filas bajan: +v es hacia arriba
    nx, ny = -gx * fuerza / N * 40, -gy * fuerza / N * 40
    nl = np.sqrt(nx ** 2 + ny ** 2 + 1)
    Image.fromarray(((np.stack([nx / nl, ny / nl, 1 / nl], -1) * 0.5 + 0.5) * 255).astype(np.uint8)).save(os.path.join(SAL, nombre + '_n.jpg'), quality=92)
    print(nombre)

# ---- tela (gris claro: el visor la tiñe con el color del equipo)
u, v = xx * 64, yy * 64
trama = 0.5 + 0.5 * np.sin(u * np.pi * 2) * np.sign(np.sin(v * np.pi)) ; urdimbre = 0.5 + 0.5 * np.sin(v * np.pi * 2) * np.sign(np.sin(u * np.pi))
hilo = np.maximum(trama, urdimbre)
var = fbm(8, 1)
alto = 0.6 * hilo + 0.4 * fbm(32, 2)
col = lleno('#f2f0ec') * (0.78 + 0.16 * hilo + 0.1 * var)[..., None]
guardar('tela', col, alto, 0.35)
# ---- tela oscura (capuchas, mangas)
guardar('tela_osc', lleno('#3a3842') * (0.75 + 0.2 * hilo + 0.15 * var)[..., None], alto, 0.35)
# ---- cuero
d1, d2, _ = voronoi(48, 3)
poro = suave(0.0, 0.25, d2 - d1)
arr = fbm(6, 4)
alto = 0.5 * poro + 0.3 * fbm(24, 5)
col = mezcla(lleno('#5d3b24'), lleno('#7a5233'), arr) * (0.8 + 0.25 * poro)[..., None]
rayas = suave(0.985, 1.0, np.abs(np.sin((xx * 3 + yy * 7 + fbm(4, 6) * 2) * np.pi * 6)))
col = col * (1 - 0.25 * rayas)[..., None]
guardar('cuero', col, alto - 0.2 * rayas, 0.5)
# ---- metal cepillado con rayones
cep = fbm(2, 7, 2) * 0.3 + ruido(1, 8) * 0 + np.random.default_rng(9).random((N, 1)).astype(f32) * 0.25
cep = np.broadcast_to(cep, (N, N)) + 0.15 * fbm(4, 10)
ray = np.zeros((N, N), f32)
rng = np.random.default_rng(11)
for _ in range(60):
    x0, y0, a, L = rng.random() * N, rng.random() * N, rng.random() * np.pi, 20 + rng.random() * 90
    t = np.linspace(0, L, int(L) * 2)
    px, py = (x0 + np.cos(a) * t).astype(int) % N, (y0 + np.sin(a) * t).astype(int) % N
    ray[py, px] = 1
ray = ndimage.gaussian_filter(ray, 0.6) > 0.15
col = lleno('#a9aeb6') * (0.75 + 0.35 * cep)[..., None]
col = np.where(ray[..., None], col * 1.25, col)
guardar('metal', col, 0.3 * cep - 0.3 * ray, 0.25)
# ---- oro
guardar('oro', lleno('#d3a23c') * (0.75 + 0.35 * cep)[..., None] * np.where(ray, 1.15, 1.0)[..., None], 0.3 * cep - 0.3 * ray, 0.25)
# ---- madera
veta = np.sin((yy * 6 + fbm(4, 12) * 1.8 + xx * 0.3) * np.pi * 14)
alto = 0.5 + 0.5 * veta
col = mezcla(lleno('#5b3a20'), lleno('#8a5f38'), 0.5 + 0.5 * veta) * (0.85 + 0.2 * fbm(16, 13))[..., None]
guardar('madera', col, alto * 0.6 + 0.2 * fbm(32, 14), 0.35)
# ---- piel (casi lisa, con leve variación)
col = mezcla(lleno('#e0b08a'), lleno('#d39a78'), fbm(6, 15)) * (0.95 + 0.08 * fbm(48, 16))[..., None]
guardar('piel', col, 0.3 * fbm(48, 16), 0.08)
# ---- pelo (mechones)
mech = np.sin((xx * 90 + fbm(6, 17) * 12) * np.pi) * 0.5 + 0.5
col = mezcla(lleno('#2f2016'), lleno('#5a3d26'), mech * 0.7 + 0.3 * fbm(8, 18))
guardar('pelo', col, mech, 0.4)
guardar('barba', mezcla(lleno('#c9c3b8'), lleno('#f4f1ea'), mech * 0.7 + 0.3 * fbm(8, 18)), mech, 0.4)
# ---- pelaje de lobo (mechones en una dirección, gris con puntas claras)
mech = np.sin((xx * 120 + fbm(5, 19) * 16 + yy * 8) * np.pi) * 0.5 + 0.5
punta = suave(0.6, 1.0, ruido(64, 20))
col = mezcla(mezcla(lleno('#4a4541'), lleno('#7a736b'), fbm(5, 21)), lleno('#c7c0b4'), punta * mech * 0.6) * (0.75 + 0.35 * mech)[..., None]
guardar('pelaje', col, mech * 0.8 + 0.2 * punta, 0.6)
guardar('pelaje_claro', mezcla(lleno('#a59d91'), lleno('#e3ddd2'), mech * 0.6 + 0.4 * punta) * (0.85 + 0.2 * mech)[..., None], mech, 0.6)
# ---- roca de las criaturas (con grietas)
d1, d2, idr = voronoi(6, 22)
grieta = 1 - suave(0.0, 0.06, d2 - d1)
gr = fbm(8, 23)
col = mezcla(lleno('#5f625f'), lleno('#8a8a83'), gr * 0.7 + idr * 0.3) * (0.8 + 0.3 * fbm(48, 24))[..., None]
col = mezcla(col, lleno('#2a2b2a'), grieta)
guardar('roca', col, gr * 0.6 - grieta * 0.6 + 0.2 * fbm(48, 24), 0.7)
guardar('musgo', mezcla(lleno('#3e5a28'), lleno('#6b8a3a'), fbm(16, 25)) * (0.8 + 0.3 * fbm(64, 26))[..., None], fbm(64, 26), 0.5)
# ---- escamas del draco (gris claro: el visor las tiñe con el color del elemento)
fila = np.floor(yy * 24)
ue = xx * 24 + 0.5 * (fila % 2)
fu, fv = ue - np.floor(ue), yy * 24 - fila
r = np.hypot(fu - 0.5, (fv - 0.2) * 1.2)
escama = 1 - suave(0.45, 0.6, r)
borde_e = suave(0.4, 0.55, r) * (1 - suave(0.55, 0.65, r))
col = lleno('#efe9e2') * (0.7 + 0.3 * escama - 0.25 * borde_e + 0.08 * fbm(8, 27))[..., None]
guardar('escamas', col, escama * (1 - fv) * 0.8, 0.6)
# ---- membrana de alas (venas)
d1, d2, _ = voronoi(5, 28)
vena = 1 - suave(0.0, 0.05, d2 - d1)
guardar('membrana', lleno('#e6ddd5') * (0.8 + 0.15 * fbm(8, 29) - 0.3 * vena)[..., None], vena * 0.6, 0.4)
# ---- caparazón de escarabajo (quitina con estrías y brillo)
estria = 0.5 + 0.5 * np.sin(xx * np.pi * 40)
col = mezcla(lleno('#173f49'), lleno('#2b6a75'), fbm(4, 30) * 0.6 + estria * 0.3) * (0.85 + 0.2 * fbm(64, 31))[..., None]
guardar('caparazon', col, estria * 0.4 + 0.2 * fbm(64, 31), 0.4)
guardar('oscuro', lleno('#24201d') * (0.8 + 0.3 * fbm(32, 32))[..., None], fbm(32, 32), 0.3)
guardar('hueso', mezcla(lleno('#d9cdb0'), lleno('#f1e8d2'), fbm(8, 33)) * (0.9 + 0.1 * fbm(64, 34))[..., None], fbm(64, 34) * 0.4, 0.3)
