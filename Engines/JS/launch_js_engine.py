#!/usr/bin/env python3
"""
Library:         launch_js_engine.py
Family:          Vanilla JS Parity Engine Launcher
Module Purpose:  Relative-path local HTTP server & browser launcher for Engines/JS/index.html
Architecture:    Zero-dependency Python 3 stdlib static server rooted at repository root so
                 ../../game_data/raw and ../../src/lib/lib_js resolve cleanly without CORS/404s.
Version:         1.0.0
Release_Version: 310
Date:            2026-12-14
Author:          Elton Boehnen · boehnenelton2024@gmail.com
"""

from __future__ import annotations

import argparse
import functools
import logging
import mimetypes
import socket
import sys
import threading
import time
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
LOG = logging.getLogger("sla.js_launcher")

# Relative path resolution anchored strictly to this script's location (Engines/JS/)
SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
ENTRY_HTML = SCRIPT_DIR / "index.html"
RAW_DATA_DIR = REPO_ROOT / "game_data" / "raw"
LIB_JS_DIR = REPO_ROOT / "src" / "lib" / "lib_js"


class EngineHTTPRequestHandler(SimpleHTTPRequestHandler):
    """Static handler with strict ES module & BEJSON MIME types and no-cache headers."""

    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".bejson": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
    }

    def send_head(self):
        # Block hidden dotfiles/dotdirs (e.g. .env, .git, .gitignore) and traversal segments
        raw_path = self.path.split("?", 1)[0].split("#", 1)[0]
        segments = [seg for seg in raw_path.split("/") if seg]
        if any(seg.startswith(".") or seg == ".." for seg in segments):
            self.send_error(403, "Forbidden: hidden or restricted path")
            return None
        return super().send_head()

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, format: str, *args: object) -> None:
        msg = format % args
        if " 404 " in msg or " 500 " in msg:
            LOG.warning("HTTP %s", msg)
        else:
            LOG.debug("HTTP %s", msg)


def find_available_port(host: str, start_port: int, max_attempts: int = 25) -> int:
    """Return start_port if free, otherwise scan upward for an open loopback port."""
    for offset in range(max_attempts):
        candidate = start_port + offset
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                sock.bind((host, candidate))
                return candidate
            except OSError:
                continue
    raise RuntimeError(
        f"No free port found in range {start_port}-{start_port + max_attempts - 1}"
    )


def validate_layout() -> str:
    """Verify relative repository paths exist and return the relative URL path to index.html."""
    missing = [
        p for p in (ENTRY_HTML, RAW_DATA_DIR, LIB_JS_DIR) if not p.exists()
    ]
    if missing:
        for path in missing:
            LOG.error("Missing required relative path: %s", path)
        raise FileNotFoundError(
            "Repository layout invalid; run launch_js_engine.py from inside Engines/JS/."
        )
    rel_entry = ENTRY_HTML.relative_to(REPO_ROOT).as_posix()
    return f"/{rel_entry}"


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Start a local HTTP server at the repo root and open Engines/JS/index.html."
    )
    parser.add_argument(
        "--host",
        default="127.0.0.1",
        help="Bind address (default: 127.0.0.1).",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=8765,
        help="Preferred TCP port (auto-increments if busy; default: 8765).",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Start the server without opening a browser tab.",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Enable verbose per-request HTTP logging.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if args.verbose:
        LOG.setLevel(logging.DEBUG)

    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("application/json", ".bejson")

    try:
        entry_rel_url = validate_layout()
        port = find_available_port(args.host, args.port)
    except Exception as exc:
        LOG.error("%s", exc)
        return 1

    handler = functools.partial(EngineHTTPRequestHandler, directory=str(REPO_ROOT))
    server = ThreadingHTTPServer((args.host, port), handler)
    url = f"http://{args.host}:{port}{entry_rel_url}"

    LOG.info("Serving repository root: %s", REPO_ROOT)
    LOG.info("Vanilla JS Engine URL:   %s", url)
    LOG.info("Press Ctrl+C to stop.")

    if not args.no_browser:
        def _open_browser() -> None:
            time.sleep(0.4)
            webbrowser.open(url)

        threading.Thread(target=_open_browser, daemon=True).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        LOG.info("Shutting down server...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
