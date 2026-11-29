"""Export a compact rotation model from lazercar's CC BY 4.0 S90 Blender file.

blender --background --disable-autoexec downloaded.blend --python tools/prepare-turn-model.py -- /tmp/s90-turn.glb

Append --front-wheel to export the viewer's wheel or --detail to preserve the studio close-up details.
"""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy

EXTERIOR = {"BodyPanels", "Glass", "Headlights", "Taillights"}
OTHER = {"Grille", "LowerGrille", "Underbody", "Exhaust System", "Emblem Front", "Windsheild Trim",
         "WindsheildWiper Left", "WindsheildWiper Right"}
INTERIOR = {"Dashboard", "Driver Seat", "Passenger Seat", "Rear Seats", "Floor", "Shell", "RearShelf"}
WHEEL_PREFIXES = ("Tire ", "Rim ", "Brake Disc ", "Caliper ")
export_args = sys.argv[sys.argv.index("--") + 1:]
front_wheel_only = "--front-wheel" in export_args
detail = "--detail" in export_args
CLOSE_UP_PANELS = {"Hood", "Fender Front", "Door Front", "Door Rear", "Bumper Front"}
CLOSE_UP_PARTS = {"Emblem Grille", "Foglight Glass", "Foglight Reflector", "Foglight Shell", "Wheelhub FL"}
CABIN_PARTS = {"CenterConsole", "SteeringWheel", "SteeringWheel Emblem", "SteeringColumn",
               "InfoTainment Screen", "Vents", "Knobs", "RearviewMirror", "Plane.057", "Plane.027"}
CABIN_MATERIALS = {
    "front seat": ("Front seat upholstery", "Front_Seat_Base_Color Tan.png", "Front_Seat_Normal_OpenGL.png", 768),
    "rear seats": ("Rear seat upholstery", "Rear Seats_Base_Color Tan.png", "Rear Seats_Normal_OpenGL.png", 768),
    "dashboard": ("Dashboard trim", "Dashboard_Base_Color Tan.png", "Dashboard_Normal_OpenGL.png.001", 512),
    "centerconsole": ("Console trim", "CenterConsole_Base_Color Tan.png", None, 384),
    "steeringwheel": ("Steering wheel", "Steeringwheel_Base_Color Tan.png", None, 384),
    "doorpanelfront": ("Front door trim", "DoorPanelFront_Base_Color Tan.png", None, 512),
    "doorpanelrear": ("Rear door trim", "DoorPanelRear_Base_Color Tan.png", None, 512),
    "infotainmentscreen": ("Console display", "infotainmentscreen.jpg", None, 384),
}

def select(obj):
    names = {collection.name for collection in obj.users_collection}
    if obj.type != "MESH" or obj.hide_render or "null" in obj.name.lower():
        return False
    if front_wheel_only:
        return "Wheels" in names and obj.name in {"Tire FL", "Rim FL"}
    if detail and (obj.name in CLOSE_UP_PARTS or obj.name.strip() in CABIN_PARTS):
        return True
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

atlas_directory = TemporaryDirectory() if detail else None
textured_materials = set()


def atlas_texture(material, source, input_name, size, color_space, normal=False):
    textured_materials.add(material)
    image = bpy.data.images[source].copy()
    scale = size / max(image.size)
    image.scale(*(max(1, round(dimension * scale)) for dimension in image.size))
    image.file_format = "JPEG"
    path = Path(atlas_directory.name) / (Path(source).stem + ".jpg")
    image.save(filepath=str(path))
    image = bpy.data.images.load(str(path))
    image.colorspace_settings.name = color_space

    tree = material.node_tree
    texture = tree.nodes.new("ShaderNodeTexImage")
    texture.image = image
    output = texture.outputs["Color"]
    if normal:
        normal_map = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(output, normal_map.inputs["Color"])
        output = normal_map.outputs["Normal"]
    tree.links.new(output, tree.nodes.get("Principled BSDF").inputs[input_name])


if detail:
    materials.update({
        "lamp_atlas": make_material("Lamp internals", 0xFFFFFF, 1, .85),
        "lamp_lens": make_material("Clear lamp cover", 0xDCE6E9, .02, .10, alpha=.16, coat=.42),
        "light_guide": make_material("Daylight guide", 0xD8E5E4, .12, .29, coat=.16),
        "turn_lens": make_material("Turn signal lens", 0xCFD8D4, .13, .19, alpha=.24),
        "gloss_black": make_material("Gloss black trim", 0x151719, .16, .24, coat=.25),
        "grille_metal": make_material("Grille chrome", 0xD4CCBE, .91, .19),
        "grille_slat": make_material("Grille slat chrome", 0xC6BEB2, .78, .23),
        "brake_atlas": make_material("Front rotor", 0xFFFFFF, .89, .31),
        "caliper": make_material("Cast caliper", 0x8D8C83, .72, .41),
    })
    for image_name, socket, color_space in (
        ("Base_Color", "Base Color", "sRGB"),
        ("Metallic", "Metallic", "Non-Color"),
        ("Roughness", "Roughness", "Non-Color"),
        ("Normal_OpenGL", "Normal", "Non-Color"),
    ):
        atlas_texture(materials["lamp_atlas"], f"Headlight Insides_{image_name}.jpg", socket,
                      1024, color_space, normal=socket == "Normal")
    atlas_texture(materials["brake_atlas"], "BrakediscAlbedo.png.001", "Base Color", 512, "sRGB")
    for key, (name, color_texture, normal_texture, size) in CABIN_MATERIALS.items():
        material = make_material(name, 0xFFFFFF, .05, .59 if "seat" in key else .43)
        materials[key] = material
        atlas_texture(material, color_texture, "Base Color", size, "sRGB")
        if normal_texture:
            atlas_texture(material, normal_texture, "Normal", size, "Non-Color", normal=True)


def material_key(obj, prior):
    name = prior.name.lower() if prior else ""
    if detail:
        if name in CABIN_MATERIALS:
            return name
        if prior == materials["grille_slat"]:
            return "grille_slat"
        if name == "headlight insides":
            return "lamp_atlas"
        if name == "glass headlights":
            return "lamp_lens"
        if name == "glassrunninglight":
            return "light_guide"
        if name in {"turnsignal", "heaxagon glass"}:
            return "turn_lens"
        if name in {"black glass", "black glossy"}:
            return "gloss_black"
        if obj.name in {"Grille", "Emblem Front"} and name == "chrome":
            return "grille_metal"
        if obj.name == "Brake Disc FL" and name == "disc.001":
            return "brake_atlas"
        if obj.name == "Caliper FL" and name == "caliper":
            return "caliper"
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
    if detail:
        if obj.name in CLOSE_UP_PANELS:
            return 34500
        if obj.name == "Grille":
            return 38500
        if obj.name in {"Brake Disc FL", "Caliper FL"}:
            return 11000
        if any(collection.name == "Headlights" for collection in obj.users_collection):
            return 13600
        if obj.name in {"Driver Seat", "Passenger Seat", "Rear Seats", "Dashboard"}:
            return 6700
        if obj.name.strip() in CABIN_PARTS:
            return 3800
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


def finish_grille_slats(grille):
    mesh = grille.data
    positions = [grille.matrix_world @ vertex.co for vertex in mesh.vertices]
    adjoining = [set() for _ in mesh.vertices]
    for edge in mesh.edges:
        a, b = edge.vertices
        adjoining[a].add(b)
        adjoining[b].add(a)

    # The source has individual narrow bars and a wide backing in the same black material.
    # Polish the faces and the front bevels, preserving the darker rear faces and backing.
    unvisited = set(range(len(mesh.vertices)))
    finished_depth = {}
    while unvisited:
        start = unvisited.pop()
        component = [start]
        for vertex in component:
            neighbors = adjoining[vertex] & unvisited
            unvisited.difference_update(neighbors)
            component.extend(neighbors)
        x = [positions[i].x for i in component]
        if max(x) - min(x) < .04:
            lip = min(positions[i].y for i in component)
            finished_depth.update((i, lip + .027) for i in component)

    index = len(mesh.materials)
    mesh.materials.append(materials["grille_slat"])
    normal_matrix = grille.matrix_world.to_3x3().inverted().transposed()
    for face in mesh.polygons:
        limit = finished_depth.get(face.vertices[0])
        if (limit is not None and (grille.matrix_world @ face.center).y <= limit
                and (normal_matrix @ face.normal).normalized().y < -.25):
            face.material_index = index


if detail:
    finish_grille_slats(bpy.data.objects["Grille"])

source_objects = [obj for obj in bpy.data.objects if select(obj)]
for source in source_objects:
    paint_shell = any(collection.name == "BodyPanels" for collection in source.users_collection)
    for mod in source.modifiers:
        if mod.type == "SUBSURF":
            if detail and (source.name in CLOSE_UP_PANELS or source.name in {"Grille", "Glass Headlight"}):
                mod.levels = 2
            else:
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
    keys = [material_key(source, prior) for prior in geometry.materials]
    for idx, key in enumerate(keys):
        geometry.materials[idx] = materials[key]
    if not geometry.materials:
        geometry.materials.append(materials[material_key(source, None)])
    if not any(materials[key] in textured_materials for key in keys):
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
if atlas_directory:
    atlas_directory.cleanup()
