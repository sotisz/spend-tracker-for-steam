#!/usr/bin/env python3
"""크롬 웹스토어 업로드용 ZIP 만들기.

    python3 build.py

dist/spend-tracker-<버전>.zip 이 생긴다. 크롬·웨일·엣지 등 크로미움 계열 브라우저용.
"""
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"

# 배포 ZIP에 넣을 것
INCLUDE = ["manifest.json", "background.js", "content", "ui", "icons", "_locales"]


def files():
    for name in INCLUDE:
        p = ROOT / name
        if p.is_file():
            yield p
        else:
            yield from sorted(x for x in p.rglob("*") if x.is_file() and not x.name.startswith("."))


def main():
    version = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))["version"]
    DIST.mkdir(exist_ok=True)
    out = DIST / f"spend-tracker-{version}.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files():  # manifest.json 이 ZIP 맨 위에 있어야 스토어가 받아 준다
            z.write(f, f.relative_to(ROOT).as_posix())
    print(f"  {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
