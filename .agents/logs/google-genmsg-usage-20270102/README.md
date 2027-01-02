# Conservative normalized Google usage

Base main9670c86, pinned Vercel/official Google SDK fixture. Actual scope
Native8/8, check/lint0, exact lock unchanged, Node26 and Bun1.5 5/5 each,
strict TS check. In addition to two original fixture cases, actual SDK
usage observation includes prompt10, cache subset5 (not double counted),
tool prompt2, candidate3, thought4, output usage7, input12, total19.
Native projection sets aggregate fields only when exact total corroborates;
missing/null/inconsistent/overflow remain unknown. Raw provider data and
STOP labels retained; absent native tool ID has explicit indexed part-path
diagnostic, not a synthetic identity, inference or cross-provider replay.
Generator and Blood fixture synchronized. No production transport or
credential change.
