# Unicode 17.0.0 General Category data

This is the unchanged Unicode Character Database DerivedGeneralCategory
file used by the bounded pattern recognizer's General_Category Letter
and Decimal_Number predicates. Its copyright and terms notice are present in the source;
the Unicode License V3 is included in this directory.

- Canonical UCD source: https://www.unicode.org/Public/17.0.0/ucd/extracted/DerivedGeneralCategory.txt
- Versioned Unicode organization's GitHub mirror:
  https://github.com/unicode-org/unicodetools/blob/main/unicodetools/data/ucd/17.0.0/extracted/DerivedGeneralCategory.txt
- Exact source Git blob: 41996d6348fdcd7f1a88127766b7e6b21b6159e3
- SHA256: d62e5bab70ca74f099343f71224fa051cb1fdd61a1ab45c0488c44cfc0b6102e
- License Git blob (unicode-org/unicodetools LICENSE): d7e7973c2fd6f2586a8999a69dc21e39af26be0f
- License SHA256: fe5c62b543e287981db198f2acfa0ca732d12591a1024536dc8fd85dacd77104
- Data date in file: 2025-07-24

Run `python3 scripts/generate-jsonschema-unicode-letter.py --check`
from the repository root to verify the offline deterministic generation.
The generated Letter table has 684 merged intervals representing
Lu/Ll/Lt/Lm/Lo (145,672 scalars); Decimal_Number (Nd) has 72
merged intervals (770 scalars). Node 24.24.0's Unicode17 RegExp /u
independently verifies both immutable tables exhaustively.

The runtime uses only the generated immutable Blood constant. It does
not load this file, require Python/Node or contact Unicode services.
