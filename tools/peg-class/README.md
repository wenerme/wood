# Native class recognition and capture (independent Peggy oracle)

`wood.peg.generate_parser(grammar,namespace_name)` and
`generate_parser_with(grammar,namespace_name,allowed_start_rules)` emit a
standalone Blood module with both the existing recognition API and native
value capture. The parser source begins with byte-identical bounded
recognizer output; callers that need only recognition may continue emitting
the smaller recognizer. No PEG runtime, JS/Python runtime, host code, IO
capability, or provider package is needed to consume the result.

The generated API:

```text
pub enum Capture {
    Text { units: Vec<u16> }
    List { items: Vec<Capture> }
    Null
    Undefined
}
parse_capture(input:Vec<u16>) -> Option<Capture> fails {RecognitionError}
parse_capture_with(input:Vec<u16>, start:Option<Vec<u16>>, limits:RecognitionLimits)
    -> Option<Capture> fails {RecognitionError}
```

Ordinary parse rejection is None. Successful lookahead may return
Some(Undefined), and an absent optional may return Some(Null); these are
not rejection and are not interchangeable. Text is UTF-16 code units
rather than a UTF-8 string to preserve Peggy's JS string semantics,
including unpaired surrogates. Conversion or JSON serialization is left
to consumers; neither is claimed as lossless for all host representations.

## Implemented value behavior

- Literals, character classes and any single code unit return the
  matched Text; a Unicode class consumes one code point (one or two
  UTF-16 units), and preserves lone surrogates when the class admits them.
- Normal sequences produce ordered Lists; ordered choice returns the
  first succeeding alternative's value. Local rule references, group
  and display-name wrappers preserve the child value.
- `$` text captures the consumed span, rather than an array of the child
  values; predicates return Undefined without consuming.
- Optional failure returns Null. Star, plus and static nondelimited
  repetition return Lists, including empty lists and permitted finite
  nullable repetition. Greediness and rollback are inherited from the
  recognizer.
- Ordinary labels are transparent in action-free results. Anonymous and
  named pluck select only the immediate sequence's marked values: one pick
  is returned directly; multiple picks form a List in source order. Other
  sequence children still must recognize. Nested scopes are respected.
- For named labels, parser generation checks scoped duplicate labels and
  the pinned Peggy 5.1.1 reserved label names. Label analysis is bounded:
  8,192 visits, depth 256, at most 128 names per scope and 256 UTF-16 units
  per label. These are conservative prototype limits, not Peggy's limits.

The underlying generator currently rejects host initializers/actions,
semantic predicates, imports, library rules, dynamic/delimited bounds,
case-insensitive literals, Unicode property classes, and non-ASCII
case-insensitive class endpoints. The class subset supports literal
atoms/ranges, inversion, non-u UTF-16 semantics and u code-point
semantics (including implicit u for astral atoms), plus exact ASCII
i/iu equivalence; iu includes Kelvin sign and long s. It follows Peggy
5.1.1's surrogate exclusion when a u-range crosses the entire surrogate
range. Empty classes never consume; [^] accepts one code unit; [^]u
does not accept lone surrogates, as in Peggy 5.1.1.
Separate escaped high and low surrogate atoms adjacent in u classes are
rejected, because JS regex tokenization may combine them or alter a
range. Direct potentially merged Unicode class choices are rejected:
Peggy's optimizer can broaden e.g. [😀] / [😇] using leading UTF-16
unit instead of full code point. The generator does not implement
Peggy's optimizer; nested/aliased choice interactions remain outside
the exact parity claim. Full Unicode simple case folding and property
matching await a pinned Unicode table or equivalent verified support.
This is not full Peggy semantic or error-diagnostic parity. The capture generator will also
independently refuse delimited repetitions if recognition grows to
support them before value support is implemented.

## Resource ownership and limits

Every capture expression/rule charges the same shared step/depth budget;
literal/class/any/text captures call the recognition expression and charge the
copied UTF-16 units. Captured children are transferred by move into owning
arrays; unselected pluck children and lookahead/text subtrees can use the
no-value recognition path. Resource/input/start errors propagate through
choice, optional and lookahead rather than becoming ordinary None or Null.
Class generation admits at most 4096 total class parts and charges the
shared recognition budget per part when scanning; no runtime regex engine.
The same hard limits as the recognizer apply; capture overhead means a
value parse can exhaust a small budget even when recognition succeeds.
This is an explicit operation budget, not a sandbox, wall-clock timeout or
host memory quota. No packrat memoization or host-code evaluation.

## Reference-driven verification

The independent oracle runs only the tracked `capture.peggy` fixture
with Peggy 5.1.1 after checking an explicit action-free AST allowlist.
Expected captures are generated into Blood as tagged Text/List/Null/
Undefined, and the runtime tests compare recursive value trees as well
as recognition outcomes. The oracle does not use JSON.stringify as
a result equality test, which would lose Undefined and UTF-16 detail.

With the pinned native Blood toolchain and Wasmtime:

```sh
tools/peg-class/verify.sh /path/to/scratch
```

Optional oracle refresh (development only):

```sh
npm install --prefix /path/to/scratch/oracle --ignore-scripts --save-exact peggy@5.1.1
PEGGY_MODULE=/path/to/scratch/oracle/node_modules/peggy node tools/peg-class/oracle.cjs
# intentful review update only:
PEGGY_MODULE=/path/to/scratch/oracle/node_modules/peggy node tools/peg-class/oracle.cjs --write
```

This separate fixture reproduces the original 132 input/start pairs and adds 544
class-focused pairs; 676 total (198 accepted, 478 rejected) plus independent typed error checks. It covers literal/sequence
nesting, ordered choice rollback, text capture, pluck, label scope,
optionals/repetitions, Undefined vs Null vs rejection, recursive groups
and UTF-16 surrogate behavior; class coverage includes positive and
negative ranges, ASCII case folding, Unicode special equivalents,
BMP/non-BMP, lone surrogates, empty/negated classes, escapes, and
exact captured UTF-16 units. Full Peggy/Wode grammar compatibility
and same-feature result-construction benchmarks remain separate future
acceptance milestones.
