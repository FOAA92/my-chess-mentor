# Build assets/battle/kit_raw.glb: the parts for "My fighters" (helmets, weapons, shields), modelled in code with
# Blender (bpy). Run: python3 tools/build_fighter_kit.py, then compress with node tools/slim_party_props.mjs kit.
# Keep every part at the origin (no spacing): the app attaches each node as it is.
# Conventions match the CC0 fighters' attachment bones, so a part drops straight onto a bone:
# - helmets: centred on the origin, about 1.2 wide and 1.3 tall, face towards glTF +z (Blender -y);
# - weapons: the grip at the origin, the weapon along glTF +y (Blender +z), the flat side facing glTF z;
# - shields: centred on the origin, the face towards glTF +z (Blender -y).
import bpy, bmesh, math, os
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'battle', 'kit_raw.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

def srgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
def mat(name, hexcol, metal=0.0, rough=0.5, emit=None, k=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(hexcol), 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*srgb(emit), 1); b.inputs['Emission Strength'].default_value = k
    return m
STEEL = mat('kit_steel', 0xc9ced8, 1.0, 0.28); DARK = mat('kit_dark', 0x2a2630, 0.9, 0.42); GOLD = mat('kit_gold', 0xffc93c, 1.0, 0.25)
WOOD = mat('kit_wood', 0x6b4022, 0.0, 0.7); LEATHER = mat('kit_leather', 0x3b2418, 0.0, 0.8); BONE = mat('kit_bone', 0xe8dcc4, 0.0, 0.6)
ACCENT = mat('kit_accent', 0x7a2bd6, 0.1, 0.5); GEM = mat('kit_gem', 0x34d6ff, 0.1, 0.1, 0x34d6ff, 3.0); RED = mat('kit_red', 0xb8203a, 0.0, 0.6)

def prim(kind, m, **kw):
    getattr(bpy.ops.mesh, 'primitive_' + kind + '_add')(**kw); o = bpy.context.active_object; o.data.materials.append(m); return o
def box(m, size, loc=(0, 0, 0), bev=0.0):
    o = prim('cube', m, size=1); o.scale = size; o.location = loc; bpy.ops.object.transform_apply(scale=True, location=True)
    if bev: mo = o.modifiers.new('b', 'BEVEL'); mo.width = bev; mo.segments = 2
    return o
def from_bm(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); scn.collection.objects.link(o); me.materials.append(m); return o
def lathe(name, prof, m, steps=32):
    bm = bmesh.new(); vs = [bm.verts.new((r, 0, z)) for r, z in prof]
    for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], axis=(0, 0, 1), cent=(0, 0, 0), steps=steps, angle=2 * math.pi)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, m)
def flat(name, pts, depth, m, y=0.0):
    # a flat shape in the x-z plane, extruded along y (thickness), centred on y
    bm = bmesh.new(); vs = [bm.verts.new((x, -depth / 2 + y, z)) for x, z in pts]; f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return from_bm(name, bm, m)
def join(name, parts, smooth=35):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        bpy.context.view_layer.objects.active = p
        for md in list(p.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.active_object; o.name = name; o.data.name = name
    bpy.ops.object.shade_auto_smooth(angle=math.radians(smooth)); return o

# ---------- helmets ----------
def great_helm():
    shell = lathe('gh', [(0.0, 0.66), (0.3, 0.64), (0.52, 0.5), (0.6, 0.25), (0.6, -0.55), (0.57, -0.6), (0.0, -0.6)], STEEL, 40)
    slit = box(DARK, (0.62, 0.2, 0.07), (0, -0.52, 0.08)); vent = box(DARK, (0.06, 0.2, 0.4), (0, -0.55, -0.2))
    band = lathe('gb', [(0.615, -0.05), (0.62, 0.0), (0.62, 0.04), (0.615, 0.09)], GOLD, 40)
    cross = box(GOLD, (0.08, 0.06, 0.9), (0, -0.6, -0.05)); crest = box(GOLD, (0.06, 0.9, 0.12), (0, 0.0, 0.66), 0.02)
    return join('helmet_great', [shell, slit, vent, band, cross, crest])
def horned_helm():
    dome = lathe('hd', [(0.0, 0.62), (0.35, 0.56), (0.56, 0.32), (0.62, 0.0), (0.62, -0.25), (0.0, -0.25)], DARK, 40)
    rim = lathe('hr', [(0.6, -0.3), (0.66, -0.27), (0.66, -0.2), (0.6, -0.18)], GOLD, 40)
    nose = box(DARK, (0.1, 0.08, 0.42), (0, -0.62, -0.3), 0.02)
    parts = [dome, rim, nose]
    for s in (-1, 1):
        crv = bpy.data.curves.new('horn', 'CURVE'); crv.dimensions = '3D'; crv.bevel_depth = 0.11; crv.bevel_resolution = 3
        sp = crv.splines.new('BEZIER'); sp.bezier_points.add(2)
        for bp, co, r in zip(sp.bezier_points, [(s * 0.5, 0, 0.15), (s * 0.95, -0.05, 0.4), (s * 1.0, -0.2, 0.9)], [1.0, 0.7, 0.05]):
            bp.co = co; bp.radius = r; bp.handle_left_type = bp.handle_right_type = 'AUTO'
        o = bpy.data.objects.new('horn', crv); scn.collection.objects.link(o); crv.materials.append(BONE)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH'); parts.append(o)
    return join('helmet_horned', parts)
def crown():
    ring = lathe('cr', [(0.5, -0.1), (0.54, -0.1), (0.54, 0.18), (0.5, 0.18)], GOLD, 48); parts = [ring]
    for k in range(8):
        a = k * math.pi / 4; c = prim('cone', GOLD, vertices=4, radius1=0.12, radius2=0.0, depth=0.32, location=(math.cos(a) * 0.52, math.sin(a) * 0.52, 0.32)); c.rotation_euler.z = a + math.pi / 4; parts.append(c)
        g = prim('ico_sphere', GEM if k % 2 == 0 else RED, subdivisions=1, radius=0.06, location=(math.cos(a) * 0.55, math.sin(a) * 0.55, 0.04)); parts.append(g)
    cap = lathe('cc', [(0.0, 0.3), (0.3, 0.26), (0.49, 0.1), (0.49, -0.05), (0.0, -0.05)], ACCENT, 32); parts.append(cap)
    return join('helmet_crown', parts)
def visor_helm():
    dome = lathe('vd', [(0.0, 0.64), (0.34, 0.58), (0.58, 0.32), (0.63, 0.0), (0.6, -0.4), (0.0, -0.4)], STEEL, 40)
    visor = lathe('vv', [(0.66, -0.05), (0.68, 0.06), (0.66, 0.16)], DARK, 40)
    bm = bmesh.new(); bm.from_mesh(visor.data)   # keep only the front half of the visor ring
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_outer=True); bm.to_mesh(visor.data); bm.free()
    sol = visor.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.05
    plume = []
    for k in range(7):
        t = k / 6; plume.append(prim('uv_sphere', RED, segments=10, ring_count=6, radius=0.14 - t * 0.04, location=(0, 0.1 + t * 0.6, 0.66 - t * t * 0.5)))
    return join('helmet_visor', [dome, visor, *plume])

# ---------- weapons (grip at origin, along +z in Blender = +y in glTF) ----------
def grip(len_=0.42, r=0.05, m=LEATHER):
    g = prim('cylinder', m, vertices=10, radius=r, depth=len_, location=(0, 0, len_ / 2 - 0.08)); pom = prim('uv_sphere', GOLD, segments=12, ring_count=8, radius=r * 1.5, location=(0, 0, -0.1)); return [g, pom]
def sword():
    blade = flat('blade', [(-0.09, 0.42), (0.09, 0.42), (0.09, 1.55), (0.0, 1.78), (-0.09, 1.55)], 0.04, STEEL)
    guard = box(GOLD, (0.5, 0.09, 0.08), (0, 0, 0.38), 0.02); gem = prim('ico_sphere', GEM, subdivisions=1, radius=0.05, location=(0, -0.06, 0.38))
    return join('weapon_sword', [blade, guard, gem, *grip()], 30)
def great_axe():
    shaft = prim('cylinder', WOOD, vertices=10, radius=0.055, depth=1.9, location=(0, 0, 0.8))
    head = flat('axe', [(0.05, 1.25), (0.55, 1.05), (0.7, 1.35), (0.62, 1.7), (0.4, 1.55), (0.05, 1.6)], 0.06, STEEL)
    back = flat('axe2', [(-0.05, 1.3), (-0.3, 1.38), (-0.32, 1.5), (-0.05, 1.55)], 0.06, DARK)
    cap = prim('cone', DARK, vertices=8, radius1=0.07, radius2=0.0, depth=0.18, location=(0, 0, 1.84)); pom = prim('uv_sphere', DARK, segments=10, ring_count=6, radius=0.08, location=(0, 0, -0.16))
    return join('weapon_axe', [shaft, head, back, cap, pom], 30)
def war_hammer():
    shaft = prim('cylinder', WOOD, vertices=10, radius=0.05, depth=1.5, location=(0, 0, 0.6))
    head = box(DARK, (0.55, 0.26, 0.3), (0, 0, 1.42), 0.03); bands = [box(GOLD, (0.05, 0.28, 0.32), (x, 0, 1.42)) for x in (-0.16, 0.16)]
    spike = prim('cone', STEEL, vertices=8, radius1=0.08, radius2=0.0, depth=0.25, location=(0, 0, 1.68))
    return join('weapon_hammer', [shaft, head, *bands, spike, *grip(0.3, 0.06)], 30)
def spear():
    shaft = prim('cylinder', WOOD, vertices=10, radius=0.045, depth=2.4, location=(0, 0, 0.85))
    tip = flat('tip', [(0, 2.05), (0.11, 2.25), (0, 2.6), (-0.11, 2.25)], 0.04, STEEL)
    ring = prim('torus', GOLD, major_radius=0.06, minor_radius=0.02, location=(0, 0, 2.03)); tassel = prim('cone', RED, vertices=8, radius1=0.1, radius2=0.02, depth=0.25, location=(0, 0, 1.9))
    return join('weapon_spear', [shaft, tip, ring, tassel], 30)
def mace():
    shaft = prim('cylinder', DARK, vertices=10, radius=0.05, depth=1.1, location=(0, 0, 0.45))
    ball = prim('uv_sphere', STEEL, segments=16, ring_count=10, radius=0.2, location=(0, 0, 1.12)); parts = [shaft, ball]
    for v in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0.7, 0.7, 0.4), (-0.7, -0.7, 0.4), (0.7, -0.7, -0.4), (-0.7, 0.7, -0.4)]:
        d = Vector(v).normalized(); c = prim('cone', STEEL, vertices=6, radius1=0.06, radius2=0.0, depth=0.18, location=Vector((0, 0, 1.12)) + d * 0.24)
        c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d); parts.append(c)
    return join('weapon_mace', parts + grip(0.3, 0.06), 30)

# ---------- shields (centre at origin, face towards -y in Blender = +z in glTF) ----------
def round_shield():
    disc = prim('cylinder', WOOD, vertices=40, radius=0.95, depth=0.1, rotation=(math.pi / 2, 0, 0))
    rim = prim('torus', DARK, major_radius=0.95, minor_radius=0.05, major_segments=48, rotation=(math.pi / 2, 0, 0))
    boss = prim('uv_sphere', GOLD, segments=20, ring_count=10, radius=0.24, location=(0, -0.05, 0)); boss.scale.y = 0.5
    return join('shield_round', [disc, rim, boss])
def kite_shield():
    pts = [(0, 1.0)] + [(math.sin(a) * 0.7, 0.55 + math.cos(a) * 0.45) for a in [k * math.pi / 8 for k in range(1, 5)]] + [(0.62, 0.1), (0.35, -0.55), (0, -1.05), (-0.35, -0.55), (-0.62, 0.1)] + [(-math.sin(a) * 0.7, 0.55 + math.cos(a) * 0.45) for a in [k * math.pi / 8 for k in range(4, 0, -1)]]
    body = flat('kite', pts, 0.1, ACCENT); edge = flat('kite_e', [(x * 1.07, z * 1.05) for x, z in pts], 0.06, GOLD, 0.03)
    cross_v = box(GOLD, (0.12, 0.04, 1.4), (0, -0.07, 0.05)); cross_h = box(GOLD, (0.9, 0.04, 0.12), (0, -0.07, 0.35))
    return join('shield_kite', [body, edge, cross_v, cross_h], 30)
def tower_shield():
    body = box(STEEL, (1.2, 0.12, 1.8), (0, 0, 0), 0.06); trim = box(DARK, (1.0, 0.04, 1.6), (0, -0.07, 0), 0.03)
    studs = [prim('uv_sphere', GOLD, segments=10, ring_count=6, radius=0.05, location=(x, -0.1, z)) for x in (-0.42, 0.42) for z in (-0.7, 0, 0.7)]
    gem = prim('ico_sphere', GEM, subdivisions=2, radius=0.12, location=(0, -0.1, 0.2))
    return join('shield_tower', [body, trim, *studs, gem], 30)

parts = [great_helm(), horned_helm(), crown(), visor_helm(), sword(), great_axe(), war_hammer(), spear(), mace(), round_shield(), kite_shield(), tower_shield()]
# every part stays at the origin: the app clones a part's node as it is, so its own transform must stay neutral
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True)
print('wrote', OUT, os.path.getsize(OUT), 'bytes')
