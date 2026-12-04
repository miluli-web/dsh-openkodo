"""Render `assets/icon.svg` to the `assets/icon-180.png` storefront tile.

`package.json` -> `icon` points at the SVG because the Host reads it directly,
but the awesome-dsh-plugin list and DSH storefronts only accept a GitHub-hosted
raster (png/jpg/jpeg/webp; SVG is refused), so the same mark is also committed
as a 180x180 PNG that storefront entries link to over
`raw.githubusercontent.com`.

The PNG is deliberately kept out of `package.json` -> `files`: nothing reads it
at runtime, and a tarball that carries a second copy of the icon only invites the
two to drift apart. Regenerate it from the SVG instead of editing it by hand:

    python scripts/render-icon.py

Requires `resvg-py` (`pip install resvg-py`); no other toolchain, no fonts.
Exit status is non-zero when the SVG is missing or fails to render.
"""
from __future__ import annotations

import sys
from pathlib import Path

import resvg_py

SIZE = 180

root = Path(__file__).resolve().parent.parent
source = root / "assets" / "icon.svg"
target = root / "assets" / "icon-180.png"


def main() -> int:
    if not source.is_file():
        print(f"missing source icon: {source}", file=sys.stderr)
        return 1
    png = resvg_py.svg_to_bytes(
        svg_path=str(source),
        width=SIZE,
        height=SIZE,
        background=None,
        # The mark is straight strokes and a circle; preciser geometry keeps the
        # 2.8px stroke edges clean at 5x the 36px source.
        shape_rendering="geometric_precision",
    )
    target.write_bytes(bytes(png))
    print(f"wrote {target.relative_to(root)} ({target.stat().st_size} bytes, {SIZE}x{SIZE})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
