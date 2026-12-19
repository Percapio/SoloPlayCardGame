import math, random, sys
import bpy
import numpy as np

look, width_px, height_px, scale, out_path = sys.argv[sys.argv.index("--") + 1:]
width_px, height_px, scale = int(width_px), int(height_px), float(scale)
W, H = width_px / 100.0, height_px / 100.0
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for device in prefs.devices:
    device.use = device.type == "OPTIX"
scene.cycles.device = "GPU"
scene.cycles.samples = 160
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = round(width_px * scale), round(height_px * scale)
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = out_path
scene.view_settings.view_transform = "Standard"
camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
camera.data.type, camera.data.ortho_scale = "ORTHO", max(W, H)
camera.location = (0, 0, 10)
scene.collection.objects.link(camera)
scene.camera = camera


def linear(hex_colour):
    channels = [int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels) + (1.0,)


def material(name):
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    return made, made.node_tree.nodes, made.node_tree.links, made.node_tree.nodes["Principled BSDF"]


def area_light(location, size, energy, colour, target=(0, 0, 0)):
    light = bpy.data.lights.new("Area", "AREA")
    light.size, light.energy, light.color = size, energy, colour
    holder = bpy.data.objects.new("Area", light)
    holder.location = location
    direction = [t - l for t, l in zip(target, location)]
    from mathutils import Vector
    holder.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(holder)


def world(colour, strength):
    made = bpy.data.worlds.new("World")
    scene.world = made
    made.use_nodes = True
    background = made.node_tree.nodes["Background"]
    background.inputs["Color"].default_value, background.inputs["Strength"].default_value = linear(colour), strength


def plane(width, height, z, surface):
    mesh = bpy.data.meshes.new("Plane")
    mesh.from_pydata([(-width / 2, -height / 2, z), (width / 2, -height / 2, z), (width / 2, height / 2, z), (-width / 2, height / 2, z)], [], [(0, 1, 2, 3)])
    mesh.materials.append(surface)
    holder = bpy.data.objects.new("Plane", mesh)
    scene.collection.objects.link(holder)


def rounded_outline(width, height, radius, steps=10):
    points = []
    for cx, cy, start in ((width / 2 - radius, height / 2 - radius, 0), (-width / 2 + radius, height / 2 - radius, 90), (-width / 2 + radius, -height / 2 + radius, 180), (width / 2 - radius, -height / 2 + radius, 270)):
        for step in range(steps + 1):
            angle = math.radians(start + 90 * step / steps)
            points.append((cx + radius * math.cos(angle), cy + radius * math.sin(angle)))
    return points


def build_desk():
    wood, nodes, links, shader = material("Walnut")
    coords, mapping = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeMapping")
    grain, fine, ramp, bump = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeValToRGB"), nodes.new("ShaderNodeBump")
    mapping.inputs["Scale"].default_value = (0.45, 6.5, 1)
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Distortion"].default_value = 1.7, 9, 1.4
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value = 14, 6
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.32, linear("#2b170d")
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.72, linear("#8a5530")
    links.new(coords.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], grain.inputs["Vector"]); links.new(mapping.outputs["Vector"], fine.inputs["Vector"])
    links.new(grain.outputs["Fac"], ramp.inputs["Fac"]); links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
    links.new(fine.outputs["Fac"], bump.inputs["Height"]); bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.25, 0.01
    links.new(bump.outputs["Normal"], shader.inputs["Normal"]); shader.inputs["Roughness"].default_value = 0.38
    plane(W + 2, H + 2, 0, wood)

    leather, nodes, links, shader = material("Leather")
    coords, cells, tone, ramp, bump = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexVoronoi"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeValToRGB"), nodes.new("ShaderNodeBump")
    cells.feature, cells.inputs["Scale"].default_value = "DISTANCE_TO_EDGE", 17
    tone.inputs["Scale"].default_value, tone.inputs["Detail"].default_value = 0.7, 4
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.3, linear("#1c3a55")
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.75, linear("#27496a")
    for node in (cells, tone):
        links.new(coords.outputs["Object"], node.inputs["Vector"])
    links.new(tone.outputs["Fac"], ramp.inputs["Fac"]); links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
    links.new(cells.outputs["Distance"], bump.inputs["Height"]); bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.35, 0.02
    links.new(bump.outputs["Normal"], shader.inputs["Normal"]); shader.inputs["Roughness"].default_value = 0.66; shader.inputs["Specular IOR Level"].default_value = 0.28
    border = 0.2 if W > H else 0.05
    mat_w, mat_h = W - 2 * border, H - 2 * border
    outline = rounded_outline(mat_w, mat_h, 0.16)
    mesh = bpy.data.meshes.new("Mat")
    mesh.from_pydata([(x, y, 0.0) for x, y in outline], [], [tuple(range(len(outline)))])
    mesh.materials.append(leather)
    mat = bpy.data.objects.new("Mat", mesh)
    scene.collection.objects.link(mat)
    solid = mat.modifiers.new("Solid", "SOLIDIFY"); solid.thickness, solid.offset = 0.06, 1
    edge = mat.modifiers.new("Edge", "BEVEL"); edge.width, edge.segments, edge.limit_method = 0.02, 3, "ANGLE"

    thread, _, _, shader = material("Thread")
    shader.inputs["Base Color"].default_value, shader.inputs["Roughness"].default_value = linear("#c9a463"), 0.7
    stitch_mesh = bpy.data.meshes.new("Stitch")
    ring = 6
    verts, faces = [], []
    for k, (x, r) in enumerate(((-0.03, 0.002), (-0.022, 0.009), (0.022, 0.009), (0.03, 0.002))):
        verts += [(x, r * math.cos(2 * math.pi * i / ring), r * math.sin(2 * math.pi * i / ring)) for i in range(ring)]
        if k:
            faces += [((k - 1) * ring + i, (k - 1) * ring + (i + 1) % ring, k * ring + (i + 1) % ring, k * ring + i) for i in range(ring)]
    stitch_mesh.from_pydata(verts, [], faces); stitch_mesh.materials.append(thread)
    path = rounded_outline(mat_w - 0.14, mat_h - 0.14, 0.1, 6); path.append(path[0])
    travelled, spacing = 0.0, 0.085
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        length = math.hypot(x1 - x0, y1 - y0)
        while travelled < length:
            t = travelled / length
            stitch = bpy.data.objects.new("Stitch", stitch_mesh)
            stitch.location, stitch.rotation_euler = (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.062), (0, 0, math.atan2(y1 - y0, x1 - x0))
            scene.collection.objects.link(stitch)
            travelled += spacing
        travelled -= length
    world("#31465a", 0.55)
    reach = max(W, H)
    area_light((-W * 0.2, H * 0.55, reach * 0.5), reach * 0.3, 58 * reach, (1.0, 0.8, 0.56), (0, 0, 0))
    area_light((W * 0.55, -H * 0.3, reach * 0.6), reach * 0.5, 9 * reach, (0.6, 0.78, 1.0))


def build_tiles():
    size, pixels = 1.2, 512
    axis = (np.arange(pixels) + 0.5) / pixels
    u, v = np.meshgrid(axis, axis)
    to_a, to_b = np.hypot(u, 1 - v), np.hypot(1 - u, v)
    inside = np.clip((1 - np.maximum(to_a, to_b)) * pixels / 2, 0, 1)
    rim = np.clip(1.4 - np.abs(np.maximum(to_a, to_b) - 0.985) * pixels / 5, 0, 1)
    vein = np.clip(1.2 - np.abs(u - v) * pixels / 5, 0, 1) * np.clip((0.93 - np.maximum(to_a, to_b)) * 30, 0, 1)
    base, leaf, line = (np.array(linear(c)[:3]) for c in ("#3f6a73", "#4c7a82", "#93b6b4"))
    picture = base + (leaf - base) * inside[..., None]
    picture = picture + (line - picture) * (np.maximum(rim, vein * 0.7) * 0.42)[..., None]
    image = bpy.data.images.new("Leaf", pixels, pixels, float_buffer=True)
    image.colorspace_settings.name = "Linear Rec.709"
    image.pixels.foreach_set(np.dstack([picture, np.ones((pixels, pixels))]).astype(np.float32).ravel())

    grout, _, _, shader = material("Grout")
    shader.inputs["Base Color"].default_value, shader.inputs["Roughness"].default_value = linear("#34545b"), 0.95
    plane(W + 2, H + 2, 0.06, grout)
    cement, nodes, links, shader = material("Cement")
    coords, mapping, texture, info, vary, speckle, bump = (nodes.new(kind) for kind in ("ShaderNodeTexCoord", "ShaderNodeMapping", "ShaderNodeTexImage", "ShaderNodeObjectInfo", "ShaderNodeHueSaturation", "ShaderNodeTexNoise", "ShaderNodeBump"))
    texture.image, texture.extension = image, "EXTEND"
    mapping.inputs["Scale"].default_value, mapping.inputs["Location"].default_value = (1 / size, 1 / size, 1), (0.5, 0.5, 0)
    links.new(coords.outputs["Object"], mapping.inputs["Vector"]); links.new(mapping.outputs["Vector"], texture.inputs["Vector"])
    shade = nodes.new("ShaderNodeMapRange")
    shade.inputs["To Min"].default_value, shade.inputs["To Max"].default_value = 0.9, 1.08
    links.new(info.outputs["Random"], shade.inputs["Value"]); links.new(shade.outputs["Result"], vary.inputs["Value"])
    links.new(texture.outputs["Color"], vary.inputs["Color"]); links.new(vary.outputs["Color"], shader.inputs["Base Color"])
    speckle.inputs["Scale"].default_value, speckle.inputs["Detail"].default_value = 26, 5
    links.new(coords.outputs["Object"], speckle.inputs["Vector"]); links.new(speckle.outputs["Fac"], bump.inputs["Height"])
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.18, 0.01
    links.new(bump.outputs["Normal"], shader.inputs["Normal"]); shader.inputs["Roughness"].default_value = 0.62
    half = size / 2 - 0.009
    mesh = bpy.data.meshes.new("Tile")
    mesh.from_pydata([(x * half, y * half, z) for z in (0, 0.1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    mesh.materials.append(cement)
    columns, rows = math.ceil(W / size / 2) + 1, math.ceil(H / size / 2) + 1
    for i in range(-columns, columns + 1):
        for j in range(-rows, rows + 1):
            tile = bpy.data.objects.new("Tile", mesh)
            tile.location = (i * size, j * size, random.uniform(-0.004, 0.004))
            tile.rotation_euler = (random.uniform(-0.006, 0.006), random.uniform(-0.006, 0.006), ((i + j) % 2) * math.pi / 2 + random.uniform(-0.003, 0.003))
            edge = tile.modifiers.new("Edge", "BEVEL"); edge.width, edge.segments = 0.012, 3
            scene.collection.objects.link(tile)
    world("#cfe0e6", 0.5)
    reach = max(W, H)
    area_light((-W * 0.5, H * 0.75, reach * 0.55), reach * 0.16, 70 * reach, (1.0, 0.93, 0.82))


{"desk": build_desk, "tile": build_tiles}[look]()
bpy.ops.render.render(write_still=True)
print("RENDERED", out_path)
