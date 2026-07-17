"""Generate the canonical shelf and book GLBs for the visual prototype.

Run with:
  blender --background --python scripts/blender/generate-library-assets.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bpy


ROOT = Path(__file__).resolve().parents[2]
BLEND_PATH = ROOT / "assets-source" / "blender" / "tactile-library-assets.blend"
MODEL_DIR = ROOT / "assets-source" / "models"


def reset_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in list(bpy.data.collections):
        if collection.name != "Collection":
            bpy.data.collections.remove(collection)
    for value in list(bpy.data.materials):
        bpy.data.materials.remove(value)


def material(name: str, color: tuple[float, float, float, float], roughness: float, metallic: float = 0.0):
    value = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    value.diffuse_color = color
    value.use_nodes = True
    principled = value.node_tree.nodes.get("Principled BSDF")
    principled.inputs["Base Color"].default_value = color
    principled.inputs["Roughness"].default_value = roughness
    principled.inputs["Metallic"].default_value = metallic
    return value


def move_to_collection(obj: bpy.types.Object, collection: bpy.types.Collection) -> None:
    for source in list(obj.users_collection):
        source.objects.unlink(obj)
    collection.objects.link(obj)


def rounded_box(
    name: str,
    location: tuple[float, float, float],
    dimensions: tuple[float, float, float],
    bevel: float,
    mat: bpy.types.Material,
    parent: bpy.types.Object,
    collection: bpy.types.Collection,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        modifier = obj.modifiers.new(name="Edge softness", type="BEVEL")
        modifier.width = bevel
        modifier.segments = 3
    obj.data.materials.append(mat)
    obj.parent = parent
    move_to_collection(obj, collection)
    return obj


def empty(name: str, collection: bpy.types.Collection, location=(0.0, 0.0, 0.0)) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.location = location
    collection.objects.link(obj)
    return obj


def new_collection(name: str) -> bpy.types.Collection:
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    return collection


def build_shelf(wood: bpy.types.Material, brass: bpy.types.Material) -> bpy.types.Collection:
    collection = new_collection("ShelfAsset")
    root = empty("ShelfRoot", collection)
    rounded_box("BackPanel", (0.0, 0.34, 3.72), (10.0, 0.18, 7.0), 0.035, wood, root, collection)
    rounded_box("SideLeft", (-5.18, -0.05, 3.75), (0.36, 1.05, 7.5), 0.055, wood, root, collection)
    rounded_box("SideRight", (5.18, -0.05, 3.75), (0.36, 1.05, 7.5), 0.055, wood, root, collection)

    for index, z in enumerate((0.25, 2.62, 4.99, 7.36)):
        board_name = f"Shelf_{index}" if index < 3 else "TopPanel"
        rounded_box(board_name, (0.0, -0.10, z), (10.2, 1.15, 0.22), 0.045, wood, root, collection)
        if index < 3:
            rounded_box(
                f"FrontTrim_{index}",
                (0.0, -0.71, z + 0.015),
                (10.28, 0.16, 0.30),
                0.04,
                wood,
                root,
                collection,
            )
            rounded_box(
                f"BrassInlay_{index}",
                (0.0, -0.805, z + 0.105),
                (9.94, 0.012, 0.025),
                0.006,
                brass,
                root,
                collection,
            )
    return collection


def build_hardcover(cloth: bpy.types.Material, paper: bpy.types.Material, foil: bpy.types.Material) -> bpy.types.Collection:
    collection = new_collection("HardcoverAsset")
    root = empty("BookRoot", collection)
    width, depth, height = 1.34, 0.34, 2.18
    rounded_box("PageBlock", (0.045, 0.0, height / 2), (width - 0.15, depth - 0.09, height - 0.15), 0.035, paper, root, collection)
    rounded_box("CoverBack", (0.0, depth / 2, height / 2), (width, 0.045, height), 0.025, cloth, root, collection)
    rounded_box("Spine", (-width / 2 + 0.055, 0.0, height / 2), (0.11, depth + 0.06, height), 0.045, cloth, root, collection)

    pivot = empty("CoverFrontPivot", collection, (-width / 2, -depth / 2, height / 2))
    pivot.parent = root
    rounded_box("CoverFront", (width / 2, 0.0, 0.0), (width, 0.045, height), 0.025, cloth, pivot, collection)
    frame_width = width * 0.72
    frame_height = height * 0.78
    frame_center_x = width / 2
    frame_depth = -0.029
    rounded_box("FoilTop", (frame_center_x, frame_depth, frame_height / 2), (frame_width, 0.008, 0.018), 0.006, foil, pivot, collection)
    rounded_box("FoilBottom", (frame_center_x, frame_depth, -frame_height / 2), (frame_width, 0.008, 0.018), 0.006, foil, pivot, collection)
    rounded_box("FoilLeft", (frame_center_x - frame_width / 2, frame_depth, 0.0), (0.018, 0.008, frame_height), 0.006, foil, pivot, collection)
    rounded_box("FoilRight", (frame_center_x + frame_width / 2, frame_depth, 0.0), (0.018, 0.008, frame_height), 0.006, foil, pivot, collection)

    for index in range(5):
        rounded_box(
            f"PageFan_{index}",
            (0.03 + index * 0.006, -depth / 2 + 0.025 + index * 0.008, height / 2),
            (width - 0.18, 0.008, height - 0.19),
            0.012,
            paper,
            root,
            collection,
        )

    pivot.rotation_mode = "XYZ"
    pivot.rotation_euler.z = 0.0
    pivot.keyframe_insert(data_path="rotation_euler", frame=1, index=2, group="cover_open")
    pivot.rotation_euler.z = math.radians(-118.0)
    pivot.keyframe_insert(data_path="rotation_euler", frame=28, index=2, group="cover_open")
    if pivot.animation_data and pivot.animation_data.action:
        pivot.animation_data.action.name = "cover_open"
    pivot.rotation_euler.z = 0.0
    return collection


def build_paperback(paper_cover: bpy.types.Material, paper: bpy.types.Material) -> bpy.types.Collection:
    collection = new_collection("PaperbackAsset")
    root = empty("BookRoot", collection)
    width, depth, height = 1.26, 0.27, 2.04
    rounded_box("PageBlock", (0.02, 0.0, height / 2), (width - 0.08, depth - 0.035, height - 0.09), 0.028, paper, root, collection)
    rounded_box("CoverFront", (0.0, -depth / 2, height / 2), (width, 0.022, height), 0.018, paper_cover, root, collection)
    rounded_box("CoverBack", (0.0, depth / 2, height / 2), (width, 0.022, height), 0.018, paper_cover, root, collection)
    rounded_box("Spine", (-width / 2 + 0.025, 0.0, height / 2), (0.05, depth + 0.02, height), 0.022, paper_cover, root, collection)
    return collection


def export_collection(collection: bpy.types.Collection, filename: str) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in collection.all_objects:
        obj.hide_set(False)
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(MODEL_DIR / filename),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_animations=True,
        export_yup=True,
    )


def main() -> None:
    BLEND_PATH.parent.mkdir(parents=True, exist_ok=True)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    reset_scene()

    wood = material("Wood", (0.62, 0.43, 0.25, 1.0), 0.66)
    brass = material("Brass", (0.55, 0.31, 0.08, 1.0), 0.28, 0.88)
    cloth = material("CoverCloth", (0.17, 0.28, 0.24, 1.0), 0.78)
    paper = material("Paper", (0.89, 0.84, 0.72, 1.0), 0.91)
    foil = material("Foil", (0.63, 0.38, 0.09, 1.0), 0.25, 0.9)
    paper_cover = material("PaperCover", (0.44, 0.49, 0.53, 1.0), 0.82)

    shelf = build_shelf(wood, brass)
    hardcover = build_hardcover(cloth, paper, foil)
    paperback = build_paperback(paper_cover, paper)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH))
    Path(f"{BLEND_PATH}1").unlink(missing_ok=True)
    export_collection(shelf, "shelf-oak-v1.glb")
    export_collection(hardcover, "hardcover-cloth-v1.glb")
    export_collection(paperback, "paperback-v1.glb")
    print(f"Saved {BLEND_PATH}")
    print(f"Exported models to {MODEL_DIR}")


if __name__ == "__main__":
    main()
