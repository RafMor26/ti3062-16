"""Arcana Manager · genera el relieve y las texturas del Valle de Arcana para Blender.

Salida (en la carpeta indicada):
  terreno_altura.npy   alturas 257x257 (metros) para la malla del terreno en Blender
  arena-altura.bin     las mismas alturas en Uint16 para que el visor 3D apoye a los personajes en el suelo
  terreno_color.jpg    textura de color 4096x4096 (carriles empedrados, bases de losa, jungla, roca, río)
  terreno_normal.jpg   mapa de normales 2048x2048 con el detalle fino (juntas, grietas, roca)
  piedra_color.jpg / piedra_normal.jpg   muro de sillares repetible (muralla y torres)
  agua_color.jpg       superficie del río repetible
  arboles.json         posición, escala y giro de cada árbol

Mismas coordenadas que Blender: x a la derecha, y hacia arriba; el mapa jugable va de -50 a 50 y el terreno
llega a ±64 para dejar un bosque alrededor de la muralla. Todo sale de semillas fijas: siempre igual.
Uso: python3 generar_terreno.py <carpeta_salida>
"""
import json, sys, os
import numpy as np
from scipy import ndimage
from PIL import Image

L = 64.0                                   # medio lado del terreno
SAL = sys.argv[1] if len(sys.argv) > 1 else '.'
os.makedirs(SAL, exist_ok=True)
f32 = np.float32

# ---------------------------------------------------------------- ruido
_capas = {}
def ruido(X, Y, celda, semilla, envolver=None):
    """Ruido suave (spline cúbica sobre una rejilla aleatoria), 0..1. Con envolver=periodo queda repetible."""
    clave = (celda, semilla, envolver)
    if clave not in _capas:
        g = int(round(envolver / celda)) if envolver else int(2 * L / celda) + 6
        R = np.random.default_rng(semilla).random((g, g)).astype(f32)
        _capas[clave] = ndimage.spline_filter(R, order=3, mode='grid-wrap' if envolver else 'mirror'), g
    R, g = _capas[clave]
    if envolver:
        c = [(Y % envolver) / celda, (X % envolver) / celda]
        return ndimage.map_coordinates(R, c, order=3, mode='grid-wrap', prefilter=False).astype(f32)
    c = [(Y + L) / celda + 2, (X + L) / celda + 2]
    return ndimage.map_coordinates(R, c, order=3, mode='mirror', prefilter=False).astype(f32)

def fbm(X, Y, celda, semilla, octavas=4, envolver=None):
    s, a, tot = 0, 1.0, 0
    for o in range(octavas):
        s = s + a * ruido(X, Y, celda / 2 ** o, semilla + 31 * o, envolver); tot += a; a *= 0.5
    return s / tot

def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def dist_seg(X, Y, a, b):
    ax, ay = a; bx, by = b; dx, dy = bx - ax, by - ay
    t = np.clip(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
    return np.hypot(X - (ax + t * dx), Y - (ay + t * dy))

def dist_linea(X, Y, pts):
    return np.minimum.reduce([dist_seg(X, Y, pts[i], pts[i + 1]) for i in range(len(pts) - 1)])

# ---------------------------------------------------------------- trazado (igual que arena3d.js)
LINEAS = [[(-42, -34), (-42, 42), (34, 42)], [(-34, -34), (34, 34)], [(-34, -42), (42, -42), (42, 34)]]
BASES = [(-41, -41), (41, 41)]
NUCLEOS = [(-43, -43), (43, 43)]
FOSOS = [(17, -17), (-17, 17)]
CAMP_AZUL = [(-27, 6), (-8, -27), (-22, -14)]
CAMP = CAMP_AZUL + [(-x, -y) for x, y in CAMP_AZUL]
# senderos de la jungla: caminos de tierra que unen campamentos, líneas, base y fosos (por aquí caminan los campeones)
SEND_AZUL = [
    [(-42, -14), (-22, -14), (-27, 6), (-42, 6)],      # línea superior ↔ escarabajos ↔ lobos ↔ línea superior
    [(-27, 6), (-17, 17), (-17, 42)],                  # lobos ↔ foso del coloso ↔ línea superior
    [(-17, 17), (-42, 22)],                            # foso del coloso ↔ línea superior
    [(-33, -27), (-22, -14), (-15, -15)],              # salida de la base ↔ escarabajos ↔ línea central
    [(-27, 6), (-9, -1)],                              # lobos ↔ línea central
    [(-27, -36), (-8, -27), (-15, -15)],               # salida de la base ↔ gólem ↔ línea central
    [(-8, -42), (-8, -27), (5, -21), (17, -17)],        # línea inferior ↔ gólem ↔ foso del draco
    [(17, -17), (17, -42)],                            # foso del draco ↔ línea inferior
    [(5, -21), (1, -1)],                               # gólem ↔ centro del mapa
]
SENDEROS = SEND_AZUL + [[(-x, -y) for x, y in s] for s in SEND_AZUL]

def superficie(X, Y, detalle=True):
    """Todo lo que describe el suelo en (X, Y): altura, máscaras de cada zona y patrones."""
    S = {}
    dl = np.minimum.reduce([dist_linea(X, Y, p) for p in LINEAS])
    dr = np.abs(X + Y) / np.sqrt(2) + 0.9 * (ruido(X, Y, 6, 7) - 0.5)
    db = np.minimum.reduce([np.hypot(X - bx, Y - by) for bx, by in BASES])
    df = np.minimum.reduce([np.hypot(X - fx, Y - fy) for fx, fy in FOSOS])
    dc = np.minimum.reduce([np.hypot(X - cx, Y - cy) for cx, cy in CAMP])
    ds = np.minimum.reduce([dist_linea(X, Y, s) for s in SENDEROS])
    dn = np.minimum.reduce([np.hypot(X - nx, Y - ny) for nx, ny in NUCLEOS])
    m = np.maximum(np.abs(X), np.abs(Y))
    dentro = 1 - suave(46, 48.5, m)
    afuera = suave(52.5, 53.5, m)
    borde = ruido(X, Y, 1.5, 3) - 0.5
    # despeje: 0 donde no puede haber roca (carriles, río, bases, fosos, campamentos, senderos)
    c = np.minimum.reduce([suave(4.2, 5.0, dl + borde), suave(4.8, 5.6, dr), suave(19, 21, db), suave(8.8, 9.8, df),
                           suave(4.4, 5.4, dc), suave(2.6, 3.3, ds + 0.5 * borde)]) * dentro
    n = 0.50 * ruido(X, Y, 6.5, 11) + 0.36 * ruido(X, Y, 3.0, 12) + 0.14 * ruido(X, Y, 1.3, 13)
    n_ef = n - (1 - c) * 0.9
    roca = suave(0.30, 0.33, n_ef)                                   # acantilados casi verticales
    cresta = 1 - np.abs(2 * ruido(X, Y, 2.2, 14) - 1)
    alto_roca = roca * (2.6 + 3.2 * ruido(X, Y, 9, 15)) + roca * suave(0.33, 0.5, n_ef) * (1.6 * cresta + 0.4 + 1.2 * ruido(X, Y, 1.1, 18))
    suelo = 0.06 + 0.22 * (fbm(X, Y, 4, 16, 3) - 0.5)
    w_carril = 1 - suave(3.0, 4.0, dl + 0.7 * borde)
    w_sendero = (1 - suave(1.5, 2.4, ds + 0.6 * borde)) * (1 - w_carril)
    H = suelo * (1 - w_carril) * (1 - 0.8 * w_sendero) + alto_roca
    # río y fosos
    rio = (1 - suave(2.6, 5.2, dr)) * dentro
    H = H - 1.45 * rio * suave(6.8, 7.4, df)
    w_foso = 1 - suave(6.6, 7.2, df)
    H = H * (1 - w_foso) + (-0.22) * w_foso
    # tarima del núcleo y bosque exterior
    H = np.where(dn < 5.6, np.maximum(H, 0.5 * (1 - suave(5.0, 5.6, dn))), H)
    H = H * (1 - afuera) + afuera * (0.35 + 1.6 * fbm(X, Y, 7, 17, 3) - 0.6)
    S.update(H=H.astype(f32), dl=dl, dr=dr, db=db, df=df, dn=dn, m=m, roca=roca, rio=rio, afuera=afuera,
             w_carril=w_carril, w_sendero=w_sendero, w_foso=w_foso, borde=borde, n_ef=n_ef)
    if not detalle:
        return S
    # empedrado (Voronoi) para carriles y lecho del río
    S['f1'], S['f2'], S['id'] = voronoi(X, Y, 0.78, 21)
    # losas de las bases, giradas 45° y trabadas
    u = (X + Y) / np.sqrt(2) / 2.4; v = (X - Y) / np.sqrt(2) / 1.6
    fila = np.floor(v); u = u + 0.5 * (fila % 2)
    fu, fv = u - np.floor(u), v - fila
    S['junta'] = 1 - suave(0.0, 0.035, np.minimum.reduce([fu, 1 - fu, fv * 1.5, (1 - fv) * 1.5]))
    S['losa'] = (np.floor(u) * 13.37 + fila * 7.71) % 1
    return S

def voronoi(X, Y, s, semilla, periodo=None):
    G = 512
    J = np.random.default_rng(semilla).random((G, G, 2)).astype(f32) * 0.8 + 0.1
    i0, j0 = np.floor(X / s).astype(np.int64), np.floor(Y / s).astype(np.int64)
    d1 = np.full(X.shape, 9.0, f32); d2 = np.full(X.shape, 9.0, f32); idn = np.zeros(X.shape, f32)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = i0 + di, j0 + dj
            ii, jj = (i % (periodo or G)) % G, (j % (periodo or G)) % G
            px, py = (i + J[ii, jj, 0]) * s, (j + J[ii, jj, 1]) * s
            d = np.hypot(X - px, Y - py)
            menor = d < d1
            d2 = np.where(menor, d1, np.minimum(d2, d)); idn = np.where(menor, (ii * 0.618 + jj * 0.382) % 1, idn)
            d1 = np.where(menor, d, d1)
    return d1 / s, d2 / s, idn

def mezclar(a, b, w):
    w = w[..., None]; return a * (1 - w) + b * w

def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], f32)

def rejilla(N, y0=0, filas=None):
    filas = filas or N
    px = 2 * L / N
    xs = -L + (np.arange(N) + 0.5) * px
    ys = L - (np.arange(y0, y0 + filas) + 0.5) * px          # fila 0 = arriba de la imagen = y alto
    return np.meshgrid(xs.astype(f32), ys.astype(f32))

# ---------------------------------------------------------------- 1) malla y alturas
NM = 257
xs = np.linspace(-L, L, NM).astype(f32)
MX, MY = np.meshgrid(xs, xs)                                  # MY crece con la fila (y de abajo hacia arriba)
HM = superficie(MX, MY, detalle=False)['H']
np.save(os.path.join(SAL, 'terreno_altura.npy'), HM)
((np.clip(HM, -3, 60) + 3) * 1000).astype('<u2').tofile(os.path.join(SAL, 'arena-altura.bin'))
print('malla', HM.min(), HM.max())
# todo lo caminable (bajo 1 m, dentro de la muralla) tiene que quedar conectado: campamentos, fosos, bases y líneas
caminable = (HM < 1.0) & (np.maximum(np.abs(MX), np.abs(MY)) < 48.5)
caminable = ndimage.binary_erosion(caminable, iterations=1)          # margen para el cuerpo de los personajes
etiq, _ = ndimage.label(caminable)
def celda(x, y): return int(round((y + L) / (2 * L) * (NM - 1))), int(round((x + L) / (2 * L) * (NM - 1)))
claves = CAMP + FOSOS + BASES + [(-42, 0), (0, 0), (0, -42), (42, 0), (0, 42), (-17, -17), (17, 17)]
grupos = {p: int(etiq[celda(*p)]) for p in claves}
print('componentes de los puntos clave', grupos)
assert len(set(grupos.values())) == 1 and 0 not in grupos.values(), 'hay lugares sin camino'

# ---------------------------------------------------------------- 2) oclusión y pendiente a 1024
N1 = 1024
X1, Y1 = rejilla(N1)
H1 = superficie(X1, Y1, detalle=False)['H']
px1 = 2 * L / N1
ao = 1 - 0.55 * np.clip(ndimage.gaussian_filter(H1, 6) - H1, 0, None) - 0.35 * np.clip(ndimage.gaussian_filter(H1, 22) - H1, 0, None)
ao = np.clip(ao, 0.3, 1).astype(f32)
gy, gx = np.gradient(H1, px1)
pend1 = np.hypot(gx, gy).astype(f32)
sol = np.array([-0.45, 0.35, 0.82]); sol /= np.linalg.norm(sol)
nz = 1 / np.sqrt(1 + gx ** 2 + gy ** 2)
luz1 = np.clip((-gx * sol[0] + gy * sol[1] + sol[2]) * nz, 0, 1).astype(f32)   # gy por filas va hacia y negativo

def muestra(A, X, Y):
    """Lee un campo de 1024 en coordenadas del mundo (bilineal)."""
    return ndimage.map_coordinates(A, [(L - Y) / px1 - 0.5, (X + L) / px1 - 0.5], order=1, mode='nearest').astype(f32)

# ---------------------------------------------------------------- 3) textura de color 4096
NC = 4096; BLOQ = 256
color = np.zeros((NC, NC, 3), np.uint8)
C = {k: rgb(v) for k, v in dict(pasto='#33492a', pasto2='#4a5f35', tierra='#5f5240', piedra='#7d766a', junta='#3c3730',
     losa='#a29d92', losa_az='#8f99ad', losa_ro='#ad928c', roca='#5e6168', roca2='#80807c', musgo='#4c6a34',
     lecho='#4d5553', orilla='#5a5545', foso='#776f60', bosque='#2c3a22', bosque2='#45402c').items()}
for y0 in range(0, NC, BLOQ):
    X, Y = rejilla(NC, y0, BLOQ)
    S = superficie(X, Y)
    f1, f2, idc = S['f1'], S['f2'], S['id']
    mortero = 1 - suave(0.05, 0.16, f2 - f1)
    v1 = ruido(X, Y, 2.5, 40); v2 = ruido(X, Y, 0.6, 41); v3 = ruido(X, Y, 0.18, 42)
    # pasto con manchas de tierra
    col = mezclar(np.broadcast_to(C['pasto'], X.shape + (3,)), C['pasto2'], v1 * 0.9 + 0.1 * v3)
    col = mezclar(col, C['tierra'], suave(0.62, 0.75, ruido(X, Y, 5, 43) + 0.15 * v2) * 0.8)
    col = col * (0.85 + 0.3 * v3)[..., None]
    # carriles empedrados
    adoq = C['piedra'] * (0.8 + 0.4 * idc)[..., None] * (0.9 + 0.2 * v3)[..., None]
    adoq = mezclar(adoq, C['junta'], mortero)
    col = mezclar(col, adoq, S['w_carril'])
    # senderos de tierra apisonada con piedritas y bordes con pasto pisado
    tierra = mezclar(np.broadcast_to(rgb('#6b5a3f'), X.shape + (3,)), rgb('#857152'), ruido(X, Y, 0.9, 46)) * (0.82 + 0.3 * v3)[..., None]
    piedrita = (f1 < 0.16 + 0.12 * v2) & (idc > 0.74)
    tierra = np.where(piedrita[..., None], mezclar(np.broadcast_to(rgb('#77705f'), X.shape + (3,)), rgb('#9a9282'), idc * 2 - 1.2) * (1.05 - f1)[..., None], tierra)
    tierra = mezclar(tierra, rgb('#5a4a33'), suave(0.6, 0.9, ruido(X, Y, 2.2, 48)) * 0.5)
    huella = suave(0.55, 0.7, ruido(X, Y, 0.35, 47)) * 0.12
    tierra = tierra * (1 - huella)[..., None]
    col = mezclar(col, tierra, S['w_sendero'])
    # orillas y lecho del río
    lecho = mezclar(C['lecho'] * (0.75 + 0.5 * idc)[..., None], C['junta'], mortero * 0.7)
    col = mezclar(col, C['orilla'] * (0.85 + 0.3 * v2)[..., None], suave(0, 1, 1 - suave(4.2, 6.0, S['dr'])) * (1 - S['afuera']) * (S['m'] < 49))
    col = mezclar(col, lecho, S['rio'] * (1 - S['w_foso']))
    # losas de las bases (con un tinte del equipo) y del foso
    tinte = np.where((X + Y)[..., None] < 0, C['losa_az'], C['losa_ro'])
    losa = mezclar(np.broadcast_to(C['losa'], X.shape + (3,)), tinte, np.full(X.shape, 0.55, f32)) * (0.85 + 0.25 * S['losa'])[..., None] * (0.92 + 0.12 * v3)[..., None]
    losa = mezclar(losa, C['junta'], S['junta'] * 0.85)
    w_base = 1 - suave(15.2, 16.4, S['db'] + 1.2 * S['borde'])
    col = mezclar(col, losa, w_base)
    anillo = (np.abs(S['dn'] - 4.4) < 0.22)
    col = np.where(anillo[..., None], tinte * 0.45 + np.where((X + Y)[..., None] < 0, rgb('#5aa8ff'), rgb('#ff6a5a')) * 0.6, col)
    foso = mezclar(C['foso'] * (0.85 + 0.25 * S['losa'])[..., None], C['junta'], S['junta'])
    col = mezclar(col, foso, S['w_foso'])
    # roca: vetas por altura, más oscura en paredes, musgo arriba
    pend = np.maximum(muestra(pend1, X, Y), np.hypot(*np.gradient(S['H'], 2 * L / NC)))
    vetas = 0.5 + 0.5 * np.sin(S['H'] * 5.5 + 3 * v1)
    roca = mezclar(np.broadcast_to(C['roca'], X.shape + (3,)), C['roca2'], 0.55 * v2 + 0.25 * vetas) * (0.75 + 0.45 * v3)[..., None]
    roca = roca * (1 - 0.3 * suave(0.6, 2.5, pend))[..., None]
    musgo = suave(0.36, 0.42, S['n_ef']) * (1 - suave(0.4, 1.2, pend)) * suave(0.45, 0.6, ruido(X, Y, 1.2, 44) + 0.2)
    roca = mezclar(roca, C['musgo'] * (0.8 + 0.4 * v3)[..., None], musgo)
    col = mezclar(col, roca, np.maximum(S['roca'] * suave(0.3, 0.6, S['H']), suave(0.9, 1.6, pend) * (1 - S['w_carril'])))
    # bosque exterior
    bosque = mezclar(np.broadcast_to(C['bosque'], X.shape + (3,)), C['bosque2'], ruido(X, Y, 1.4, 45)) * (0.8 + 0.4 * v3)[..., None]
    col = mezclar(col, bosque, S['afuera'])
    # luz horneada suave (el visor agrega su propia luz)
    sombra = (0.5 + 0.5 * muestra(ao, X, Y)) * (0.8 + 0.25 * muestra(luz1, X, Y))
    color[y0:y0 + BLOQ] = np.clip(col * sombra[..., None], 0, 255).astype(np.uint8)
    print('color', y0, flush=True)
Image.fromarray(color).save(os.path.join(SAL, 'terreno_color.jpg'), quality=88, optimize=True)
del color

# ---------------------------------------------------------------- 4) normales de detalle 2048
NN = 2048; pxn = 2 * L / NN
from scipy.interpolate import RegularGridInterpolator
interp = RegularGridInterpolator((xs, xs), HM.T)             # HM[fila=y, col=x]
D = np.zeros((NN, NN), f32)
for y0 in range(0, NN, BLOQ):
    X, Y = rejilla(NN, y0, BLOQ)
    S = superficie(X, Y)
    base = interp(np.stack([X.ravel(), Y.ravel()], 1)).reshape(X.shape)
    mortero = 1 - suave(0.05, 0.16, S['f2'] - S['f1'])
    w_base = 1 - suave(15.2, 16.4, S['db'] + 1.2 * S['borde'])
    d = (S['H'] - base)
    d += S['w_sendero'] * (0.05 * ((S['f1'] < 0.2) & (S['id'] > 0.74)) - 0.02 * ruido(X, Y, 0.35, 47))
    d += S['w_carril'] * (0.07 * np.clip(1 - S['f1'], 0, 1) ** 0.5 - 0.08 * mortero)
    d += S['rio'] * (0.05 * (1 - S['f1']) - 0.05 * mortero)
    d += np.maximum(w_base, S['w_foso']) * (-0.06 * S['junta'])
    d += S['roca'] * 0.22 * (fbm(X, Y, 0.9, 50, 3) - 0.5)
    d += 0.04 * (ruido(X, Y, 0.25, 51) - 0.5)
    D[y0:y0 + BLOQ] = d
    print('normal', y0, flush=True)
gy, gx = np.gradient(D, pxn)
gy = -gy                                                      # las filas crecen hacia y negativo
fuerza = 1.6
nx, ny = -gx * fuerza, -gy * fuerza
nl = np.sqrt(nx ** 2 + ny ** 2 + 1)
nmap = np.stack([nx / nl, ny / nl, 1 / nl], -1) * 0.5 + 0.5
Image.fromarray((nmap * 255).astype(np.uint8)).save(os.path.join(SAL, 'terreno_normal.jpg'), quality=92)
del D, nmap

# ---------------------------------------------------------------- 5) sillares repetibles (4x4 m)
NP, P = 1024, 4.0
xs_p = (np.arange(NP) + 0.5) / NP * P
X, Y = np.meshgrid(xs_p, xs_p[::-1])
alto_f, largo = 0.5, 1.0
fila = np.floor(Y / alto_f); u = X / largo + 0.5 * (fila % 2)
fu, fv = u - np.floor(u), Y / alto_f - fila
id_s = ((np.floor(u) % 4) * 0.37 + (fila % 8) * 0.71) % 1
borde_s = np.minimum.reduce([fu * largo, (1 - fu) * largo, fv * alto_f, (1 - fv) * alto_f])
junta = 1 - suave(0.015, 0.05, borde_s + 0.02 * (ruido(X, Y, 0.3, 60, P) - 0.5))
abult = suave(0.0, 0.12, borde_s)
gr = ruido(X, Y, 0.12, 61, P); gr2 = ruido(X, Y, 0.5, 62, P)
cp = rgb('#8a8478') * (0.72 + 0.4 * id_s + 0.25 * (gr2 - 0.5))[..., None] * (0.85 + 0.3 * gr)[..., None]
cp = mezclar(cp, rgb('#3a352e'), junta)
cp = cp * (0.75 + 0.25 * abult)[..., None]
Image.fromarray(np.clip(cp, 0, 255).astype(np.uint8)).save(os.path.join(SAL, 'piedra_color.jpg'), quality=90)
hp = 0.05 * abult + 0.012 * gr + 0.01 * gr2 - 0.02 * junta
gy, gx = np.gradient(hp, P / NP); gy = -gy
nx, ny = -gx * 2.0, -gy * 2.0; nl = np.sqrt(nx ** 2 + ny ** 2 + 1)
Image.fromarray(((np.stack([nx / nl, ny / nl, 1 / nl], -1) * 0.5 + 0.5) * 255).astype(np.uint8)).save(os.path.join(SAL, 'piedra_normal.jpg'), quality=92)

# ---------------------------------------------------------------- 6) agua repetible (8x8 m)
NA, PA = 512, 8.0
xa = (np.arange(NA) + 0.5) / NA * PA
X, Y = np.meshgrid(xa, xa[::-1])
f1, f2, _ = voronoi(X, Y, 1.0, 70, periodo=8)
brillo = suave(0.0, 0.12, f2 - f1)
cau = 1 - brillo
ca = mezclar(np.broadcast_to(rgb('#1f5d74'), X.shape + (3,)), rgb('#2f8fa3'), ruido(X, Y, 2, 71, PA))
ca = mezclar(ca, rgb('#9fe3ea'), cau * 0.55)
Image.fromarray(np.clip(ca, 0, 255).astype(np.uint8)).save(os.path.join(SAL, 'agua_color.jpg'), quality=90)

# ---------------------------------------------------------------- 7) árboles
rng = np.random.default_rng(80)
arboles = []
for gxp in np.arange(-63, 63.01, 2.1):
    for gyp in np.arange(-63, 63.01, 2.1):
        x, y = gxp + rng.uniform(-0.9, 0.9), gyp + rng.uniform(-0.9, 0.9)
        S = superficie(np.array([[x]], f32), np.array([[y]], f32), detalle=False)
        h, m = float(S['H'][0, 0]), max(abs(x), abs(y))
        if m > 54.2:
            prob = 0.85
        elif m < 47:
            libre = (S['dl'][0, 0] > 6) and (S['dr'][0, 0] > 6.5) and (S['db'][0, 0] > 21) and (S['df'][0, 0] > 11)
            libre = libre and min(np.hypot(x - cx, y - cy) for cx, cy in CAMP) > 4.5
            libre = libre and min(float(dist_linea(np.array(x), np.array(y), s)) for s in SENDEROS) > 4.0
            prob = (0.16 if h < 1.0 else 0.10) if libre else 0
        else:
            prob = 0
        if rng.random() < prob:
            arboles.append([round(x, 2), round(y, 2), round(h - 0.1, 2), round(float(rng.uniform(0.75, 1.35)) * (1.3 if m > 54 else 1), 2),
                            round(float(rng.uniform(0, 6.28)), 2), int(rng.integers(0, 3))])
json.dump(arboles, open(os.path.join(SAL, 'arboles.json'), 'w'))
print('árboles', len(arboles))
