#!/usr/bin/env python3
"""Generate Forge's missing 3D exercise assets with the pinned Kimorel CC0 authoring pipeline."""
import importlib.util
import json
import struct
import sys
from pathlib import Path

SOURCE_COMMIT = "f12c017a2570602dcb6024ed7ddc089cd41a6d5c"

PROFILES = {
    "forge-shrug-dumbbell": {
        "rig": "upper-quarter-v2", "regionVersion": "1.3.0",
        "contacts": ["left_foot", "right_foot"], "equipment": True,
        "articulations": [
            {"bone": "left_clavicle", "minRadians": 0.04},
            {"bone": "right_clavicle", "minRadians": 0.04}
        ]
    },
    "forge-shrug-barbell": {
        "rig": "upper-quarter-v2", "regionVersion": "1.3.0",
        "contacts": ["left_foot", "right_foot"], "sharedBar": True,
        "barGripSpan": 0.33,
        "articulations": [
            {"bone": "left_clavicle", "minRadians": 0.04},
            {"bone": "right_clavicle", "minRadians": 0.04}
        ]
    },
    "forge-shrug-band": {
        "rig": "upper-quarter-v2", "regionVersion": "1.3.0",
        "contacts": ["left_foot", "right_foot"],
        "elasticBand": {
            "anchor": [0, 0.025, 0.02],
            "attachments": [
                {"bone": "left_hand", "local": [0.02, -0.055, 0.005]},
                {"bone": "right_hand", "local": [-0.02, -0.055, 0.005]}
            ]
        },
        "articulations": [
            {"bone": "left_clavicle", "minRadians": 0.04},
            {"bone": "right_clavicle", "minRadians": 0.04}
        ]
    },
    "forge-prone-ytw": {
        "rig": "upper-quarter-v2", "regionVersion": "1.3.0",
        "contacts": ["pelvis", "chest"], "skinPatches": []
    },
    "forge-farmer-carry": {
        "rig": "upper-quarter-v2", "regionVersion": "1.3.0",
        "contacts": ["left_foot", "right_foot"], "equipment": True
    },
    "forge-towel-wring": {
        "rig": "upper-quarter-v2", "regionVersion": "1.3.0",
        "contacts": ["left_foot", "right_foot"],
        "props": [{"id": "towel", "translation": [0, 1.27, 0.23]}]
    },
    "forge-suitcase-carry": {
        "rig": "upper-quarter-v2", "regionVersion": "1.3.0",
        "contacts": ["left_foot", "right_foot"], "equipment": True,
        "equipmentHands": ["right"]
    }
}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_module(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def validate_glb(path):
    data = path.read_bytes()
    if len(data) < 20 or data[:4] != b"glTF":
        raise RuntimeError(f"Invalid GLB header: {path.name}")
    magic, version, total = struct.unpack_from("<III", data, 0)
    chunk_length, chunk_type = struct.unpack_from("<II", data, 12)
    if magic != 0x46546C67 or version != 2 or total != len(data) or chunk_type != 0x4E4F534A:
        raise RuntimeError(f"Invalid GLB container: {path.name}")
    document = json.loads(data[20:20 + chunk_length].decode("utf-8"))
    if not document.get("skins") or len(document["skins"][0].get("joints", [])) != 20:
        raise RuntimeError(f"Expected the shared 20-joint character rig: {path.name}")
    animations = document.get("animations", [])
    if len(animations) != 1 or animations[0].get("name") != "rep" or not animations[0].get("channels"):
        raise RuntimeError(f"Missing authored repetition animation: {path.name}")
    return {"file": path.name, "bytes": len(data), "joints": 20, "channels": len(animations[0]["channels"])}


def main():
    if len(sys.argv) != 4:
        raise SystemExit("usage: generate-kimorel-extensions.py KIMOREL_CHECKOUT OUTPUT_DIR FORGE_MOTIONS_PY")
    root = Path(sys.argv[1]).resolve()
    output = Path(sys.argv[2]).resolve()
    motion_source = Path(sys.argv[3]).resolve()
    character = root / "pipeline" / "character"
    for required in ("build.py", "motions.py", "motion-profiles.json", "equipment-profiles.json"):
        if not (character / required).is_file():
            raise SystemExit(f"Pinned Kimorel source is incomplete: {required}")

    profiles_path = character / "motion-profiles.json"
    profiles = read_json(profiles_path)
    profiles.update(PROFILES)
    write_json(profiles_path, profiles)

    equipment_path = character / "equipment-profiles.json"
    equipment = read_json(equipment_path)
    equipment["towel"] = {
        "boxes": [[0, 0, 0, 0.42, 0.035, 0.025]],
        "dimensions": [0.42, 0.035, 0.025]
    }
    write_json(equipment_path, equipment)

    family_path = character / "motion_forge.py"
    family_path.write_text(motion_source.read_text(encoding="utf-8"), encoding="utf-8")
    motions_path = character / "motions.py"
    motions_source = motions_path.read_text(encoding="utf-8")
    old = "'motion_band_lower', 'motion_final'"
    new = "'motion_band_lower', 'motion_final', 'motion_forge'"
    if new not in motions_source:
        if old not in motions_source:
            raise SystemExit("Cannot register Forge motion family in the pinned Kimorel source.")
        motions_source = motions_source.replace(old, new, 1)
        motions_path.write_text(motions_source, encoding="utf-8")

    builder = load_module(character / "build.py", "forge_kimorel_builder")
    output.mkdir(parents=True, exist_ok=True)
    geometry = builder.mesh()
    reports = []
    for exercise in PROFILES:
        target = output / (exercise + ".glb")
        builder.build(target, exercise=exercise, geometry=geometry)
        reports.append(validate_glb(target))

    manifest = {
        "source": "Kimorel original character and motion generator",
        "sourceCommit": SOURCE_COMMIT,
        "generatorLicense": "MIT",
        "generatedGeometryAndMotionLicense": "CC0-1.0",
        "models": reports
    }
    (output / "forge-custom-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("Forge custom 3D assets validated: " + json.dumps(reports, ensure_ascii=False))


if __name__ == "__main__":
    main()
