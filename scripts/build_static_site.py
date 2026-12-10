#!/usr/bin/env python3
"""Build the studio and the bundled English course for static hosting."""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUNDLED_COURSE = "jhs1_typing_500"


def build_site(source: Path, output: Path) -> None:
    shutil.copytree(source, output, ignore=shutil.ignore_patterns(".DS_Store"))
    shell = [p.relative_to(output).as_posix() for p in output.rglob("*") if p.is_file() and p.name != "sw.js"]
    index = output / "index.html"
    index.write_text(index.read_text().replace('<html lang="en">', '<html lang="en" data-built>'))
    digest = hashlib.sha256()
    target = output / "content" / BUNDLED_COURSE
    target.mkdir(parents=True)
    dataset = ROOT / "content" / BUNDLED_COURSE / "content.json"
    shutil.copy2(dataset, target)
    shutil.copytree(dataset.parent / "audio", target / "audio", ignore=shutil.ignore_patterns(".DS_Store"))
    shell.append((target / "content.json").relative_to(output).as_posix())
    for path in sorted(p for p in output.rglob("*") if p.is_file()):
        digest.update(path.relative_to(output).as_posix().encode())
        digest.update(path.read_bytes())
    worker = output / "sw.js"
    worker.write_text(worker.read_text().replace('"BUILD_HASH"', json.dumps(digest.hexdigest()[:16]))
                      .replace('["PRECACHE_FILES"]', json.dumps(sorted(shell))))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=ROOT / "app/site")
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    args = parser.parse_args()
    source, output = args.source.resolve(), args.output.resolve()
    if not source.is_dir() or output in {source, *source.parents} or source in output.parents:
        parser.error("Choose separate source and output directories.")
    if output.exists() and any(output.iterdir()):
        index = output / "index.html"
        html = index.read_text() if index.is_file() else ""
        markers = ('content="A local-first English typing app', '<title>Practice studio · Entyping</title>')
        if not any(marker in html for marker in markers):
            parser.error("The output directory must be empty or a previous Entyping build.")

    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent, prefix=".entyping-build-") as staging:
        candidate = Path(staging) / "site"
        backup = Path(staging) / "previous"
        build_site(source, candidate)
        if output.exists():
            output.rename(backup)
        try:
            candidate.rename(output)
        except OSError:
            if backup.exists() and not output.exists():
                backup.rename(output)
            raise
    print(f"Built {output} with the bundled bilingual course.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
