"""Export a compact rotation model from lazercar's CC BY 4.0 S90 Blender file.

blender --background --disable-autoexec downloaded.blend --python tools/prepare-turn-model.py -- /tmp/s90-turn.glb

Append --front-wheel after the output path to export only the wheel used by the viewer.
"""
import sys
from pathlib import Path

import bpy

EXTERIOR = {"BodyPanels", "Glass", "Headlights", "Taillights"}
OTHER = {"Grille", "LowerGrille", "Underbody", "Exhaust System", "Emblem Front", "Windsheild Trim",
         "WindsheildWiper Left", "WindsheildWiper Right"}
INTERIOR = {"Dashboard", "Driver Seat", "Passenger Seat", "Rear Seats", "Floor", "Shell", "RearShelf"}
WHEEL_PREFIXES = ("Tire ", "Rim ", "Brake Disc ", "Caliper ")
export_args = sys.argv[sys.argv.index("--") + 1:]
front_wheel_only = "--front-wheel" in export_args

def select(obj):
    names = {collection.name for collection in obj.users_collection}
    if obj.type != "MESH" or obj.hide_render or "null" in obj.name.lower():
        return False
    if front_wheel_only:
        return "Wheels" in names and obj.name in {"Tire FL", "Rim FL"}
    if names & EXTERIOR:
        return True
    if obj.name in OTHER or obj.name in INTERIOR:
        return True
    if "Wheels" in names and obj.name.startswith(WHEEL_PREFIXES):
        return not (obj.name.endswith("FL") and obj.name.startswith(("Tire ", "Rim ")))
    return False

def srgb(hex_code):
    channels = [(hex_code >> shift & 255) / 255 for shift in [16, 8, 0]]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels)

def make_material(name, color, metal, rough, alpha=1, coat=0):
    mat = bpy.data.materials.new("Workshop " + name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*srgb(color), 1)
    for key, value in {"Metallic": metal, "Roughness": rough, "Alpha": alpha, "Coat Weight": coat,
                       "Coat Roughness": .22}.items():
        shader.inputs[key].default_value = value
    if alpha < 1:
        mat.surface_render_method = "BLENDED"
    return mat

materials = {
    "paint": make_material("Midnight blue", 0x10293D, .49, .31, coat=.43),
    "glass": make_material("Smoke glass", 0x443D31, .08, .22, alpha=.38),
    "leather": make_material("Warm leather", 0xAB8C63, 0, .63),
    "chrome": make_material("Polished steel", 0xCAC8BE, .92, .24),
    "brake": make_material("Brushed steel", 0xA4A6A5, .84, .37),
    "black": make_material("Graphite", 0x26292B, .33, .42),
    "rubber": make_material("Rubber", 0x1B2123, 0, .78),
    "lens": make_material("Headlamp", 0xBCC7C9, .51, .29, alpha=.58),
    "rear": make_material("Tail lamp", 0x9E2C24, .35, .26),
}

def material_key(obj, prior):
    name = prior.name.lower() if prior else ""
    if obj.name.startswith("Brake Disc") or "disc" in name or "metal rough" in name:
        return "brake"
    if "car paint" in name:
        return "paint"
    if obj.name in INTERIOR:
        return "leather" if "seat" in obj.name.lower() else "black"
    if "tire" in name or "rubber" in name:
        return "rubber"
    if obj.name == "Taillight glass":
        return "rear"
    if "glass headlights" in name or obj.name.strip() == "Glass Runninglight":
        return "lens"
    if name.startswith("glass") and not (name.startswith("glass taillight") or "black" in name):
        return "glass"
    if "chrome" in name or "rim" in name or "reflector" in obj.name.lower():
        return "chrome"
    if "headlight insides" in name and ("emitter" in obj.name.lower() or "chrome" in obj.name.lower()):
        return "lens"
    if "taillight" in name or "emission" in name:
        return "rear"
    return "black"

def budget(obj):
    if obj.name.startswith("Tire "):
        return 1300
    if obj.name.startswith("Rim "):
        return 1400
    if obj.name == "Brake Disc FL":
        return 2900
    if obj.name.startswith(("Brake Disc ", "Caliper ")):
        return 850
    if any(collection.name == "BodyPanels" for collection in obj.users_collection):
        return 19500
    if obj.name in INTERIOR:
        return 1600
    return 1650

source_objects = [obj for obj in bpy.data.objects if select(obj)]
for source in source_objects:
    paint_shell = any(collection.name == "BodyPanels" for collection in source.users_collection)
    for mod in source.modifiers:
        if mod.type == "SUBSURF":
            mod.levels = min(mod.levels, 2 if paint_shell else 1)
        if mod.type == "NODES":
            mod.show_viewport = False

depsgraph = bpy.context.evaluated_depsgraph_get()
export_objects = []
for source in source_objects:
    evaluated = source.evaluated_get(depsgraph)
    geometry = bpy.data.meshes.new_from_object(evaluated, depsgraph=depsgraph)
    if not geometry.polygons:
        continue
    geometry.transform(evaluated.matrix_world)
    for idx, prior in enumerate(list(geometry.materials)):
        geometry.materials[idx] = materials[material_key(source, prior)]
    if not geometry.materials:
        geometry.materials.append(materials[material_key(source, None)])
    for uv in list(geometry.uv_layers):
        geometry.uv_layers.remove(uv)
    output = bpy.data.objects.new(source.name + " exported", geometry)
    bpy.context.collection.objects.link(output)
    if len(geometry.polygons) > budget(source):
        modifier = output.modifiers.new("Turn decimation", "DECIMATE")
        modifier.ratio = budget(source) / len(geometry.polygons)
    export_objects.append(output)

bpy.ops.object.select_all(action="DESELECT")
for obj in export_objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = export_objects[0]
for obj in export_objects:
    bpy.context.view_layer.objects.active = obj
    for mod in tuple(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.context.view_layer.objects.active = export_objects[0]
bpy.ops.object.join()
merged = bpy.context.object
merged.name = "S90 left front wheel" if front_wheel_only else "S90 studio model"
merged.data.calc_loop_triangles()
print("Turn mesh triangles:", len(merged.data.loop_triangles))
bpy.ops.export_scene.gltf(filepath=str(Path(export_args[0])),
                         export_format="GLB", use_selection=True, export_animations=False)
