"""
Library:         app.py
Family:          Flask Parity Engine Server
Module Purpose:  Standalone Flask Web Engine & API Server for Sword Slasher 2 (Shadow Link's Awakening)
Architecture:    Uses official immutable src/lib/Lib_PY/Core/ libraries to read BEJSON 105 data tables
                 dynamically from game_data/raw/ and serves the compiled standalone game bundle.
Version:         2.0.0
Release_Version: 300
Date:            2026-12-12
Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
Format_Creator:  Elton Boehnen
RELATIONAL_ID:   fbb31187-7f51-4d63-85fe-320b9c179a56
"""

import os
import json
import sys
import logging
from flask import Flask, jsonify, send_file, render_template_string

ENGINE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(ENGINE_DIR, "../.."))
PY_CORE_DIR = os.path.join(PROJECT_ROOT, "src", "lib", "Lib_PY", "Core")
log = logging.getLogger("ss2.engine")
CONFIG_PATH = os.path.join(ENGINE_DIR, "config.json")

if os.path.isdir(PY_CORE_DIR) and PY_CORE_DIR not in sys.path:
    sys.path.insert(0, PY_CORE_DIR)

try:
    import lib_bejson_Core_bejson_core as bejson_core
except Exception as err:
    bejson_core = None
    log.warning(f"BEJSON Python Core import fallback: {err}")


def _read_config_file():
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception as e:
            log.error(f"Error reading Engines/PY/config.json: {e}")
    return {}


_CFG = _read_config_file()
COMPILER_DIR = os.path.abspath(os.path.join(ENGINE_DIR, _CFG.get("compiler_path", "../Experimental/Compiler")))
RAW_DATA_DIR = os.path.abspath(os.path.join(ENGINE_DIR, _CFG.get("raw_data_path", "../../game_data/raw")))

if COMPILER_DIR not in sys.path:
    sys.path.append(COMPILER_DIR)

try:
    import Compile as compiler
except ImportError:
    compiler = None

app = Flask(__name__)

CURRENT_ROOM_SLUG = "shadow_cave"
ACTIVE_Y_ITEM = "shadow_boomerang"


def get_config():
    cfg = _read_config_file()
    if cfg:
        return cfg
    return {
        "engine_path": ".",
        "compiler_path": "../Experimental/Compiler",
        "raw_data_path": "../../game_data/raw",
        "compiled_data_path": "../Experimental/Compiled",
        "target_compiled_filename": "compiled_game_bundle.105.bejson",
        "flask_host": "127.0.0.1",
        "flask_port": 5000
    }


def _read_bejson_records(rel_path: str):
    """Read BEJSON table into list of dicts using O(1) field-name map (zero positional indexing)."""
    full_path = os.path.join(RAW_DATA_DIR, rel_path)
    if not os.path.exists(full_path):
        return []
    try:
        if bejson_core and hasattr(bejson_core, "bejson_core_load_file"):
            doc = bejson_core.bejson_core_load_file(full_path)
        else:
            with open(full_path, "r", encoding="utf-8") as f:
                doc = json.load(f)
    except Exception as err:
        log.warning(f"Failed loading BEJSON table {rel_path}: {err}")
        return []

    fields = doc.get("Fields", [])
    values = doc.get("Values", [])
    field_map = {str(f.get("name", "")).strip(): idx for idx, f in enumerate(fields) if isinstance(f, dict)}
    records = []
    for row in values:
        if not isinstance(row, list):
            continue
        rec = {}
        for fname, idx in field_map.items():
            if idx < len(row):
                val = row[idx]
                rec[fname] = val.strip() if isinstance(val, str) else val
        records.append(rec)
    return records


def load_levels_from_bejson():
    rows = _read_bejson_records("levels/levels.105.bejson")
    out = []
    for r in rows:
        slug = r.get("lvl_slug_code", "")
        if not slug:
            continue
        out.append({
            "slug": slug,
            "title": r.get("lvl_display_title", slug),
            "size": f"{r.get('lvl_width_tiles_count', 32)}x{r.get('lvl_height_tiles_count', 32)}",
            "type": r.get("lvl_victory_condition_type", "HUB"),
            "enabled": r.get("lvl_is_enabled_flag", True) is not False and r.get("lvl_victory_condition_type") != "DIMENSION_DISABLED"
        })
    return out


def load_biomes_from_bejson():
    rows = _read_bejson_records("biomes/biomes.105.bejson")
    return [
        {
            "id": r.get("biome_slug_code", ""),
            "name": r.get("biome_display_title", ""),
            "color": r.get("biome_ambient_color_hex", "#000000")
        }
        for r in rows if r.get("biome_slug_code")
    ]


def load_items_from_bejson():
    rows = _read_bejson_records("items/items.105.bejson")
    return [
        {
            "id": r.get("item_slug_code", ""),
            "name": r.get("item_display_name", ""),
            "category": r.get("item_category_type", ""),
            "description": r.get("item_description_text", "")
        }
        for r in rows if r.get("item_slug_code")
    ]


def get_compiled_dir():
    cfg = get_config()
    return os.path.abspath(os.path.join(ENGINE_DIR, cfg.get("compiled_data_path", "../Experimental/Compiled")))


def get_compiled_bundle_path():
    cfg = get_config()
    target_filename = cfg.get("target_compiled_filename", "compiled_game_bundle.105.bejson")
    return os.path.join(get_compiled_dir(), target_filename)


def get_standalone_html_path():
    return os.path.join(get_compiled_dir(), "standalone-game.html")


def ensure_compiled_bundle():
    bundle_path = get_compiled_bundle_path()
    html_path = get_standalone_html_path()
    if not os.path.exists(bundle_path) or not os.path.exists(html_path):
        log.info(f"Compiled artifacts missing ({bundle_path}). Invoking compiler...")
        if compiler and hasattr(compiler, "compile_bejson_datasets"):
            compiler.compile_bejson_datasets()
        else:
            log.warning("Compiler module missing. Cannot auto-compile.")


@app.route("/")
def index_html():
    """Serves the compiled single-file standalone game or fallback telemetry shell."""
    ensure_compiled_bundle()
    standalone_path = get_standalone_html_path()
    if os.path.exists(standalone_path):
        return send_file(standalone_path)

    levels = load_levels_from_bejson()
    return render_template_string("""
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sword Slasher 2: Flask Parity Engine</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #000000; color: #FFFFFF; font-family: monospace; padding: 24px; }
    h1 { color: #DE2626; margin-bottom: 12px; }
    .btn-group { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
    .btn { background: #18181b; color: #FFFFFF; border: 1px solid #DE2626; padding: 6px 12px; border-radius: 4px; font-family: monospace; }
  </style>
</head>
<body>
  <h1>Sword Slasher 2 — Flask Parity Engine</h1>
  <p>Run <code>python3 Engines/Experimental/Compiler/Compile.py --compile</code> to build standalone-game.html.</p>
  <div class="btn-group">
    {% for lvl in levels %}
      <span class="btn">{{ lvl.title }} ({{ lvl.size }}){% if not lvl.enabled %} [SEALED]{% endif %}</span>
    {% endfor %}
  </div>
</body>
</html>
""", levels=levels)


@app.route("/api/health")
def api_health():
    return jsonify({
        "status": "healthy",
        "engine": "Flask Parity Engine",
        "version": "2.0.0",
        "bejson_format": "105a",
        "release_version": 300,
        "core_loaded": bejson_core is not None,
        "active_room": CURRENT_ROOM_SLUG,
        "active_y_item": ACTIVE_Y_ITEM
    })


@app.route("/api/debug/rooms")
def api_debug_rooms():
    return jsonify({
        "rooms": load_levels_from_bejson(),
        "active_room": CURRENT_ROOM_SLUG,
        "items": load_items_from_bejson(),
        "active_y_item": ACTIVE_Y_ITEM,
        "biomes": load_biomes_from_bejson()
    })


@app.route("/api/debug/biomes")
def api_debug_biomes():
    return jsonify({"biomes": load_biomes_from_bejson()})


@app.route("/api/debug/room/<slug>", methods=["GET", "POST"])
def api_switch_debug_room(slug):
    global CURRENT_ROOM_SLUG
    levels = load_levels_from_bejson()
    match = next((r for r in levels if r["slug"] == slug), None)
    if not match:
        return jsonify({"error": "Level not found in BEJSON dataset", "slug": slug}), 404
    if not match["enabled"] and slug != "debug_chamber":
        return jsonify({"error": "Dimension is currently sealed/disabled", "slug": slug}), 403
    CURRENT_ROOM_SLUG = slug
    return jsonify({"success": True, "active_room": CURRENT_ROOM_SLUG, "room_info": match})


@app.route("/api/data/bundle")
def api_data_bundle():
    bundle_path = get_compiled_bundle_path()
    if not os.path.exists(bundle_path):
        ensure_compiled_bundle()

    if os.path.exists(bundle_path):
        with open(bundle_path, "r", encoding="utf-8") as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Compiled bundle not found", "path": bundle_path}), 404


@app.route("/api/data/config")
def api_data_config():
    return jsonify(get_config())


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    import argparse

    cfg = get_config()
    default_host = cfg.get("flask_host", "127.0.0.1")
    default_port = int(cfg.get("flask_port", 5000))

    parser = argparse.ArgumentParser(description="Flask Parity Engine Server")
    parser.add_argument("--host", default=default_host, help="Host to bind")
    parser.add_argument("--port", type=int, default=default_port, help="Port to bind")
    args = parser.parse_args()

    ensure_compiled_bundle()
    log.info(f"Starting Flask Parity Engine on http://{args.host}:{args.port}")
    app.run(host=args.host, port=args.port, debug=False)
