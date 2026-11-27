#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "fonttools>=4.55.0",
#   "brotli>=1.1.0",
# ]
# ///
"""
Hand-run web font subsetting script for PlayerLog.

Downloads pinned upstream TTF sources from google/fonts (verified by SHA-256 and
cached in .cache/font-sources/), subsets each font into two WOFF2 files:
  - *-core.woff2 : ASCII + common punctuation used across pages (preloaded)
  - *-ext.woff2  : Remaining used characters + Latin-1 + Latin Extended-A
                   (loaded on demand via exact unicode-range)

Also drops unused OpenType features, TrueType bytecode hinting, redundant tables,
and glyph names; trims JetBrains Mono's unused 100..400 variable master while
keeping 400..800 exact masters by default so wght=500 renders pixel-identically;
validates every generated WOFF2 file; and syncs @font-face declarations in
src/App.css.

Run manually with:
    uv run scripts/subset-fonts.py

Optional flags (opt-in trade-offs that alter rendering slightly):
    --drop-mono-calt     Drop JetBrains Mono `calt` programming ligatures
                         (saves ~15.5 KB on jetbrains-mono-core.woff2, but changes
                         rendering of `//` in URLs and code operator ligatures).
    --pin-mono-wght-500  Restrict JetBrains Mono `wght` further from 400..800 to
                         400..500 (saves ~1.5 KB on core and ~1.0 KB on ext, but
                         rounds gvar deltas at wght=500 by up to 0.9 FUnits).
    --no-ext-blue-zones  Omit FreeType Latin auto-hinter blue-zone calibration
                         glyphs from *-ext.woff2 cmap (saves ~0.7 KB per ext file,
                         but causes 0.5-1px vertical shift on Linux/FreeType).
    --source-dir DIR     Use local upstream TTF files instead of downloading.
    --no-css-update      Generate WOFF2 files without modifying src/App.css.

When to rerun:
  1. New characters outside ASCII + Latin-1 + Latin Extended-A are added to UI
     copy or seed data (e.g., currency symbols, arrows, math operators).
  2. A new font weight, style (e.g., italic), or variable axis value is used.
  3. An OpenType feature (e.g., frac, smcp, ss01) or CSS `hyphens: auto`
     (requiring U+2010) is enabled in CSS.
  4. A new web font family is added or upstream font versions are upgraded.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import os
import re
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = REPO_ROOT / "src"
OUT_DIR = REPO_ROOT / "public" / "fonts"
CSS_PATH = REPO_ROOT / "src" / "App.css"
DEFAULT_CACHE_DIR = REPO_ROOT / ".cache" / "font-sources"

GOOGLE_FONTS_COMMIT = "06bfe0d62a98375cb09c942fa18e68bd32cff057"

# Printable ASCII (U+0020..U+007E) + NBSP (0-contour glyph, avoids &nbsp; pulling ext)
# + common punctuation used across pages (middle dot, en/em dashes, curly quotes, ellipsis).
CORE_CODEPOINTS: frozenset[int] = frozenset(range(0x0020, 0x007F)) | frozenset(
    {
        0x00A0,  # NO-BREAK SPACE
        0x00B7,  # MIDDLE DOT (·) — used heavily across home page & rail
        0x2013,  # EN DASH (–)
        0x2014,  # EM DASH (—)
        0x2018,  # LEFT SINGLE QUOTATION MARK (‘)
        0x2019,  # RIGHT SINGLE QUOTATION MARK (’)
        0x201C,  # LEFT DOUBLE QUOTATION MARK (“)
        0x201D,  # RIGHT DOUBLE QUOTATION MARK (”)
        0x2026,  # HORIZONTAL ELLIPSIS (…)
    }
)

# Latin-1 Supplement (U+00A0..U+00FF) + Latin Extended-A (U+0100..U+017F)
LATIN1_AND_EXT_A: frozenset[int] = frozenset(range(0x00A0, 0x0180))

# FreeType Latin auto-hinter blue-zone & standard-width calibration letters.
# Most of these base glyphs already exist in *-ext.woff2 as TrueType composite
# components (for À, É, Ö, ë, Č, etc.). Mapping them in ext's cmap (while keeping
# them OUT of ext's CSS unicode-range!) lets FreeType FT_LOAD_TARGET_LIGHT compute
# identical vertical blue zones (cap-height, x-height, baseline) for core and ext,
# preventing 0.5-1px vertical jumps on accented letters like Melinoë.
FREETYPE_LATIN_BLUE_ZONE_CPS: frozenset[int] = frozenset(
    ord(c) for c in "THEZOCQSLUfijkdbhltIxzroescpqgjymnuvwAVW"
)

# Control / whitespace characters excluded from cmap/unicode-range
EXCLUDED_CODEPOINTS: frozenset[int] = frozenset(range(0x0000, 0x0020)) | frozenset(
    {0x007F, 0xFEFF}
)

CSS_BEGIN_MARKER = "/* BEGIN generated-font-faces */"
CSS_END_MARKER = "/* END generated-font-faces */"


@dataclass(frozen=True)
class FontSpec:
    key: str
    family: str
    css_weight: str
    css_style: str
    source_filename: str
    source_url: str
    source_sha256: str
    core_filename: str
    ext_filename: str
    core_features: tuple[str, ...]
    ext_features: tuple[str, ...]
    default_wght_range: tuple[float, float] | None = None


FONT_SPECS: tuple[FontSpec, ...] = (
    FontSpec(
        key="barlow-400",
        family="Barlow",
        css_weight="400",
        css_style="normal",
        source_filename="Barlow-Regular.ttf",
        source_url=f"https://raw.githubusercontent.com/google/fonts/{GOOGLE_FONTS_COMMIT}/ofl/barlow/Barlow-Regular.ttf",
        source_sha256="95aa02c7c43096e0dd44d787ba6216864a67157e402adab59b35572e0c1577ea",
        core_filename="barlow-400-core.woff2",
        ext_filename="barlow-400-ext.woff2",
        core_features=("kern", "liga", "tnum", "ccmp", "mark", "mkmk"),
        ext_features=("kern", "ccmp", "mark", "mkmk"),
    ),
    FontSpec(
        key="barlow-500",
        family="Barlow",
        css_weight="500",
        css_style="normal",
        source_filename="Barlow-Medium.ttf",
        source_url=f"https://raw.githubusercontent.com/google/fonts/{GOOGLE_FONTS_COMMIT}/ofl/barlow/Barlow-Medium.ttf",
        source_sha256="f8906f762cb73dca441da034bc363b2d8e2e68bc10d5c05e58717646c20cc4b4",
        core_filename="barlow-500-core.woff2",
        ext_filename="barlow-500-ext.woff2",
        core_features=("kern", "liga", "tnum", "ccmp", "mark", "mkmk"),
        ext_features=("kern", "ccmp", "mark", "mkmk"),
    ),
    FontSpec(
        key="barlow-600",
        family="Barlow",
        css_weight="600",
        css_style="normal",
        source_filename="Barlow-SemiBold.ttf",
        source_url=f"https://raw.githubusercontent.com/google/fonts/{GOOGLE_FONTS_COMMIT}/ofl/barlow/Barlow-SemiBold.ttf",
        source_sha256="86577cb32f8abe3673db53ca0f4221e6856751a4f6730c867e00f720f8bb1fc5",
        core_filename="barlow-600-core.woff2",
        ext_filename="barlow-600-ext.woff2",
        core_features=("kern", "liga", "tnum", "ccmp", "mark", "mkmk"),
        ext_features=("kern", "ccmp", "mark", "mkmk"),
    ),
    FontSpec(
        key="jetbrains-mono",
        family="JetBrains Mono",
        css_weight="400 500",
        css_style="normal",
        source_filename="JetBrainsMono[wght].ttf",
        source_url=f"https://raw.githubusercontent.com/google/fonts/{GOOGLE_FONTS_COMMIT}/ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf",
        source_sha256="48715a42ec242c21e9f02692891e147d022299a52e48d5e413e1a942193ffeda",
        core_filename="jetbrains-mono-core.woff2",
        ext_filename="jetbrains-mono-ext.woff2",
        core_features=("calt",),
        ext_features=(),
        # Upstream has masters at 100, 400, 800. Trimming to 400..800 drops the
        # unused 100..400 master with zero interpolation rounding at wght=500.
        default_wght_range=(400.0, 800.0),
    ),
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def ensure_source_font(spec: FontSpec, source_dir: Path) -> Path:
    source_dir.mkdir(parents=True, exist_ok=True)
    path = source_dir / spec.source_filename
    if path.is_file():
        digest = sha256_bytes(path.read_bytes())
        if digest != spec.source_sha256:
            raise RuntimeError(
                f"Checksum mismatch for cached {path}: got {digest}, expected {spec.source_sha256}"
            )
        return path

    print(
        f"Downloading {spec.source_filename} from pinned google/fonts ({GOOGLE_FONTS_COMMIT[:10]})..."
    )
    req = urllib.request.Request(
        spec.source_url, headers={"User-Agent": "my-games-subset-fonts/1.0"}
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read()
    digest = sha256_bytes(data)
    if digest != spec.source_sha256:
        raise RuntimeError(
            f"Checksum mismatch for downloaded {spec.source_url}: got {digest}, expected {spec.source_sha256}"
        )
    path.write_bytes(data)
    return path


def scan_used_codepoints(src_dir: Path) -> set[int]:
    """Collect all codepoints appearing in non-test source files under src/."""
    used: set[int] = set()
    for root, _, files in os.walk(src_dir):
        for fname in sorted(files):
            if not fname.endswith((".ts", ".tsx", ".css", ".html", ".json")):
                continue
            if ".test." in fname:
                continue
            text = (Path(root) / fname).read_text(encoding="utf-8")
            for ch in text:
                cp = ord(ch)
                if cp not in EXCLUDED_CODEPOINTS:
                    used.add(cp)
    return used


def format_unicode_range(codepoints: set[int] | list[int]) -> str:
    cps = sorted(codepoints)
    if not cps:
        return ""
    ranges: list[list[int]] = []
    for cp in cps:
        if ranges and cp == ranges[-1][1] + 1:
            ranges[-1][1] = cp
        else:
            ranges.append([cp, cp])
    parts = [
        f"U+{start:04X}" if start == end else f"U+{start:04X}-{end:04X}"
        for start, end in ranges
    ]
    return ", ".join(parts)


def check_ofl_rfn(font: TTFont, spec: FontSpec) -> None:
    """Guardrail: detect if an OFL source declares a Reserved Font Name."""
    if "name" not in font:
        return
    for record in font["name"].names:
        if record.nameID in (0, 13):
            text = record.toUnicode()
            if "reserved font name" in text.lower():
                raise RuntimeError(
                    f"{spec.key} declares a Reserved Font Name in nameID={record.nameID}; "
                    "rename internal name records before distributing a subset."
                )


def subset_font(
    src_path: Path,
    spec: FontSpec,
    target_cps: set[int],
    features: tuple[str, ...],
    wght_range: tuple[float, float] | None,
) -> tuple[bytes, TTFont]:
    font = TTFont(src_path, recalcTimestamp=False)
    check_ofl_rfn(font, spec)

    src_cmap = set((font.getBestCmap() or {}).keys())
    available_cps = (target_cps & src_cmap) - EXCLUDED_CODEPOINTS
    if not available_cps:
        raise RuntimeError(f"No matching codepoints for {spec.key}")

    opts = Options()
    opts.layout_features = list(features)
    opts.hinting = False
    opts.glyph_names = False
    opts.recalc_timestamp = False
    opts.drop_tables += ["DSIG"]
    # Preserve copyright (0), family/subfamily/full/PS names (1-6, 16-17), license URL (14);
    # fontTools automatically preserves fvar/STAT-referenced nameIDs.
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 14, 16, 17]
    opts.name_legacy = False

    subsetter = Subsetter(options=opts)
    subsetter.populate(unicodes=available_cps)
    subsetter.subset(font)

    # Restrict variable axes AFTER subsetting (avoids fontTools gvar KeyError on empty glyphs)
    if wght_range is not None and "fvar" in font:
        font = instantiateVariableFont(font, {"wght": wght_range}, inplace=False)
        font.recalcTimestamp = False
        # Drop redundant identity avar table
        if "avar" in font:
            is_identity = all(
                all(k == v for k, v in seg.items())
                for seg in font["avar"].segments.values()
            )
            if is_identity:
                del font["avar"]

    # Drop zero-delta HVAR (monospace has identical advance widths across weights)
    if "HVAR" in font:
        var_store = font["HVAR"].table.VarStore
        has_nonzero = bool(
            var_store
            and any(
                any(val != 0 for row in vd.Item for val in row)
                for vd in var_store.VarData
            )
        )
        if not has_nonzero:
            del font["HVAR"]

    # Drop empty GSUB / GPOS tables left behind after feature pruning
    for tag in ("GSUB", "GPOS"):
        if tag in font:
            table = font[tag].table
            if not table or not table.LookupList or len(table.LookupList.Lookup) == 0:
                del font[tag]

    # Drop GDEF if neither GSUB nor GPOS remains
    if "GDEF" in font and "GSUB" not in font and "GPOS" not in font:
        del font["GDEF"]

    # Save explicitly as WOFF2 (Options.flavor alone does not set TTFont.flavor)
    font.flavor = "woff2"
    buf = io.BytesIO()
    font.save(buf)
    woff2_bytes = buf.getvalue()
    reloaded = TTFont(io.BytesIO(woff2_bytes))
    return woff2_bytes, reloaded


def validate_pair(
    spec: FontSpec,
    src_path: Path,
    core_font: TTFont,
    ext_font: TTFont,
    core_urange_cps: set[int],
    ext_urange_cps: set[int],
    expected_union: set[int],
    wght_range: tuple[float, float] | None,
) -> None:
    src = TTFont(src_path)
    src_cmap = set((src.getBestCmap() or {}).keys())

    for label, f in (("core", core_font), ("ext", ext_font)):
        assert f.flavor == "woff2", f"{spec.key}-{label}: expected woff2 flavor, got {f.flavor}"
        for hint_tbl in ("fpgm", "prep", "cvt "):
            assert hint_tbl not in f, f"{spec.key}-{label}: unexpected hint table {hint_tbl}"
        glyf = f["glyf"]
        tt_progs = sum(
            1
            for g in f.getGlyphOrder()
            if hasattr(glyf[g], "program")
            and glyf[g].program
            and len(glyf[g].program.getBytecode()) > 0
        )
        assert tt_progs == 0, f"{spec.key}-{label}: found {tt_progs} glyphs with TT bytecode"
        assert f["post"].formatType == 3.0, f"{spec.key}-{label}: expected post format 3.0"

        # Verify vertical metrics match source identically
        for tbl, attr in (
            ("head", "unitsPerEm"),
            ("hhea", "ascent"),
            ("hhea", "descent"),
            ("hhea", "lineGap"),
            ("OS/2", "sTypoAscender"),
            ("OS/2", "sTypoDescender"),
            ("OS/2", "sTypoLineGap"),
            ("OS/2", "usWinAscent"),
            ("OS/2", "usWinDescent"),
            ("OS/2", "usWeightClass"),
        ):
            got = getattr(f[tbl], attr)
            exp = getattr(src[tbl], attr)
            assert got == exp, f"{spec.key}-{label}: {tbl}.{attr} mismatch ({got} != {exp})"

        if wght_range is not None:
            assert "fvar" in f, f"{spec.key}-{label}: missing fvar"
            axes = [(a.axisTag, a.minValue, a.defaultValue, a.maxValue) for a in f["fvar"].axes]
            assert axes == [("wght", wght_range[0], wght_range[0], wght_range[1])], (
                f"{spec.key}-{label}: unexpected fvar axes {axes}"
            )
        else:
            assert "fvar" not in f, f"{spec.key}-{label}: static font should not have fvar"

    core_cmap = set((core_font.getBestCmap() or {}).keys())
    ext_cmap = set((ext_font.getBestCmap() or {}).keys())

    # Every codepoint listed in CSS unicode-range MUST exist in the corresponding font's cmap
    assert core_urange_cps <= core_cmap, f"{spec.key}: core unicode-range not subset of core cmap"
    assert ext_urange_cps <= ext_cmap, f"{spec.key}: ext unicode-range not subset of ext cmap"
    # CSS unicode-ranges MUST be strictly disjoint and space must NEVER be in ext unicode-range
    assert not (core_urange_cps & ext_urange_cps), (
        f"{spec.key}: core and ext unicode-ranges overlap!"
    )
    assert 0x0020 not in ext_urange_cps, f"{spec.key}: U+0020 space leaked into ext unicode-range!"

    missing = (expected_union & src_cmap) - (core_urange_cps | ext_urange_cps)
    assert not missing, (
        f"{spec.key}: missing expected codepoints: {sorted(hex(c) for c in missing)}"
    )


def get_feature_tags(font: TTFont, table_tag: str) -> list[str]:
    if table_tag not in font:
        return []
    t = font[table_tag].table
    if not t or not t.FeatureList:
        return []
    return sorted({fr.FeatureTag for fr in t.FeatureList.FeatureRecord})


def build_font_faces_css(entries: list[tuple[FontSpec, str, str, str]]) -> str:
    """Build CSS @font-face rules with extended + core adjacent per face (no gap)."""
    lines = [
        CSS_BEGIN_MARKER,
        "/* Generated by scripts/subset-fonts.py — do not edit unicode-range by hand. */",
    ]
    for spec, filename, urange, _tier in entries:
        lines.extend(
            [
                "@font-face {",
                f"  font-family: '{spec.family}';",
                f"  font-style: {spec.css_style};",
                f"  font-weight: {spec.css_weight};",
                "  font-display: swap;",
                f"  src: url('/fonts/{filename}') format('woff2');",
                f"  unicode-range: {urange};",
                "}",
            ]
        )
    lines.append(CSS_END_MARKER)
    return "\n".join(lines)


def update_app_css(css_path: Path, generated_block: str) -> None:
    text = css_path.read_text(encoding="utf-8")
    pattern = re.compile(
        re.escape(CSS_BEGIN_MARKER) + r".*?" + re.escape(CSS_END_MARKER),
        re.DOTALL,
    )
    if not pattern.search(text):
        raise RuntimeError(
            f"Could not find {CSS_BEGIN_MARKER} ... {CSS_END_MARKER} markers in {css_path}"
        )
    updated = pattern.sub(generated_block, text, count=1)
    css_path.write_text(updated, encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Subset web fonts for PlayerLog.")
    parser.add_argument(
        "--source-dir",
        type=Path,
        default=DEFAULT_CACHE_DIR,
        help="Directory for cached/local upstream TTF files (default: .cache/font-sources)",
    )
    parser.add_argument(
        "--drop-mono-calt",
        action="store_true",
        help="Drop JetBrains Mono `calt` programming ligatures (changes // and code ligature rendering).",
    )
    parser.add_argument(
        "--pin-mono-wght-500",
        action="store_true",
        help="Pin JetBrains Mono `wght` axis to 400..500 instead of 400..800 (rounds wght=500 deltas by <=0.9 FUnits).",
    )
    parser.add_argument(
        "--no-ext-blue-zones",
        action="store_true",
        help="Omit FreeType Latin blue-zone calibration letters from *-ext.woff2 cmap.",
    )
    parser.add_argument(
        "--no-css-update",
        action="store_true",
        help="Do not rewrite the @font-face block in src/App.css.",
    )
    args = parser.parse_args()

    used_cps = scan_used_codepoints(SRC_DIR)
    target_union = CORE_CODEPOINTS | LATIN1_AND_EXT_A | used_cps
    ext_urange_target = target_union - CORE_CODEPOINTS
    ext_cmap_target = (
        ext_urange_target
        if args.no_ext_blue_zones
        else (ext_urange_target | FREETYPE_LATIN_BLUE_ZONE_CPS)
    )

    print(
        f"Scanned src/: {len(used_cps)} unique codepoints "
        f"({len([c for c in used_cps if c > 0x7F])} non-ASCII)."
    )
    print(
        f"Core target: {len(CORE_CODEPOINTS)} CPs | "
        f"Extended unicode-range target: {len(ext_urange_target)} CPs "
        f"(cmap target: {len(ext_cmap_target)} CPs)."
    )

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Remove legacy -latin / -latin-ext WOFF2 files if present
    expected_outputs = {f for s in FONT_SPECS for f in (s.core_filename, s.ext_filename)}
    for stale in sorted(OUT_DIR.glob("*.woff2")):
        if stale.name not in expected_outputs:
            stale.unlink()
            print(f"Removed legacy font file: {stale.relative_to(REPO_ROOT)}")

    css_entries: list[tuple[FontSpec, str, str, str]] = []
    total_core = 0
    total_ext = 0

    print("\nGenerated WOFF2 summary:")
    print(f"{'File':<30} {'Bytes':>8} {'Glyphs':>7} {'Cmap':>5} {'URng':>5}  {'Axes':<13} {'GSUB / GPOS'}")
    print("-" * 96)

    for spec in FONT_SPECS:
        src_path = ensure_source_font(spec, args.source_dir)
        core_feats = () if (args.drop_mono_calt and spec.key == "jetbrains-mono") else spec.core_features
        wght_range = spec.default_wght_range
        if spec.key == "jetbrains-mono" and args.pin_mono_wght_500:
            wght_range = (400.0, 500.0)

        core_bytes, core_font = subset_font(src_path, spec, set(CORE_CODEPOINTS), core_feats, wght_range)
        ext_bytes, ext_font = subset_font(src_path, spec, set(ext_cmap_target), spec.ext_features, wght_range)

        core_urange_cps = set((core_font.getBestCmap() or {}).keys())
        ext_urange_cps = set((ext_font.getBestCmap() or {}).keys()) - CORE_CODEPOINTS

        validate_pair(
            spec,
            src_path,
            core_font,
            ext_font,
            core_urange_cps,
            ext_urange_cps,
            target_union,
            wght_range,
        )

        (OUT_DIR / spec.core_filename).write_bytes(core_bytes)
        (OUT_DIR / spec.ext_filename).write_bytes(ext_bytes)

        total_core += len(core_bytes)
        total_ext += len(ext_bytes)

        # Emit extended then core (adjacent, strictly disjoint unicode-ranges)
        css_entries.append((spec, spec.ext_filename, format_unicode_range(ext_urange_cps), "ext"))
        css_entries.append((spec, spec.core_filename, format_unicode_range(core_urange_cps), "core"))

        for fname, bdata, fobj, ur_cps in (
            (spec.core_filename, core_bytes, core_font, core_urange_cps),
            (spec.ext_filename, ext_bytes, ext_font, ext_urange_cps),
        ):
            axes = (
                ",".join(f"{a.axisTag}:{int(a.minValue)}-{int(a.maxValue)}" for a in fobj["fvar"].axes)
                if "fvar" in fobj
                else "static"
            )
            gsub = ",".join(get_feature_tags(fobj, "GSUB")) or "-"
            gpos = ",".join(get_feature_tags(fobj, "GPOS")) or "-"
            print(
                f"{fname:<30} {len(bdata):>8,} {len(fobj.getGlyphOrder()):>7} "
                f"{len(fobj.getBestCmap() or {}):>5} {len(ur_cps):>5}  {axes:<13} GSUB:[{gsub}] GPOS:[{gpos}]"
            )

    print("-" * 96)
    print(f"Total core (4 preloaded files): {total_core:>8,} bytes")
    print(f"Total ext  (4 on-demand files): {total_ext:>8,} bytes")
    print(f"Total all  (8 files)          : {total_core + total_ext:>8,} bytes")

    if not args.no_css_update:
        block = build_font_faces_css(css_entries)
        update_app_css(CSS_PATH, block)
        print(f"\nUpdated @font-face declarations in {CSS_PATH.relative_to(REPO_ROOT)}.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
