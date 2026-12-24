#!/usr/bin/env python3
"""Keep the Chrome, Brave and Opera GX builds of Tab Overflow Side Swipe in step.

The three build folders share all of their code. Only three files may differ
between them: manifest.json (its description only), browser.js and README.md.

    python3 tools/sync_builds.py --check    verify the builds match (exit 1 if not)
    python3 tools/sync_builds.py chrome     copy chrome/'s shared files into the other builds

Edit shared code in one build folder, copy it across with the second form, then
run --check before committing.
"""
import filecmp
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILDS = ("chrome", "brave", "opera-gx")
PER_BUILD_FILES = ("manifest.json", "browser.js", "README.md")  # these may differ
MANIFEST_KEYS_THAT_MAY_DIFFER = ("description",)


def shared_files(build):
    """Relative paths of every file in a build folder except the per-build ones."""
    base = ROOT / build
    return sorted(
        path.relative_to(base).as_posix()
        for path in base.rglob("*")
        if path.is_file() and path.relative_to(base).as_posix() not in PER_BUILD_FILES
    )


def check():
    """Return a list of human-readable problems; empty when the builds are in step."""
    problems = [f"{build}/ is missing" for build in BUILDS if not (ROOT / build).is_dir()]
    if problems:
        return problems

    reference = BUILDS[0]
    expected = set(shared_files(reference))
    for build in BUILDS[1:]:
        found = set(shared_files(build))
        for name in sorted(expected - found):
            problems.append(f"{build}/{name} is missing (present in {reference}/)")
        for name in sorted(found - expected):
            problems.append(f"{build}/{name} has no counterpart in {reference}/")
        for name in sorted(expected & found):
            if not filecmp.cmp(ROOT / reference / name, ROOT / build / name, shallow=False):
                problems.append(f"{build}/{name} differs from {reference}/{name}")

    manifests = {}
    for build in BUILDS:
        for name in PER_BUILD_FILES:
            if not (ROOT / build / name).is_file():
                problems.append(f"{build}/{name} is missing")
        path = ROOT / build / "manifest.json"
        if not path.is_file():
            continue
        try:
            manifest = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as err:
            problems.append(f"{build}/manifest.json cannot be read: {err}")
            continue
        for key in MANIFEST_KEYS_THAT_MAY_DIFFER:
            manifest.pop(key, None)
        manifests[build] = manifest

    for build in BUILDS[1:]:
        if build not in manifests or reference not in manifests:
            continue
        ours, theirs = manifests[build], manifests[reference]
        keys = sorted(key for key in set(ours) | set(theirs) if ours.get(key) != theirs.get(key))
        if keys:
            problems.append(f"{build}/manifest.json differs from {reference}/manifest.json in: {', '.join(keys)}")
    return problems


def sync(source):
    """Copy the shared files of one build folder into the other two."""
    for build in BUILDS:
        if build == source:
            continue
        for name in shared_files(source):
            target = ROOT / build / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / source / name, target)
        print(f"copied shared files: {source}/ -> {build}/")


def main(argv):
    if len(argv) == 2 and argv[1] in BUILDS:
        sync(argv[1])
    elif argv[1:] != ["--check"]:
        print(__doc__.strip())
        return 2

    problems = check()
    for problem in problems:
        print("MISMATCH:", problem)
    if problems:
        return 1
    print(f"OK: {', '.join(BUILDS)} share identical code; manifests match apart from the description.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
