"""Arcana Manager · personajes, súbditos y criaturas del Valle de Arcana (se ejecuta con Blender sobre arena.blend).

Cada campeón está armado por partes con su pivote en la articulación (piernas, torso, cabeza, brazos y arma), para
que el visor los anime: caminar, golpear, disparar, lanzar hechizos. Todos llevan texturas repetibles (tela, cuero,
metal, piel, pelaje, roca, escamas...) proyectadas por caja según el material.
Uso: blender -b arena.blend -P personajes.py -- <carpeta_texturas>   (o con el módulo bpy de Python)
"""
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix

TEX = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else bpy.path.abspath('//texturas/pj/')   # junto al .blend
exec(bpy.data.texts['pj_util'].as_string())   # caja, tubo, bola, aro, esfera, unir, parte, raiz, mat2, PM, sc...

# ================================================================ materiales con textura
TEXDE = {'pj_equipo': 'tela', 'pj_accesorio': 'tela', 'pj_tela': 'tela_osc', 'pj_cuero': 'cuero', 'pj_metal': 'metal',
         'pj_oro': 'oro', 'pj_madera': 'madera', 'pj_piel': 'piel', 'pj_pelo': 'pelo', 'pj_barba': 'barba',
         'cr_pelaje': 'pelaje', 'cr_pelaje2': 'pelaje_claro', 'cr_roca': 'roca', 'cr_musgo': 'musgo', 'cr_draco': 'escamas',
         'cr_draco_vientre': 'hueso', 'cr_draco_ala': 'membrana', 'cr_caparazon': 'caparazon', 'cr_oscuro': 'oscuro', 'cr_hueso': 'hueso'}
ESCALA = {'tela': 3, 'tela_osc': 3, 'cuero': 2.5, 'metal': 1.5, 'oro': 2, 'madera': 2, 'piel': 2, 'pelo': 3, 'barba': 3,
          'pelaje': 1.6, 'pelaje_claro': 1.6, 'roca': 0.7, 'musgo': 1, 'escamas': 0.5, 'hueso': 2, 'membrana': 0.35,
          'caparazon': 1, 'oscuro': 2}

def imagen(ruta, dato=False):
    im = bpy.data.images.load(ruta, check_existing=True)
    if dato: im.colorspace_settings.name = 'Non-Color'
    return im

def texturizar(nombre, base):
    m = bpy.data.materials.get(nombre)
    if not m: return
    nt = m.node_tree
    b = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    for n in [n for n in nt.nodes if n.type in ('TEX_IMAGE', 'NORMAL_MAP')]: nt.nodes.remove(n)
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = imagen(TEX + base + '_c.jpg')
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = imagen(TEX + base + '_n.jpg', True)
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
    nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])

for k, v in TEXDE.items(): texturizar(k, v)
# sin mapa de entorno el metal muy metálico se ve negro: metal y oro semimetálicos
for n, met, rug in (('pj_metal', 0.35, 0.42), ('pj_oro', 0.45, 0.38), ('cr_caparazon', 0.2, 0.3)):
    b = [x for x in bpy.data.materials[n].node_tree.nodes if x.type == 'BSDF_PRINCIPLED'][0]
    b.inputs['Metallic'].default_value = met; b.inputs['Roughness'].default_value = rug
PM['equipo'].use_backface_culling = False        # capas de una sola cara
EXTRA = {'ojo_bl': mat2('pj_ojo_blanco', '#f3efe8', rough=0.3), 'boca': mat2('pj_boca', '#6b2a24', rough=0.6),
         'rosa': mat2('cr_rosa', '#b77a78', rough=0.8), 'nucleo': mat2('cr_nucleo', '#ff9a3c', emis=1.1, rough=0.3)}

def uv_material(o):
    """UV por caja, a la escala de la textura de cada material."""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); lay = bm.loops.layers.uv.verify()
    for f in bm.faces:
        mn = me.materials[f.material_index].name if me.materials else ''
        s = ESCALA.get(TEXDE.get(mn, ''), 2)
        n = f.normal; ax = max(range(3), key=lambda k: abs(n[k]))
        for l in f.loops:
            c = l.vert.co
            l[lay].uv = (c.x * s, c.y * s) if ax == 2 else (c.y * s, c.z * s) if ax == 0 else (c.x * s, c.z * s)
    bm.to_mesh(me); bm.free()

def uv_arbol(raiz_o):
    for o in [raiz_o] + list(raiz_o.children_recursive):
        if o.type == 'MESH': uv_material(o)

def roca(nombre, c, r, m, esc=(1, 1, 1), semilla=0, sub=2, rugosidad=0.14):
    """Piedra irregular: icosfera con los vértices desplazados al azar."""
    rnd = random.Random(semilla)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts: v.co *= 1 + rnd.uniform(-rugosidad, rugosidad)
    bmesh.ops.scale(bm, vec=Vector(esc), verts=bm.verts); bmesh.ops.translate(bm, vec=Vector(c), verts=bm.verts)
    return _fin(nombre, bm, m)

def capa(nombre, ancho0, ancho1, z0, z1, y0, combado, m, nx=7, nz=9):
    """Capa curva colgando de los hombros (superficie de una cara, material de doble cara)."""
    bm = bmesh.new(); V = []
    for j in range(nz):
        t = j / (nz - 1); fila = []
        for i in range(nx):
            s = i / (nx - 1) - 0.5; w = ancho0 + (ancho1 - ancho0) * t
            x = s * w; z = z0 + (z1 - z0) * t
            y = y0 + combado * t * t + 0.06 * (1 - (2 * s) ** 2) + 0.025 * math.sin(s * 9 + t * 4)
            fila.append(bm.verts.new((x, y, z)))
        V.append(fila)
    for j in range(nz - 1):
        for i in range(nx - 1): bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
    return _fin(nombre, bm, m)

def anillos(pre, a, b, n, r, m):
    """Vendas o tiras de cuero alrededor de un mango."""
    a, b = Vector(a), Vector(b); d = (b - a)
    return [aro(f'{pre}{k}', tuple(a + d * ((k + 0.5) / n)), r, r * 0.25, m, tuple(d.normalized()), 12, 4) for k in range(n)]

O = (0, 0, 0)

# ================================================================ campeones
def humano(clase, x0):
    borrar_arbol('pj_' + clase)
    R = raiz('pj_' + clase); pre = clase + '_'
    ANCHO = {'tanque': 0.40, 'asesino': 0.30}.get(clase, 0.34)
    HZ, CAD = 1.34, (0, 0, 0.80)
    pantalon = PM['tela'] if clase in ('asesino', 'mago') else PM['cuero']
    # ---------------- piernas
    for lado, sx in (('i', 1), ('d', -1)):
        x = 0.14 * sx
        g = [tubo(pre + 'mus' + lado, (x, 0, 0.80), (x, 0.01, 0.47), 0.105 if clase == 'tanque' else 0.095, 0.082, 14, pantalon),
             bola(pre + 'rod' + lado, (x, -0.01, 0.47), 0.082, PM['metal'] if clase in ('tanque', 'luchador') else pantalon),
             tubo(pre + 'esp' + lado, (x, -0.01, 0.47), (x, 0, 0.2), 0.08, 0.07, 14, pantalon),
             tubo(pre + 'cana' + lado, (x, 0, 0.36), (x, 0, 0.09), 0.095, 0.088, 14, PM['metal'] if clase == 'tanque' else PM['cuero']),
             aro(pre + 'puno' + lado, (x, 0, 0.36), 0.097, 0.02, PM['cuero'], (0, 0, 1), 16, 5),
             bola(pre + 'pie' + lado, (x, -0.06, 0.075), 0.1, PM['cuero'], (0.85, 1.6, 0.7)),
             caja(pre + 'suela' + lado, (x, -0.06, 0.018), (0.17, 0.33, 0.035), 0, PM['tela'])]
        if clase == 'tanque': g.append(bola(pre + 'quij' + lado, (x, -0.05, 0.64), 0.09, PM['metal'], (1, 0.6, 1.6)))
        parte(pre + 'pierna_' + lado, R, O, (x, 0, 0.80), g)
    # ---------------- torso
    ancho_pecho = 1.25 if clase == 'tanque' else 0.92 if clase == 'asesino' else 1.0
    g = [tubo(pre + 'pel', (0, 0, 0.74), (0, 0, 0.96), 0.2, 0.22, 16, pantalon),
         bola(pre + 'abd', (0, 0, 1.0), 0.2, PM['equipo'], (1.05 * ancho_pecho, 0.75, 0.8)),
         bola(pre + 'pecho', (0, 0, 1.2), 0.3, PM['equipo'], (ancho_pecho, 0.72, 0.8)),
         aro(pre + 'cint', (0, 0, 0.93), 0.215 * (1.1 if clase == 'tanque' else 1), 0.03, PM['cuero'], (0, 0, 1), 20, 6),
         caja(pre + 'heb', (0, -0.235, 0.935), (0.09, 0.03, 0.075), 0, PM['oro']),
         aro(pre + 'cuello', (0, 0, 1.37), 0.1, 0.03, PM['equipo'], (0, 0, 1), 14, 5)]
    for sx in (1, -1):   # bolsas del cinturón
        g += [caja(pre + 'bol', (0.17 * sx, -0.13, 0.88), (0.08, 0.06, 0.1), 0.5 * sx, PM['cuero']),
              caja(pre + 'sol', (0.17 * sx, -0.135, 0.925), (0.085, 0.065, 0.03), 0.5 * sx, PM['cuero'])]
    if clase in ('luchador', 'tirador', 'asesino'):
        g.append(tubo(pre + 'tahali', (0.21, -0.19, 1.36), (-0.23, -0.19, 0.97), 0.025, 0.025, 8, PM['cuero']))
    if clase == 'tanque':
        g += [bola(pre + 'peto', (0, -0.08, 1.2), 0.27, PM['metal'], (1.15, 0.6, 0.78)),
              aro(pre + 'borde_peto', (0, -0.13, 1.21), 0.25, 0.025, PM['oro'], (0, -1, 0.2), 22, 5),
              bola(pre + 'gema', (0, -0.245, 1.22), 0.05, PM['brillo'], (1, 0.5, 1.2)),
              tubo(pre + 'faldon', (0, 0, 0.92), (0, 0, 0.66), 0.25, 0.3, 16, PM['metal'])]
    if clase in ('luchador', 'soporte', 'tanque'):
        g.append(capa(pre + 'capa', 0.5 if clase != 'tanque' else 0.66, 0.8 if clase != 'tanque' else 0.95, 1.36, 0.42, 0.2, 0.18, PM['equipo']))
        g += [bola(pre + 'broche' + str(sx), (0.2 * sx, -0.06, 1.34), 0.04, PM['oro']) for sx in (1, -1)]
    if clase == 'mago':
        g += [tubo(pre + 'tun', (0, 0, 0.98), (0, 0, 0.03), 0.25, 0.5, 20, PM['equipo']), aro(pre + 'rib', (0, 0, 0.06), 0.49, 0.028, PM['oro'], (0, 0, 1), 28, 5),
              tubo(pre + 'franja', (0, -0.18, 0.95), (0, -0.42, 0.06), 0.06, 0.09, 8, PM['acc'])]
    if clase == 'soporte':
        g += [tubo(pre + 'tun', (0, 0, 0.98), (0, 0, 0.42), 0.25, 0.4, 20, PM['equipo']), aro(pre + 'rib', (0, 0, 0.44), 0.39, 0.022, PM['oro'], (0, 0, 1), 26, 5),
              caja(pre + 'libro', (0.24, 0.02, 0.85), (0.06, 0.16, 0.2), 0, PM['cuero']), caja(pre + 'hojas', (0.245, 0.02, 0.85), (0.05, 0.14, 0.18), 0, EXTRA['ojo_bl'])]
    if clase == 'asesino':
        g += [tubo(pre + 'bufanda', (0, 0, 1.36), (0, 0, 1.47), 0.15, 0.13, 14, PM['acc']),
              tubo(pre + 'cola1', (0.03, 0.12, 1.42), (0.08, 0.42, 1.12), 0.06, 0.03, 8, PM['acc']),
              tubo(pre + 'cola2', (0.08, 0.42, 1.12), (0.04, 0.55, 0.82), 0.03, 0.01, 8, PM['acc']),
              caja(pre + 'cuchillo', (-0.2, -0.05, 0.86), (0.03, 0.05, 0.22), 0.3, PM['metal'])]
    if clase == 'tirador':
        g += [bola(pre + 'chaleco', (0, 0, 1.15), 0.3, PM['cuero'], (1.03, 0.76, 0.62)),
              tubo(pre + 'carcaj', (0.12, 0.22, 0.95), (-0.08, 0.26, 1.55), 0.085, 0.085, 12, PM['cuero']),
              aro(pre + 'boca_carcaj', (-0.06, 0.255, 1.5), 0.088, 0.018, PM['oro'], (-0.2, 0.05, 1), 14, 4)]
        for k in range(5):
            dx = -0.06 + 0.03 * k
            g += [tubo(pre + 'fl%d' % k, (-0.06 + dx, 0.26, 1.48), (-0.1 + dx, 0.27, 1.74), 0.011, 0.011, 4, PM['madera']),
                  tubo(pre + 'pl%d' % k, (-0.09 + dx, 0.27, 1.66), (-0.1 + dx, 0.27, 1.8), 0.032, 0.004, 4, PM['acc'])]
    parte(pre + 'torso', R, O, CAD, g)
    torso = sc.objects[pre + 'torso']
    # ---------------- cabeza
    HC = (0, 0, 1.66)
    g = [tubo(pre + 'cue', (0, 0, 1.36), (0, 0, 1.5), 0.075, 0.07, 12, PM['piel']),
         bola(pre + 'cab', HC, 0.22, PM['piel'], (1, 0.95, 1.05), 3),
         bola(pre + 'mand', (0, -0.05, 1.57), 0.16, PM['piel'], (1, 1, 0.7)),
         bola(pre + 'nar', (0, -0.215, 1.64), 0.033, PM['piel'], (0.8, 1, 1.25))]
    for sx in (1, -1):
        g += [bola(pre + 'ore', (0.215 * sx, 0.01, 1.66), 0.055, PM['piel'], (0.4, 0.8, 1.05)),
              bola(pre + 'ojo', (0.075 * sx, -0.183, 1.69), 0.042, EXTRA['ojo_bl'], (1, 0.6, 1)),
              bola(pre + 'pup', (0.075 * sx, -0.207, 1.69), 0.022, PM['ojos'], (1, 0.6, 1)),
              caja(pre + 'ceja', (0.078 * sx, -0.198, 1.745), (0.075, 0.025, 0.02), 0.15 * sx, PM['pelo'] if clase != 'mago' and clase != 'soporte' else PM['barba'])]
    g.append(caja(pre + 'boca', (0, -0.205, 1.585), (0.07, 0.012, 0.013), 0, EXTRA['boca']))
    if clase == 'tanque':
        g += [bola(pre + 'yelmo', (0, 0, 1.7), 0.258, PM['metal'], (1, 1, 0.97), 3),
              caja(pre + 'visor', (0, -0.235, 1.69), (0.32, 0.04, 0.06), 0, PM['tela']),
              aro(pre + 'aro_yelmo', (0, 0, 1.62), 0.245, 0.025, PM['oro'], (0, 0, 1), 24, 5),
              caja(pre + 'cresta', (0, 0.03, 1.96), (0.05, 0.4, 0.14), 0, PM['equipo']),
              tubo(pre + 'cu1', (0.22, 0, 1.82), (0.34, -0.06, 1.98), 0.055, 0.03, 10, PM['hueso']), tubo(pre + 'cu1b', (0.34, -0.06, 1.98), (0.37, -0.12, 2.14), 0.03, 0.005, 10, PM['hueso']),
              tubo(pre + 'cu2', (-0.22, 0, 1.82), (-0.34, -0.06, 1.98), 0.055, 0.03, 10, PM['hueso']), tubo(pre + 'cu2b', (-0.34, -0.06, 1.98), (-0.37, -0.12, 2.14), 0.03, 0.005, 10, PM['hueso'])]
    elif clase == 'luchador':
        g += [bola(pre + 'pelo', (0, 0.03, 1.75), 0.228, PM['pelo'], (1, 1, 0.72)), aro(pre + 'cinta', (0, 0, 1.765), 0.225, 0.022, PM['acc'], (0, 0, 1), 22, 5),
              tubo(pre + 'nudo1', (0, 0.22, 1.76), (0.06, 0.4, 1.62), 0.03, 0.01, 6, PM['acc']), tubo(pre + 'nudo2', (0, 0.22, 1.76), (-0.05, 0.38, 1.58), 0.03, 0.01, 6, PM['acc'])]
        for k, (dx, dy) in enumerate([(0, 0.05), (0.1, 0.02), (-0.1, 0.02), (0.05, 0.13), (-0.05, 0.13), (0.14, 0.09), (-0.14, 0.09), (0, -0.08)]):
            g.append(tubo(pre + 'punta%d' % k, (dx, dy, 1.8), (dx * 1.8, dy * 1.6 + 0.05, 2.0 - abs(dx) * 0.4), 0.07, 0.008, 6, PM['pelo']))
    elif clase == 'asesino':
        g += [bola(pre + 'capucha', (0, 0.1, 1.71), 0.272, PM['equipo'], (1.02, 1.02, 1.05), 3), tubo(pre + 'pico', (0, 0.2, 1.86), (0, 0.42, 1.98), 0.09, 0.008, 8, PM['equipo']),
              bola(pre + 'mascara', (0, -0.13, 1.6), 0.17, PM['tela'], (1.05, 0.65, 0.52)),
              aro(pre + 'borde_cap', (0, -0.14, 1.7), 0.2, 0.028, PM['acc'], (0, -1, 0.15), 22, 5)]
    elif clase == 'mago':
        g += [aro(pre + 'ala', (0, 0, 1.84), 0.3, 0.07, PM['equipo'], (0, 0, 1), 28, 6), tubo(pre + 'som1', (0, 0, 1.82), (0, 0.04, 2.12), 0.22, 0.13, 18, PM['equipo']),
              tubo(pre + 'som2', (0, 0.04, 2.12), (0, 0.16, 2.33), 0.13, 0.07, 14, PM['equipo']), tubo(pre + 'som3', (0, 0.16, 2.33), (0, 0.36, 2.42), 0.07, 0.008, 12, PM['equipo']),
              aro(pre + 'banda', (0, 0, 1.9), 0.205, 0.03, PM['acc'], (0, 0, 1), 22, 5), bola(pre + 'gema', (0, -0.2, 1.92), 0.04, PM['brillo']),
              bola(pre + 'melena', (0, 0.1, 1.6), 0.2, PM['barba'], (1.05, 0.8, 1.1)), tubo(pre + 'melena2', (0, 0.14, 1.5), (0, 0.17, 1.28), 0.17, 0.12, 12, PM['barba']),
              bola(pre + 'barba', (0, -0.13, 1.52), 0.15, PM['barba'], (1, 0.7, 1.3)), tubo(pre + 'barba2', (0, -0.15, 1.45), (0, -0.18, 1.2), 0.1, 0.02, 10, PM['barba']),
              bola(pre + 'bigote1', (0.05, -0.2, 1.6), 0.04, PM['barba'], (1.4, 0.6, 0.6)), bola(pre + 'bigote2', (-0.05, -0.2, 1.6), 0.04, PM['barba'], (1.4, 0.6, 0.6))]
    elif clase == 'tirador':
        g += [bola(pre + 'pelo', (0, 0.1, 1.62), 0.2, PM['pelo'], (1, 0.8, 0.9)), bola(pre + 'gorro', (0, 0.02, 1.78), 0.235, PM['equipo'], (1, 1.1, 0.6), 3),
              tubo(pre + 'visera', (0, -0.15, 1.76), (0, -0.34, 1.73), 0.12, 0.08, 12, PM['equipo']),
              tubo(pre + 'pluma', (0.15, 0.05, 1.82), (0.3, 0.3, 2.1), 0.045, 0.004, 8, PM['acc']), tubo(pre + 'pluma2', (0.13, 0.05, 1.82), (0.22, 0.33, 2.02), 0.03, 0.004, 8, PM['acc'])]
    elif clase == 'soporte':
        g += [bola(pre + 'pelo', (0, 0.04, 1.72), 0.238, PM['barba'], (1, 1, 0.86), 3), bola(pre + 'nuca', (0, 0.12, 1.55), 0.19, PM['barba'], (1, 0.7, 1.2)),
              tubo(pre + 'trenza', (0, 0.2, 1.6), (0, 0.27, 1.2), 0.07, 0.03, 10, PM['barba']),
              aro(pre + 'halo', (0, 0.02, 2.0), 0.2, 0.025, PM['brillo'], (0, 0.25, 1), 24, 5),
              aro(pre + 'diadema', (0, -0.01, 1.76), 0.226, 0.014, PM['oro'], (0, 0.1, 1), 22, 4)]
    parte(pre + 'cabeza', torso, CAD, (0, 0, 1.42), g)
    # ---------------- brazos
    brazos = {}
    for lado, sx in (('i', 1), ('d', -1)):
        x = ANCHO * sx; piv = (x, 0, HZ); mano = (x * 1.08, -0.03, 0.77)
        hm = PM['metal'] if clase in ('tanque', 'luchador') else PM['equipo']
        manga = PM['tela'] if clase in ('mago', 'asesino') else PM['piel']
        g = [bola(pre + 'hom' + lado, (x * 1.06, 0, HZ + 0.04), 0.14 if clase != 'tanque' else 0.19, hm, (1, 1, 0.8)),
             bola(pre + 'hom2' + lado, (x * 1.12, 0, HZ - 0.03), 0.12 if clase != 'tanque' else 0.16, hm, (1, 1, 0.65)),
             tubo(pre + 'bra' + lado, piv, (x * 1.07, 0, 1.05), 0.077 if clase != 'tanque' else 0.095, 0.07, 12, manga),
             bola(pre + 'codo' + lado, (x * 1.07, 0, 1.05), 0.07, manga),
             tubo(pre + 'ant' + lado, (x * 1.07, 0, 1.05), (mano[0], mano[1], 0.83), 0.072, 0.062, 12, PM['metal'] if clase == 'tanque' else PM['cuero']),
             tubo(pre + 'guante' + lado, (mano[0], mano[1], 0.93), (mano[0], mano[1], 0.84), 0.082, 0.078, 12, PM['metal'] if clase == 'tanque' else PM['cuero']),
             bola(pre + 'man' + lado, mano, 0.07, PM['piel'], (0.85, 1, 1.1)),
             bola(pre + 'pul' + lado, (mano[0] - 0.03 * sx, mano[1] - 0.05, mano[2] + 0.03), 0.03, PM['piel'])]
        if clase == 'mago': g.append(tubo(pre + 'manga' + lado, (x * 1.07, 0, 1.12), (mano[0], mano[1], 0.86), 0.09, 0.15, 14, PM['equipo']))
        if clase == 'tirador' and lado == 'i': g.append(tubo(pre + 'brazal', (mano[0], mano[1], 1.0), (mano[0], mano[1], 0.85), 0.085, 0.08, 12, PM['cuero']))
        brazos[lado] = (parte(pre + 'brazo_' + lado, torso, CAD, piv, g), piv, mano)
    # ---------------- armas
    bd, pd, md = brazos['d']; bi, pi_, mi = brazos['i']
    mx, my, mz = md
    if clase == 'tanque':
        g = [tubo(pre + 'mango', (mx, my, mz - 0.18), (mx, my - 0.15, mz + 0.75), 0.035, 0.035, 10, PM['madera']),
             caja(pre + 'maza', (mx, my - 0.17, mz + 0.82), (0.38, 0.22, 0.24), 0, PM['metal']),
             bola(pre + 'nucleo', (mx, my - 0.17, mz + 0.82), 0.08, PM['acc'], (1, 1.6, 1.6))]
        g += anillos(pre + 'venda', (mx, my, mz - 0.1), (mx, my - 0.06, mz + 0.25), 4, 0.04, PM['cuero'])
        for k, (dx, dz) in enumerate([(0.2, 0), (-0.2, 0), (0, 0.13), (0, -0.13)]):
            g.append(tubo(pre + 'pincho%d' % k, (mx + dx * 0.9, my - 0.17, mz + 0.82 + dz * 0.9), (mx + dx * 1.45, my - 0.17, mz + 0.82 + dz * 1.6), 0.05, 0.004, 6, PM['metal']))
        parte(pre + 'arma', bd, pd, md, g)
        ix, iy, iz = mi; c = Vector((ix + 0.05, iy - 0.11, iz + 0.12))
        g = [tubo(pre + 'esc', c, c + Vector((0, -0.07, 0)), 0.4, 0.4, 24, PM['equipo']),
             aro(pre + 'bord', tuple(c + Vector((0, -0.06, 0))), 0.4, 0.036, PM['metal'], (0, 1, 0), 28, 6),
             tubo(pre + 'umbo', c + Vector((0, -0.07, 0)), c + Vector((0, -0.16, 0)), 0.12, 0.04, 14, PM['oro']),
             caja(pre + 'cruz1', tuple(c + Vector((0, -0.075, 0))), (0.07, 0.015, 0.62), 0, PM['acc']),
             caja(pre + 'cruz2', tuple(c + Vector((0, -0.075, 0))), (0.62, 0.015, 0.07), 0, PM['acc'])]
        for k in range(10):
            a = k / 10 * 2 * math.pi
            g.append(bola(pre + 'rem%d' % k, tuple(c + Vector((math.cos(a) * 0.33, -0.075, math.sin(a) * 0.33))), 0.022, PM['oro'], (1, 1, 1), 1))
        parte(pre + 'escudo', bi, pi_, mi, g)
    elif clase == 'luchador':
        d = Vector((0, -0.55, 0.83)).normalized(); base = Vector(md); punta = base + d * 1.08
        lado_g = Vector((1, 0, 0))
        g = [tubo(pre + 'hoja', base + d * 0.14, punta - d * 0.12, 0.065, 0.05, 4, PM['metal']),
             tubo(pre + 'punta', punta - d * 0.12, punta, 0.05, 0.003, 4, PM['metal']),
             caja(pre + 'guarda', tuple(base + d * 0.12), (0.34, 0.06, 0.06), 0, PM['oro']),
             bola(pre + 'gu1', tuple(base + d * 0.12 + lado_g * 0.17), 0.04, PM['oro']), bola(pre + 'gu2', tuple(base + d * 0.12 - lado_g * 0.17), 0.04, PM['oro']),
             tubo(pre + 'empu', base - d * 0.12, base + d * 0.1, 0.032, 0.03, 10, PM['cuero']),
             bola(pre + 'pomo', tuple(base - d * 0.14), 0.048, PM['brillo'])]
        g += anillos(pre + 'tira', base - d * 0.1, base + d * 0.08, 4, 0.035, PM['oro'])
        parte(pre + 'arma', bd, pd, md, g)
    elif clase == 'asesino':
        for lado in ('d', 'i'):
            b_, p_, m_ = brazos[lado]; base = Vector(m_); d = Vector((0, -0.75, 0.35)).normalized(); cur = Vector((0, -0.2, 0.55)).normalized()
            g = [tubo(pre + 'h1' + lado, base + d * 0.06, base + d * 0.33, 0.05, 0.035, 4, PM['metal']),
                 tubo(pre + 'h2' + lado, base + d * 0.33, base + d * 0.33 + cur * 0.25, 0.035, 0.003, 4, PM['metal']),
                 caja(pre + 'g' + lado, tuple(base + d * 0.06), (0.18, 0.04, 0.04), 0, PM['acc']),
                 tubo(pre + 'e' + lado, base - d * 0.09, base + d * 0.05, 0.028, 0.026, 8, PM['tela']),
                 bola(pre + 'p' + lado, tuple(base - d * 0.1), 0.032, PM['metal'])]
            parte(pre + ('arma' if lado == 'd' else 'arma2'), b_, p_, m_, g)
    elif clase == 'mago':
        pts = [Vector((mx, my, 0.1)), Vector((mx + 0.02, my + 0.01, 0.7)), Vector((mx - 0.015, my, 1.35)), Vector((mx, my, 1.95))]
        g = [tubo(pre + 'bas%d' % k, pts[k], pts[k + 1], 0.038 - k * 0.003, 0.035 - k * 0.003, 10, PM['madera']) for k in range(3)]
        g += [bola(pre + 'nudo%d' % k, tuple(pts[k + 1]), 0.045, PM['madera'], (1, 1, 1), 1) for k in range(2)]
        top = Vector((mx, my, 2.13))
        g += [bola(pre + 'orbe', tuple(top), 0.13, PM['brillo'], (1, 1, 1), 3), aro(pre + 'anillo', tuple(top), 0.2, 0.012, PM['oro'], (0.3, 0.2, 1), 24, 4)]
        for k in range(3):
            a = k / 3 * 2 * math.pi
            p0 = Vector((mx + math.cos(a) * 0.05, my + math.sin(a) * 0.05, 1.95)); p1 = Vector((mx + math.cos(a) * 0.16, my + math.sin(a) * 0.16, 2.1)); p2 = Vector((mx + math.cos(a) * 0.08, my + math.sin(a) * 0.08, 2.3))
            g += [tubo(pre + 'gar%da' % k, p0, p1, 0.025, 0.018, 6, PM['madera']), tubo(pre + 'gar%db' % k, p1, p2, 0.018, 0.004, 6, PM['madera'])]
        parte(pre + 'arma', bd, pd, md, g)
    elif clase == 'tirador':
        ix, iy, iz = mi; pts = []
        for k in range(11):
            th = -1.15 + 2.3 * k / 10
            curva = -0.08 * (abs(th) > 0.9) * (abs(th) - 0.9) * 4   # puntas recurvadas
            pts.append(Vector((ix, iy - 0.08 - 0.2 * math.cos(th) - curva, iz + 0.1 + 0.62 * math.sin(th))))
        segs = [tubo(pre + 'arco%d' % k, pts[k], pts[k + 1], 0.028 if k in (0, 9) else 0.042, 0.028 if k in (0, 9) else 0.042, 8, PM['madera']) for k in range(10)]
        segs += [bola(pre + 'unarco%d' % k, tuple(pts[k]), 0.04, PM['madera'], (1, 1, 1), 1) for k in range(2, 9)]
        segs.append(tubo(pre + 'cuerda', pts[0], pts[10], 0.007, 0.007, 4, PM['cuerda']))
        segs += anillos(pre + 'puno', pts[5] + Vector((0, 0, -0.09)), pts[5] + Vector((0, 0, 0.09)), 4, 0.05, PM['cuero'])
        segs += [bola(pre + 'pa', tuple(pts[0]), 0.035, PM['oro']), bola(pre + 'pb', tuple(pts[10]), 0.035, PM['oro'])]
        parte(pre + 'arma', bi, pi_, mi, segs)
    elif clase == 'soporte':
        g = [tubo(pre + 'baston', (mx, my, 0.15), (mx, my, 1.78), 0.036, 0.03, 10, PM['madera']),
             aro(pre + 'luna', (mx, my, 1.98), 0.17, 0.03, PM['oro'], (0, 1, 0), 22, 5),
             bola(pre + 'farol', (mx, my, 1.98), 0.09, PM['brillo'], (1, 1, 1), 3),
             tubo(pre + 'tapa', (mx, my, 2.08), (mx, my, 2.2), 0.08, 0.01, 10, PM['metal']),
             tubo(pre + 'base', (mx, my, 1.8), (mx, my, 1.88), 0.05, 0.08, 10, PM['metal'])]
        for k in range(4):
            a = k / 4 * 2 * math.pi + 0.4
            g.append(tubo(pre + 'jaula%d' % k, (mx + math.cos(a) * 0.075, my + math.sin(a) * 0.075, 1.88), (mx + math.cos(a) * 0.075, my + math.sin(a) * 0.075, 2.08), 0.01, 0.01, 4, PM['metal']))
        g += anillos(pre + 'puno', (mx, my, 0.7), (mx, my, 0.95), 3, 0.042, PM['cuero'])
        parte(pre + 'arma', bd, pd, md, g)
    R.location = (x0, -75, 0)
    uv_arbol(R)
    return R

# ================================================================ súbditos
def subditos():
    for n in ('sb_melee', 'sb_mago'):
        o = sc.objects.get(n)
        if o: bpy.data.objects.remove(o, do_unlink=True)
    g = [bola('a', (0, 0, 0.5), 0.27, PM['equipo'], (1, 0.85, 1.0)), aro('cin', (0, 0, 0.42), 0.24, 0.025, PM['cuero'], (0, 0, 1), 18, 5),
         bola('b', (0, 0, 0.9), 0.18, PM['piel'], (1, 1, 1), 2), bola('c', (0, 0.01, 0.97), 0.2, PM['metal'], (1, 1, 0.72)),
         caja('cr', (0, 0.02, 1.13), (0.04, 0.26, 0.08), 0, PM['equipo']), caja('d', (0, -0.17, 0.95), (0.24, 0.03, 0.04), 0, PM['ojos']),
         bola('h1', (0.27, 0, 0.66), 0.1, PM['metal'], (1, 1, 0.7)), bola('h2', (-0.27, 0, 0.66), 0.1, PM['metal'], (1, 1, 0.7)),
         tubo('e', (0.1, 0, 0.3), (0.1, 0, 0.04), 0.07, 0.06, 10, PM['cuero']), tubo('f', (-0.1, 0, 0.3), (-0.1, 0, 0.04), 0.07, 0.06, 10, PM['cuero']),
         bola('pe', (0.1, -0.04, 0.04), 0.07, PM['cuero'], (0.9, 1.4, 0.6)), bola('pf', (-0.1, -0.04, 0.04), 0.07, PM['cuero'], (0.9, 1.4, 0.6)),
         tubo('g', (-0.27, -0.12, 0.5), (-0.27, -0.55, 0.75), 0.035, 0.004, 4, PM['metal']), caja('h', (-0.27, -0.12, 0.5), (0.13, 0.03, 0.03), 0, PM['oro']),
         tubo('i', (0.28, -0.1, 0.5), (0.28, -0.16, 0.5), 0.2, 0.2, 18, PM['equipo']), aro('ib', (0.28, -0.14, 0.5), 0.2, 0.02, PM['metal'], (0, 1, 0), 20, 4),
         tubo('j', (0.28, -0.16, 0.5), (0.28, -0.21, 0.5), 0.07, 0.03, 10, PM['oro'])]
    o = unir(g, 'sb_melee'); suavizar(o); o.location = (-6, -80, 0); uv_material(o)
    g = [tubo('a', (0, 0, 0.72), (0, 0, 0.0), 0.16, 0.32, 18, PM['equipo']), aro('r', (0, 0, 0.04), 0.31, 0.02, PM['oro'], (0, 0, 1), 20, 4),
         bola('b', (0, 0, 0.88), 0.17, PM['piel'], (1, 1, 1), 2), bola('c', (0, 0.03, 0.93), 0.19, PM['equipo'], (1, 1.05, 1.05)),
         tubo('d', (0, 0.1, 1.05), (0, 0.27, 1.2), 0.08, 0.008, 8, PM['equipo']),
         bola('e', (0.06, -0.15, 0.9), 0.025, PM['brillo']), bola('f', (-0.06, -0.15, 0.9), 0.025, PM['brillo']),
         tubo('g', (-0.25, -0.08, 0.05), (-0.25, -0.08, 1.1), 0.025, 0.025, 6, PM['madera']), bola('h', (-0.25, -0.08, 1.17), 0.08, PM['sbrillo']),
         aro('k', (-0.25, -0.08, 1.17), 0.11, 0.012, PM['oro'], (0, 0.3, 1), 16, 4)]
    o = unir(g, 'sb_mago'); suavizar(o); o.location = (0, -80, 0); uv_material(o)

# ================================================================ criaturas
def lobo():
    borrar_arbol('cr_lobo'); R = raiz('cr_lobo')
    P, P2, OS = PM['pelaje'], PM['pelaje2'], PM['oscuro']
    g = [bola('torso', (0, 0.08, 0.66), 0.32, P, (0.95, 1.85, 1.0), 3), bola('pecho', (0, -0.4, 0.72), 0.33, P2, (0.92, 0.9, 1.05), 3),
         bola('panza', (0, 0.05, 0.5), 0.25, P2, (0.8, 1.6, 0.6))]
    for k in range(10):   # melena alrededor del cuello
        a = -1.2 + 2.4 * k / 9; c = Vector((0.27 * math.sin(a), -0.48, 0.82 + 0.2 * math.cos(a)))
        g.append(tubo('mel%d' % k, c, c + Vector((0.16 * math.sin(a), 0.22, 0.12 * math.cos(a))), 0.09, 0.008, 6, P))
    for k in range(6):    # cresta del lomo
        y = -0.25 + k * 0.16; g.append(tubo('cre%d' % k, (0, y, 0.95 - k * 0.012), (0, y + 0.14, 1.07 - k * 0.02), 0.06, 0.006, 6, OS))
    for sx in (1, -1):
        x = 0.17 * sx   # patas delanteras
        g += [tubo('pd1', (x, -0.4, 0.62), (x, -0.45, 0.3), 0.088, 0.066, 12, P), bola('pdc', (x, -0.45, 0.3), 0.065, P),
              tubo('pd2', (x, -0.45, 0.3), (x, -0.42, 0.07), 0.062, 0.052, 12, P), bola('pdp', (x, -0.46, 0.05), 0.075, P2, (1, 1.35, 0.6))]
        g += [tubo('ga%d' % k, (x + d_, -0.53, 0.05), (x + d_ * 1.4, -0.6, 0.01), 0.018, 0.003, 4, PM['hueso']) for k, d_ in enumerate((-0.04, 0, 0.04))]
        g += [bola('mus', (0.19 * sx, 0.48, 0.62), 0.17, P, (0.7, 1, 1.25)), tubo('pt1', (0.2 * sx, 0.52, 0.48), (0.2 * sx, 0.66, 0.24), 0.08, 0.06, 12, P),
              bola('ptc', (0.2 * sx, 0.66, 0.24), 0.058, P), tubo('pt2', (0.2 * sx, 0.66, 0.24), (0.2 * sx, 0.58, 0.06), 0.056, 0.05, 12, P),
              bola('ptp', (0.2 * sx, 0.55, 0.05), 0.075, P2, (1, 1.35, 0.6))]
    cola = [Vector((0, 0.72, 0.8)), Vector((0, 0.95, 0.92)), Vector((0, 1.18, 0.9)), Vector((0, 1.38, 0.76))]
    for k in range(3):
        g.append(tubo('cola%d' % k, cola[k], cola[k + 1], 0.11 - k * 0.02, 0.09 - k * 0.025, 10, P))
        g.append(bola('colb%d' % k, tuple(cola[k + 1]), 0.12 - k * 0.025, P2 if k == 2 else P, (0.9, 1.2, 0.9)))
    parte('cr_lobo_cuerpo', R, O, O, g)
    g = [bola('cra', (0, -0.72, 0.93), 0.2, P, (1, 1.2, 0.95), 3), tubo('hoc', (0, -0.84, 0.87), (0, -1.12, 0.83), 0.105, 0.06, 14, P2),
         bola('nar', (0, -1.14, 0.855), 0.045, OS), tubo('man', (0, -0.84, 0.79), (0, -1.06, 0.74), 0.07, 0.04, 12, P2),
         caja('len', (0, -0.98, 0.78), (0.05, 0.12, 0.015), 0, EXTRA['rosa'])]
    for sx in (1, -1):
        g += [bola('ojo', (0.085 * sx, -0.88, 0.98), 0.032, PM['ojo_ambar']), bola('cej', (0.085 * sx, -0.86, 1.01), 0.04, OS, (1.3, 0.8, 0.5)),
              tubo('ore', (0.1 * sx, -0.66, 1.05), (0.15 * sx, -0.6, 1.32), 0.075, 0.01, 8, P),
              tubo('orei', (0.1 * sx, -0.675, 1.07), (0.145 * sx, -0.615, 1.27), 0.045, 0.006, 8, EXTRA['rosa']),
              tubo('mej', (0.15 * sx, -0.78, 0.86), (0.3 * sx, -0.7, 0.8), 0.07, 0.006, 6, P2),
              tubo('col', (0.05 * sx, -1.08, 0.81), (0.05 * sx, -1.09, 0.71), 0.019, 0.002, 4, PM['hueso']),
              tubo('coi', (0.04 * sx, -1.02, 0.75), (0.04 * sx, -1.03, 0.82), 0.015, 0.002, 4, PM['hueso'])]
    parte('cr_lobo_cabeza', R, O, (0, -0.5, 0.82), g)
    R.location = (-6, -86, 0); uv_arbol(R)

def golem():
    borrar_arbol('cr_golem'); R = raiz('cr_golem')
    RC, CR, MU = PM['roca'], PM['cristal'], PM['musgo']
    g = [roca('tor', (0, 0, 1.45), 0.72, RC, (1.15, 0.85, 1.0), 1), roca('cad', (0, 0.05, 0.85), 0.5, RC, (1.1, 0.8, 0.7), 2),
         roca('cab', (0, -0.18, 2.24), 0.3, RC, (1.1, 1, 0.85), 3), roca('ceja', (0, -0.38, 2.34), 0.18, RC, (1.6, 0.5, 0.45), 4),
         bola('o1', (0.11, -0.41, 2.25), 0.05, CR, (1, 1, 1), 2), bola('o2', (-0.11, -0.41, 2.25), 0.05, CR, (1, 1, 1), 2),
         bola('nuc', (0, -0.62, 1.5), 0.16, EXTRA['nucleo'], (1, 0.5, 1), 2),
         roca('mu1', (0.42, -0.05, 2.02), 0.32, MU, (1.2, 1, 0.35), 5), roca('mu2', (-0.38, 0.05, 2.0), 0.3, MU, (1.2, 1, 0.35), 6)]
    for k, (cx, cz) in enumerate([(0.38, 1.55), (-0.4, 1.5), (0.2, 1.1), (-0.2, 1.15)]):   # placas alrededor del núcleo
        g.append(roca('pl%d' % k, (cx, -0.5, cz), 0.22, RC, (1, 0.5, 1), 10 + k))
    for sx in (1, -1):
        g += [roca('pie%d' % sx, (0.32 * sx, -0.05, 0.22), 0.3, RC, (1, 1.2, 0.75), 20 + sx), roca('pier%d' % sx, (0.3 * sx, 0, 0.55), 0.26, RC, (1, 1, 1.1), 22 + sx)]
    rnd = random.Random(7)
    for k in range(9):   # racimo de cristales en la espalda
        a = -0.8 + 1.6 * k / 8; base = Vector((0.55 * a, 0.42, 1.65 + 0.3 * (1 - abs(a))))
        tip = base + Vector((0.35 * a, 0.45 + rnd.uniform(0, 0.2), 0.45 + rnd.uniform(0, 0.4)))
        g.append(tubo('cr%d' % k, base, tip, 0.11 + rnd.uniform(0, 0.05), 0.01, 6, CR))
    parte('cr_golem_cuerpo', R, O, O, g, suave=False)
    for lado, sx in (('i', 1), ('d', -1)):
        g = [roca('hom', (0.88 * sx, 0, 1.82), 0.34, RC, (1, 1, 0.9), 30 + sx), roca('bra', (0.95 * sx, -0.03, 1.3), 0.25, RC, (0.9, 0.9, 1.2), 32 + sx),
             roca('ant', (0.98 * sx, -0.08, 0.92), 0.27, RC, (0.9, 0.9, 1.1), 34 + sx), roca('pun', (1.0 * sx, -0.12, 0.55), 0.37, RC, (1, 1, 0.9), 36 + sx),
             roca('mus', (0.95 * sx, 0.05, 1.95), 0.22, MU, (1.2, 1, 0.4), 38 + sx),
             tubo('cri', (0.95 * sx, 0.1, 2.0), (1.15 * sx, 0.25, 2.4), 0.08, 0.01, 6, CR)]
        g += [roca('nud%d' % k, (1.0 * sx + 0.12 * (k - 1), -0.38, 0.6), 0.1, RC, (1, 1, 1), 40 + k + sx) for k in range(3)]
        parte('cr_golem_brazo_' + lado, R, O, (0.85 * sx, 0, 1.85), g, suave=False)
    R.location = (0, -86, 0); uv_arbol(R)

def escarabajo():
    o = sc.objects.get('cr_escarabajo')
    if o: bpy.data.objects.remove(o, do_unlink=True)
    CP, OS, HU = PM['caparazon'], PM['oscuro'], PM['hueso']
    g = [bola('el1', (0.19, 0.12, 0.45), 0.33, CP, (0.62, 1.3, 0.75), 3), bola('el2', (-0.19, 0.12, 0.45), 0.33, CP, (0.62, 1.3, 0.75), 3),
         caja('jun', (0, 0.12, 0.69), (0.02, 0.8, 0.03), 0, OS), bola('pan', (0, 0.1, 0.3), 0.3, OS, (0.85, 1.3, 0.5)),
         bola('pro', (0, -0.4, 0.43), 0.24, CP, (1.15, 0.75, 0.7), 3), bola('cab', (0, -0.62, 0.36), 0.15, OS, (1, 1, 0.85)),
         tubo('cu1', (0, -0.68, 0.45), (0, -0.85, 0.65), 0.07, 0.04, 8, HU), tubo('cu2', (0, -0.85, 0.65), (0, -0.82, 0.88), 0.04, 0.004, 8, HU)]
    for sx in (1, -1):
        g += [tubo('mand1', (0.07 * sx, -0.72, 0.3), (0.14 * sx, -0.86, 0.28), 0.03, 0.022, 6, HU), tubo('mand2', (0.14 * sx, -0.86, 0.28), (0.05 * sx, -0.95, 0.27), 0.022, 0.004, 6, HU),
              bola('ojo', (0.1 * sx, -0.7, 0.42), 0.035, PM['ojo_rojo'], (1, 1, 1), 2),
              tubo('ant1', (0.06 * sx, -0.72, 0.46), (0.2 * sx, -0.92, 0.66), 0.012, 0.01, 4, OS), tubo('ant2', (0.2 * sx, -0.92, 0.66), (0.28 * sx, -1.05, 0.62), 0.01, 0.008, 4, OS),
              bola('antp', (0.28 * sx, -1.05, 0.62), 0.025, OS)]
        for sy in (-0.32, 0.0, 0.3):
            a = Vector((0.22 * sx, sy, 0.3)); b = Vector((0.45 * sx, sy - 0.04, 0.32)); c = Vector((0.55 * sx, sy - 0.08, 0.0))
            g += [tubo('fe', a, b, 0.04, 0.032, 6, OS), bola('ar', tuple(b), 0.035, OS), tubo('ti', b, c, 0.03, 0.01, 6, OS)]
    o = unir(g, 'cr_escarabajo'); suavizar(o); o.location = (6, -86, 0); uv_material(o)

# ================================================================ todo
for k, c in enumerate(['tanque', 'luchador', 'asesino', 'mago', 'tirador', 'soporte']):
    humano(c, -15 + 6 * k)
subditos(); lobo(); golem(); escarabajo()
for n in ('draco', 'coloso'):   # el draco y el coloso ya existen: solo reciben UV para sus texturas
    uv_arbol(sc.objects[n])
print('personajes listos')
