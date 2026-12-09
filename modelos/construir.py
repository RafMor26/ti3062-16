"""Arcana Manager · reconstruye arena.blend y exporta arena.glb sin abrir la interfaz de Blender.
Uso: python3 construir.py <carpeta con arena.blend y texturas/> <ruta del .glb>
(con el módulo bpy de Blender 5.3; o: blender -b arena.blend -P construir.py -- ...)
"""
import bpy, bmesh, math, json, random, sys, os
import numpy as np
from mathutils import Vector, Matrix

D = sys.argv[1].rstrip('/') + '/'
GLB = sys.argv[2]
bpy.ops.wm.open_mainfile(filepath=D + 'arena.blend')
for im in bpy.data.images:   # las rutas guardadas son del PC: se reapuntan a esta carpeta
    if im.filepath:
        n = im.filepath.replace('\\', '/').split('/')[-1]
        sub = 'pj/' if n.endswith(('_c.jpg', '_n.jpg')) else ''
        im.filepath = D + 'texturas/' + sub + n; im.reload()
exec(bpy.data.texts['pj_util'].as_string())

# ---------------- terreno: alturas nuevas, árboles y menhires apoyados en el suelo
H = np.load(D + 'texturas/terreno_altura.npy'); N = H.shape[0]; L = 64.0
me = sc.objects['terreno'].data
co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
ii = np.clip(np.round((co[:, 0] + L) / (2 * L) * (N - 1)).astype(int), 0, N - 1); jj = np.clip(np.round((co[:, 1] + L) / (2 * L) * (N - 1)).astype(int), 0, N - 1)
co[:, 2] = H[jj, ii]; me.vertices.foreach_set('co', co.ravel()); me.update()
def altura(x, y):
    fx = (x + L) / (2 * L) * (N - 1); fy = (y + L) / (2 * L) * (N - 1)
    i, j = int(min(max(fx, 0), N - 2)), int(min(max(fy, 0), N - 2)); tx, ty = fx - i, fy - j
    return float(H[j, i] * (1 - tx) * (1 - ty) + H[j, i + 1] * tx * (1 - ty) + H[j + 1, i] * (1 - tx) * ty + H[j + 1, i + 1] * tx * ty)
o = sc.objects['arboles']; mats = list(o.data.materials); bpy.data.objects.remove(o, do_unlink=True)
def plantilla(tipo):
    bm = bmesh.new()
    def cono(r1, r2, z0, z1, lados):
        g = bmesh.ops.create_cone(bm, cap_ends=True, segments=lados, radius1=r1, radius2=r2, depth=z1 - z0)
        bmesh.ops.translate(bm, vec=Vector((0, 0, (z0 + z1) / 2)), verts=g['verts']); return g['verts']
    cono(0.2, 0.14, -0.3, 1.1, 6); copa = []
    if tipo == 0: copa += cono(1.35, 0.05, 0.7, 2.5, 7) + cono(1.05, 0.05, 1.6, 3.3, 7) + cono(0.7, 0.02, 2.5, 4.1, 7)
    elif tipo == 1: copa += cono(0.95, 0.05, 0.9, 3.1, 6) + cono(0.65, 0.02, 2.2, 4.5, 6)
    else:
        g = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.3)
        bmesh.ops.scale(bm, vec=Vector((1, 1, 0.85)), verts=g['verts']); bmesh.ops.translate(bm, vec=Vector((0, 0, 2.2)), verts=g['verts']); copa += g['verts']
    cs = set(copa); V = [tuple(v.co) for v in bm.verts]; ix = {v: i for i, v in enumerate(bm.verts)}
    F = [([ix[v] for v in f.verts], 0 if all(v not in cs for v in f.verts) else 1) for f in bm.faces]
    bm.free(); return V, F
PL = [plantilla(t) for t in range(3)]
V, F, MI = [], [], []
for x, y, z, e, rot, t in json.load(open(D + 'texturas/arboles.json')):
    pv, pf = PL[t]; base = len(V); c, s_ = math.cos(rot), math.sin(rot)
    for vx, vy, vz in pv: V.append((x + e * (vx * c - vy * s_), y + e * (vx * s_ + vy * c), z + e * vz))
    for f, m_i in pf: F.append([base + i for i in f]); MI.append(0 if m_i == 0 else (1 + (t + int(x * 7 + y * 3)) % 3))
me = bpy.data.meshes.new('arboles'); me.from_pydata(V, [], F)
for m_ in mats: me.materials.append(m_)
me.polygons.foreach_set('material_index', MI); me.update(); nuevo('arboles', me)
o = sc.objects['menhires']; mp = o.data.materials[0]; bpy.data.objects.remove(o, do_unlink=True)
men = []; rnd = random.Random(5)
for fx, fy in [(17, -17), (-17, 17)]:
    for s in range(16):
        a2 = s / 16 * 2 * math.pi; x, y = fx + math.cos(a2) * 7.8, fy + math.sin(a2) * 7.8
        if abs(x + y) / math.sqrt(2) < 5.8: continue
        o = esfera(f'me{s}', (x, y, altura(x, y) + 0.7), 0.55, 1, mp, (0.8 + rnd.random() * 0.3, 0.7, 1.6 + rnd.random() * 0.7))
        o.rotation_euler = (rnd.uniform(-.1, .1), rnd.uniform(-.1, .1), a2); men.append(o)
for o in men: o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4)
m_ = unir(men, 'menhires')
bm = bmesh.new(); bm.from_mesh(m_.data); lay = bm.loops.layers.uv.verify()
for f in bm.faces:
    ax = max(range(3), key=lambda k: abs(f.normal[k]))
    for l in f.loops:
        c = l.vert.co; u = (c.x, c.y) if ax == 2 else (c.y, c.z) if ax == 0 else (c.x, c.z); l[lay].uv = (u[0] * 0.25, u[1] * 0.25)
bm.to_mesh(m_.data); bm.free()

# ---------------- personajes, súbditos y criaturas
sys.argv = [sys.argv[0], '--', D + 'texturas/pj/']
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'personajes.py')).read())

# ---------------- guardar y exportar
for im in bpy.data.images:   # rutas relativas: el .blend se abre igual en el PC
    if im.filepath: im.filepath = bpy.path.relpath(im.filepath, start=D)
bpy.ops.wm.save_as_mainfile(filepath=D + 'arena.blend')
with bpy.context.temp_override(scene=sc):
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_active_scene=True, export_apply=True, export_yup=True,
                              export_extras=False, export_cameras=False, export_lights=False, export_image_format='AUTO')
print('GLB', os.path.getsize(GLB))
