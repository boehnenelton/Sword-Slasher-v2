"""
Library:         Compile.py
Family:          Experimental Standalone Compiler
Module Purpose:  BEJSON 105 Raw Data Compiler, Single-File Bundler & Standalone HTML Game Builder
Architecture:    Uses official immutable src/lib/Lib_PY/Core/ libraries and injects compiled BEJSON tables
                 into Engines/Experimental/Compiler/standalone_template.html -> ../Compiled/standalone-game.html.
Version:         2.0.0
Release_Version: 300
Date:            2026-12-12
Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
License:         PolyForm-Noncommercial-1.0.0
Format_Creator:  Elton Boehnen
RELATIONAL_ID:   fbb31187-7f51-4d63-85fe-320b9c179a56
"""

import os
import json
import sys
import logging
import subprocess

log = logging.getLogger("ss2.compiler")

COMPILER_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(COMPILER_DIR, "../../.."))
PY_CORE_DIR = os.path.join(PROJECT_ROOT, "src", "lib", "Lib_PY", "Core")
CONFIG_PATH = os.path.join(COMPILER_DIR, "config.json")
TEMPLATE_PATH = os.path.join(COMPILER_DIR, "standalone_template.html")
BUNDLE_PLACEHOLDER = "/*__BEJSON_BUNDLE_PAYLOAD__*/"

if os.path.isdir(PY_CORE_DIR) and PY_CORE_DIR not in sys.path:
    sys.path.insert(0, PY_CORE_DIR)

try:
    import lib_bejson_Core_bejson_core as bejson_core
    CORE_RELEASE_VERSION = getattr(bejson_core, "RELEASE_VERSION", 320)
except Exception as err:
    bejson_core = None
    CORE_RELEASE_VERSION = 320
    log.warning(f"BEJSON Python Core import fallback: {err}")


def _ui(text: str = "") -> None:
    sys.stdout.write(text + "\n")
    sys.stdout.flush()


def load_config():
    if not os.path.exists(CONFIG_PATH):
        log.error(f"config.json not found at {CONFIG_PATH}")
        sys.exit(1)
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def resolve_paths(config):
    if config.get("use_external_raw", False):
        raw_path = os.path.abspath(os.path.join(COMPILER_DIR, config.get("external_raw_path", "../../../public/data")))
    else:
        raw_path = os.path.abspath(os.path.join(COMPILER_DIR, config.get("raw_data_path", "../../../game_data/raw")))

    compiled_path = os.path.abspath(os.path.join(COMPILER_DIR, config.get("compiled_data_path", "../Compiled")))
    engine_path = os.path.abspath(os.path.join(COMPILER_DIR, config.get("engine_path", "..")))
    return raw_path, compiled_path, engine_path


def _load_bejson_doc(file_full_path: str):
    if bejson_core and hasattr(bejson_core, "bejson_core_load_file"):
        try:
            doc = bejson_core.bejson_core_load_file(file_full_path)
            if isinstance(doc, dict):
                return {k: v for k, v in doc.items() if not str(k).startswith("_")}
        except Exception as err:
            log.debug(f"Core loader note for {os.path.basename(file_full_path)}: {err}")
    with open(file_full_path, "r", encoding="utf-8") as f:
        return json.load(f)


def compile_bejson_datasets():
    log.info("=" * 60)
    log.info(f"  BEJSON 105 DATA COMPILER & STANDALONE HTML BUILDER (Core R{CORE_RELEASE_VERSION})")
    log.info("=" * 60)

    config = load_config()
    raw_path, compiled_path, engine_path = resolve_paths(config)

    log.info(f"Config Loaded:  {CONFIG_PATH}")
    log.info(f"Engine Root:    {engine_path}")
    log.info(f"Raw Data Root:  {raw_path}")
    log.info(f"Compiled Root:  {compiled_path}")

    os.makedirs(compiled_path, exist_ok=True)

    collected_datasets = {}
    total_records = 0

    if os.path.exists(raw_path):
        for root, _, files in os.walk(raw_path):
            for file in sorted(files):
                if file.endswith(".bejson") or file.endswith(".json"):
                    file_full_path = os.path.join(root, file)
                    rel_name = os.path.relpath(file_full_path, raw_path).replace(os.sep, "/")
                    try:
                        doc = _load_bejson_doc(file_full_path)
                        rec_count = len(doc.get("Values", [])) if isinstance(doc, dict) else 0
                        collected_datasets[rel_name] = doc
                        total_records += rec_count
                        log.info(f"  + Scanned dataset: {rel_name} ({rec_count} records)")
                    except Exception as err:
                        log.warning(f"  ! Warning: Failed reading {rel_name}: {err}")
    else:
        log.warning(f"Target raw path does not exist: {raw_path}")

    target_filename = config.get("target_compiled_filename", "compiled_game_bundle.105.bejson")
    compiled_file_path = os.path.join(compiled_path, target_filename)

    single_bundle_payload = {
        "Format": "BEJSON",
        "Format_Version": "105a",
        "Format_Creator": "Elton Boehnen",
        "Schema_Name": "Unified Engine Data Bundle",
        "Schema_Version": "2.0.0-105",
        "Release_Version": 300,
        "Core_Release_Version": CORE_RELEASE_VERSION,
        "Author": "Elton Boehnen · boehnenelton2024@gmail.com",
        "Total_Datasets": len(collected_datasets),
        "Total_Records": total_records,
        "Datasets": collected_datasets
    }

    with open(compiled_file_path, "w", encoding="utf-8") as out_f:
        json.dump(single_bundle_payload, out_f, indent=2)

    if not os.path.exists(TEMPLATE_PATH):
        log.error(f"Standalone HTML template missing at {TEMPLATE_PATH}")
        sys.exit(1)

    with open(TEMPLATE_PATH, "r", encoding="utf-8") as tpl_f:
        template_html = tpl_f.read()

    if BUNDLE_PLACEHOLDER not in template_html:
        log.error(f"Template {TEMPLATE_PATH} missing placeholder {BUNDLE_PLACEHOLDER}")
        sys.exit(1)

    data_json_str = json.dumps(single_bundle_payload, separators=(",", ":"))
    compiled_html = template_html.replace(BUNDLE_PLACEHOLDER, data_json_str, 1)

    standalone_html_path = os.path.join(compiled_path, "standalone-game.html")
    with open(standalone_html_path, "w", encoding="utf-8") as html_out:
        html_out.write(compiled_html)

    log.info("-" * 60)
    log.info(f"[SUCCESS] Compiled {len(collected_datasets)} raw BEJSON datasets ({total_records} records):")
    log.info(f"          1. Dataset Bundle JSON:  -> {compiled_file_path}")
    log.info(f"          2. Single-File HTML Game: -> {standalone_html_path}")
    log.info("=" * 60)
    return compiled_file_path, standalone_html_path


def show_compiler_menu():
    config = load_config()
    raw_path, compiled_path, engine_path = resolve_paths(config)
    while True:
        _ui("\n" + "=" * 60)
        _ui("  SWORD SLASHER 2: BEJSON COMPILER & ENGINE MENU")
        _ui("=" * 60)
        _ui(f"  Config Path:    {CONFIG_PATH}")
        _ui(f"  Engine Root:    {engine_path}")
        _ui(f"  Game Data Raw:  {raw_path}")
        _ui(f"  Compiled Path:  {compiled_path}")
        _ui("-" * 60)
        _ui("  [1] Compile BEJSON Data & Build Standalone HTML Game")
        _ui("  [2] Run Standalone BEJSON Chunker (data_chunker.py)")
        _ui("  [3] Print Persistent Config Details")
        _ui("  [0] Exit Menu")
        _ui("=" * 60)

        try:
            choice = input("Select an option [0-3]: ").strip()
        except (KeyboardInterrupt, EOFError):
            _ui("\nExiting compiler menu.")
            break

        if choice == "1":
            compile_bejson_datasets()
        elif choice == "2":
            chunker_script = os.path.join(COMPILER_DIR, "data_chunker.py")
            if os.path.exists(chunker_script):
                subprocess.run([sys.executable, chunker_script], check=False)
            else:
                log.error(f"Chunker script not found at {chunker_script}")
        elif choice == "3":
            _ui(json.dumps(config, indent=2))
        elif choice == "0":
            _ui("Exiting compiler menu.")
            break
        else:
            log.warning("Invalid selection. Please choose 0-3.")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    if len(sys.argv) > 1 and sys.argv[1] in ["--batch", "--compile", "-c"]:
        compile_bejson_datasets()
    elif not sys.stdin.isatty():
        compile_bejson_datasets()
    else:
        show_compiler_menu()
