# =============================================================================
# EH3D-STUDIO - tools/test_scripts.py
# Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
# GPL-3.0-or-later - see LICENSE
# =============================================================================
"""The scripts of tools/ start: Node refuses a `#!` line that is not the first one of the file. Nothing is run: it only reads the files."""
from __future__ import annotations

import unittest
from pathlib import Path

TOOLS = Path(__file__).resolve().parent


class ShebangTests(unittest.TestCase):
    def test_a_shebang_is_only_on_the_first_line(self) -> None:
        for path in sorted(TOOLS.glob("*.mjs")):
            lines = path.read_text(encoding="utf-8").splitlines()
            late = [number for number, line in enumerate(lines, 1) if number > 1 and line.startswith("#!")]
            self.assertEqual(late, [], path.name)


if __name__ == "__main__":
    unittest.main()
