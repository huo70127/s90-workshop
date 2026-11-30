"""Export a compact rotation model from lazercar's CC BY 4.0 S90 Blender file.

blender --background --disable-autoexec downloaded.blend --python tools/prepare-turn-model.py -- /tmp/s90-turn.glb

Append --front-wheel to export the viewer's wheel or --detail to preserve the studio close-up details.
"""
import sys
from math import cos, pi
from pathlib import Path
from tempfile import TemporaryDirectory

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import convex_hull_2d

EXTERIOR = {"BodyPanels", "Glass", "Headlights", "Taillights"}
OTHER = {"Grille", "LowerGrille", "Underbody", "Exhaust System", "Emblem Front", "Windsheild Trim",
         "WindsheildWiper Left", "WindsheildWiper Right"}
INTERIOR = {"Dashboard", "Driver Seat", "Passenger Seat", "Rear Seats", "Floor", "Shell", "RearShelf"}
WHEEL_PREFIXES = ("Tire ", "Rim ", "Brake Disc ", "Caliper ")
export_args = sys.argv[sys.argv.index("--") + 1:]
front_wheel_only = "--front-wheel" in export_args
detail = "--detail" in export_args
CLOSE_UP_PANELS = {"Hood", "Fender Front", "Door Front", "Door Rear", "Bumper Front"}
REFINED_CURVES = {"Hood", "Fender Front"}
PANEL_RETURNS = {"Bumper Front", "Door Front", "Door Rear", "Fender Front"}
CLOSE_UP_PARTS = {"Emblem Grille", "Foglight Glass", "Foglight Reflector", "Foglight Shell", "Wheelhub FL",
                  "Studio diagonal grille"}
CABIN_PARTS = {"CenterConsole", "SteeringWheel", "SteeringWheel Emblem", "SteeringColumn",
               "InfoTainment Screen", "Vents", "Knobs", "RearviewMirror", "Plane.057", "Plane.027",
               "Shifterknob", "Shifterknob Crystal", "Driver Carpet", "PassengerCarpet", "Rear Carpet"}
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
        return detail or not (obj.name.endswith("FL") and obj.name.startswith(("Tire ", "Rim ")))
    return False


def assembly_part(obj):
    name = obj.name.strip()
    collections = {collection.name for collection in obj.users_collection}
    if "Headlights" in collections:
        return "headlamp", True
    if "Taillights" in collections:
        return "taillamp", True
    # The donor's two door cards are unnamed planes with distinct upholstery materials.
    if name == "Plane.057" or name.startswith(("Door Front", "FrontDoorGlass", "MIrror", "MirrorTurnsignal")):
        return "front-door", True
    if name == "Plane.027" or name.startswith(("Door Rear", "RearDoorGlass")):
        return "rear-door", True
    if name.startswith(("Tire ", "Rim ")):
        return "wheel-" + name[-2:].lower(), False
    if name.startswith(("Brake Disc ", "Caliper ", "Wheelhub ")):
        return "brakes", False
    if name in {"Body Frame", "Floor"}:
        return "body-shell", False
    if name == "Underbody":
        return "undertray", False
    if name in {"Bumper Front", "LowerGrille", "Lower bumper trim",
                "Foglight Glass", "Foglight Reflector", "Foglight Shell"}:
        return "front-bumper", False
    if name in {"Grille", "Studio diagonal grille"}:
        return "grille", False
    if name in {"Emblem Front", "Emblem Grille"}:
        return "badge", False
    if name in {"Hood", "Trunk"}:
        return name.lower(), False
    if name == "Fender Front":
        return "fender", True
    if name == "Bumper Rear":
        return "rear-bumper", False
    if name == "Exhaust System":
        return "exhaust", False
    if name.startswith("Windsheild Rear") or name.lower().startswith("quarterpanel"):
        return "rear-glass", False
    if name.startswith("SunRoof"):
        return "roof", False
    if name.startswith(("Windsheild", "RearviewMirror")):
        return "glass", False
    if name in {"Shell", "RearShelf", "Driver Carpet", "PassengerCarpet", "Rear Carpet"}:
        return "cabin-liner", False
    if name == "Driver Seat":
        return "seat-left", False
    if name == "Passenger Seat":
        return "seat-right", False
    if name == "Rear Seats":
        return "rear-seat", False
    if name == "InfoTainment Screen":
        return "display", False
    if name.startswith("Shifterknob"):
        return "crystal-shifter", False
    if name == "CenterConsole":
        return "console", False
    if "Interior" in collections:
        return "cockpit", False
    raise ValueError(f"No assembly group for {obj.name}")


def join_meshes(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    merged = bpy.context.object
    merged.name = name
    return merged


def split_assembly_sides(obj):
    # Bilateral parts in the source already have disconnected left and right surfaces.
    for direction, side in ((1, "left"), (-1, "right")):
        geometry = obj.data.copy()
        edit = bmesh.new()
        edit.from_mesh(geometry)
        bmesh.ops.delete(edit, geom=[vertex for vertex in edit.verts if direction * vertex.co.x <= 0],
                         context="VERTS")
        edit.to_mesh(geometry)
        edit.free()
        if not geometry.polygons:
            bpy.data.meshes.remove(geometry)
            continue
        half = bpy.data.objects.new(obj.name + " " + side, geometry)
        bpy.context.collection.objects.link(half)
        yield side, half
    bpy.data.objects.remove(obj, do_unlink=True)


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
        "light_guide": make_material("Daylight guide", 0x89979E, .10, .23, coat=.20),
        "lamp_emitter": make_material("Headlamp emitter", 0x9DADB7, .18, .21, coat=.16),
        "shifter_crystal": make_material("Shifter crystal", 0xF4FBFF, 0, .09),
        "shifter_surround": make_material("Shifter surround", 0x222529, .45, .19, coat=.45),
        "turn_lens": make_material("Turn signal lens", 0xCFD8D4, .13, .19, alpha=.24),
        "gloss_black": make_material("Gloss black trim", 0x151719, .16, .24, coat=.25),
        "grille_metal": make_material("Grille chrome", 0xD4CCBE, .91, .19),
        "grille_slat": make_material("Grille slat chrome", 0xDED1BB, .79, .17),
        "panel_return": make_material("Panel return", 0x101c24, .22, .52),
        "lower_bumper": make_material("Lower bumper return", 0x102a39, .34, .36, coat=.12),
        "lower_intake": make_material("Lower intake", 0x171b1d, .12, .61),
        "lower_slats": make_material("Lower grille slats", 0x4b5357, .28, .40),
        "lower_lip": make_material("Lower bumper chrome", 0xc9cac7, .86, .23),
        "front_paint": make_material("Front body paint", 0x10293d, .49, .31, coat=.43),
        "body_floor": make_material("Body shell floor", 0x939c9f, .43, .47),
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
                      1536, color_space, normal=socket == "Normal")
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
        for key in ("panel_return", "lower_slats", "lower_lip"):
            if prior == materials[key]:
                return key
        if obj.name in REFINED_CURVES and name == "car paint":
            return "front_paint"
        if obj.name == "Floor":
            return "body_floor"
        if obj.name == "Shifterknob Crystal":
            return "shifter_crystal"
        if obj.name == "Shifterknob":
            return "shifter_surround"
        if obj.name == "Emitters Headlight":
            return "lamp_emitter"
        if obj.name == "LowerGrille":
            return "lower_intake"
        if name in CABIN_MATERIALS:
            return name
        if prior == materials["grille_slat"]:
            return "grille_slat"
        if obj.name == "Studio diagonal grille":
            return "gloss_black"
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
        if obj.name in REFINED_CURVES:
            return 52000
        if obj.name in CLOSE_UP_PANELS:
            return 34500
        if obj.name == "Grille":
            return 38500
        if obj.name == "Studio diagonal grille":
            return 14000
        if obj.name == "LowerGrille":
            return 3800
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


def build_diagonal_grille(grille):
    mesh = grille.data
    positions = [grille.matrix_world @ vertex.co for vertex in mesh.vertices]
    adjoining = [set() for _ in mesh.vertices]
    for edge in mesh.edges:
        a, b = edge.vertices
        adjoining[a].add(b)
        adjoining[b].add(a)

    unvisited = set(range(len(mesh.vertices)))
    original_slats = set()
    while unvisited:
        start = unvisited.pop()
        component = [start]
        for vertex in component:
            neighbors = adjoining[vertex] & unvisited
            unvisited.difference_update(neighbors)
            component.extend(neighbors)
        x = [positions[i].x for i in component]
        if max(x) - min(x) < .04:
            original_slats.update(component)

    # Use the original bars' outline to fit the diagonal insert within the existing chrome surround.
    points = [Vector((abs(positions[i].x), positions[i].z)) for i in original_slats]
    hull = [points[index] for index in convex_hull_2d(points)]
    if sum(point.cross(hull[(index + 1) % len(hull)]) for index, point in enumerate(hull)) < 0:
        hull.reverse()
    low = min(point.y for point in hull)
    high = max(point.y for point in hull)
    middle = (low + high) / 2
    edges = [(point, hull[(index + 1) % len(hull)]) for index, point in enumerate(hull)]
    edit = bmesh.new()
    edit.from_mesh(mesh)
    bmesh.ops.delete(edit, geom=[vertex for vertex in edit.verts if vertex.index in original_slats], context="VERTS")
    edit.to_mesh(mesh)
    edit.free()
    bpy.context.view_layer.update()
    backing = BVHTree.FromObject(grille, bpy.context.evaluated_depsgraph_get())
    to_local = grille.matrix_world.inverted()
    ray_direction = to_local.to_3x3() @ Vector((0, 1, 0))
    profile = [(-.009, .014), (.009, .014), (.009, -.002), (.0045, -.008),
               (-.0045, -.008), (-.009, -.002)]
    vertices, faces, chrome_faces = [], [], []
    for index in range(-13, 14):
        start = len(vertices)
        centers = []
        for step in range(49):
            t = step / 48
            z = low + .005 + t * (high - low - .010)
            x = index * .0385 + .54 * (z - middle) + .013 * (1 - cos(pi * t))
            profile_point = Vector((abs(x), z))
            if not all((b - a).cross(profile_point - a) >= .006 * (b - a).length for a, b in edges):
                continue
            y = -2.509 + .242 * x * x + .008 * t
            hit, _, _, _ = backing.ray_cast(to_local @ Vector((x, -3, z)), ray_direction)
            if hit is not None:
                y = min(y, (grille.matrix_world @ hit).y - .008)
            centers.append((x, y, z))
        if len(centers) < 2:
            continue
        for x, y, z in centers:
            for dx, dy in profile:
                vertices.append((x + dx, y + dy, z - .54 * dx))
        count = len(profile)
        for step in range(len(centers) - 1):
            start_ring = start + step * count
            end_ring = start_ring + count
            for side in range(count):
                adjacent = (side + 1) % count
                faces.append((start_ring + side, end_ring + side, end_ring + adjacent, start_ring + adjacent))
                if side in {2, 3, 4}:
                    chrome_faces.append(len(faces) - 1)
        faces.append(tuple(range(start, start + count)))
        end = start + (len(centers) - 1) * count
        faces.append(tuple(reversed(range(end, end + count))))

    if not vertices or min(point[0] for point in vertices) > -.33 or max(point[0] for point in vertices) < .33:
        raise ValueError("Diagonal grille insert must span both sides of the opening")
    insert = bpy.data.meshes.new("Diagonal grille insert")
    insert.from_pydata(vertices, [], faces)
    insert.materials.append(materials["gloss_black"])
    insert.materials.append(materials["grille_slat"])
    for face in chrome_faces:
        insert.polygons[face].material_index = 1
    bars = bpy.data.objects.new("Studio diagonal grille", insert)
    bpy.context.collection.objects.link(bars)

    for name in ("Emblem Front", "Emblem Grille"):
        emblem = bpy.data.objects[name]
        location = emblem.matrix_world.copy()
        location.translation.y -= .031
        emblem.matrix_world = location


def mark_lower_slats(grille):
    mesh = grille.data
    slat_index = len(mesh.materials)
    mesh.materials.append(materials["lower_slats"])
    neighbors = [[] for _ in mesh.vertices]
    for edge in mesh.edges:
        left, right = edge.vertices
        neighbors[left].append(right)
        neighbors[right].append(left)
    pending = set(range(len(mesh.vertices)))
    slats = set()
    while pending:
        component = []
        stack = [next(iter(pending))]
        while stack:
            index = stack.pop()
            if index not in pending:
                continue
            pending.remove(index)
            component.append(index)
            stack.extend(neighbors[index])
        points = [mesh.vertices[index].co for index in component]
        heights = [point.z for point in points]
        if (max(heights) - min(heights) < .012
                and min(abs(point.x) for point in points) < .002
                and max(abs(point.x) for point in points) > .29):
            slats.update(component)
    for polygon in mesh.polygons:
        if polygon.vertices[0] in slats:
            polygon.material_index = slat_index


def build_lower_lip(bumper, depsgraph):
    # Fit one thin trim strip to the existing lower lip, with no change to its silhouette.
    surface = BVHTree.FromObject(bumper, depsgraph)
    vertices, faces = [], []
    for step in range(61):
        x = .76 * (step / 30 - 1)
        taper = min(1, (31 - abs(step - 30)) / 4)
        height = .297 + .004 * (abs(x) / .76) ** 3
        for offset, relief in ((-.006, .0016), (0, .004), (.006, .0018)):
            z = height + offset * taper
            hit, _, _, _ = surface.ray_cast(Vector((x, -3, z)), Vector((0, 1, 0)))
            if hit is None:
                raise ValueError("Lower bumper trim exceeded its seating surface")
            vertices.append((x, hit.y - relief, z))
        if step:
            start = (step - 1) * 3
            for a in (start, start + 1):
                faces.append((a, a + 3, a + 4, a + 1))
    mesh = bpy.data.meshes.new("Lower bumper trim")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(materials["lower_lip"])
    for face in mesh.polygons:
        face.use_smooth = True
    trim = bpy.data.objects.new("Lower bumper trim", mesh)
    bpy.context.collection.objects.link(trim)
    return trim


if detail:
    build_diagonal_grille(bpy.data.objects["Grille"])
    mark_lower_slats(bpy.data.objects["LowerGrille"])

source_objects = [obj for obj in bpy.data.objects if select(obj)]
for source in source_objects:
    paint_shell = any(collection.name == "BodyPanels" for collection in source.users_collection)
    if detail and source.name in PANEL_RETURNS:
        source.data.materials.append(materials["panel_return"])
    for mod in source.modifiers:
        if mod.type == "SUBSURF":
            if detail and source.name in REFINED_CURVES:
                mod.levels = 3
            elif detail and (source.name in CLOSE_UP_PANELS or source.name in {"Grille", "Glass Headlight"}):
                mod.levels = 2
            else:
                mod.levels = min(mod.levels, 2 if paint_shell else 1)
        if mod.type == "NODES":
            mod.show_viewport = False
        if detail and source.name in PANEL_RETURNS and mod.type == "SOLIDIFY":
            # Keep a dark folded edge. The double-sided exterior needs no duplicate backing.
            mod.use_rim_only = True
            mod.material_offset_rim = len(source.data.materials) - 1

depsgraph = bpy.context.evaluated_depsgraph_get()
if detail:
    source_objects.append(build_lower_lip(bpy.data.objects["Bumper Front"], depsgraph))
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
    if detail and source.name in PANEL_RETURNS:
        # Separate the narrow folded edges from the painted surface normals.
        for polygon in geometry.polygons:
            if geometry.materials[polygon.material_index] == materials["panel_return"]:
                polygon.use_smooth = False
        if source.name == "Bumper Front":
            lower = len(geometry.materials)
            geometry.materials.append(materials["lower_bumper"])
            for polygon in geometry.polygons:
                if (geometry.materials[polygon.material_index] == materials["paint"]
                        and polygon.center.y < -2.05 and polygon.center.z < .55 and abs(polygon.normal.z) > .48):
                    polygon.material_index = lower
    if not any(materials[key] in textured_materials for key in keys):
        for uv in list(geometry.uv_layers):
            geometry.uv_layers.remove(uv)
    output = bpy.data.objects.new(source.name + " exported", geometry)
    bpy.context.collection.objects.link(output)
    if len(geometry.polygons) > budget(source):
        modifier = output.modifiers.new("Turn decimation", "DECIMATE")
        modifier.ratio = budget(source) / len(geometry.polygons)
    export_objects.append((source, output))

bpy.ops.object.select_all(action="DESELECT")
for _, obj in export_objects:
    obj.select_set(True)
for _, obj in export_objects:
    bpy.context.view_layer.objects.active = obj
    for mod in tuple(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)

if detail:
    parts = {}
    for source, obj in export_objects:
        part, bilateral = assembly_part(source)
        if bilateral:
            for side, half in split_assembly_sides(obj):
                parts.setdefault(part + "-" + side, []).append(half)
        else:
            parts.setdefault(part, []).append(obj)
    merged = [join_meshes(objects, "Workshop-part-" + part) for part, objects in parts.items()]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in merged:
        obj.select_set(True)
else:
    merged = [join_meshes([obj for _, obj in export_objects],
                          "S90 left front wheel" if front_wheel_only else "S90 studio model")]
for obj in merged:
    obj.data.calc_loop_triangles()
print("Turn mesh triangles:", sum(len(obj.data.loop_triangles) for obj in merged))
bpy.ops.export_scene.gltf(filepath=str(Path(export_args[0])),
                         export_format="GLB", use_selection=True, export_animations=False)
if atlas_directory:
    atlas_directory.cleanup()
