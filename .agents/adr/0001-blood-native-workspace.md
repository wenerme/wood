# ADR 0001 — Blood-native workspace

Status: accepted, 2027-01-01.

Context: Wood is the long-lived Blood counterpart to Wode, but the language has its own workspace, package resolver, typechecker, tests and builds.

Decision: scaffold with blood new --workspace. Pin official compiler 0.0.30 in workspace.blood; use package.blood per member, package.lock and frozen native commands. Bootstrap only verified release archives; Just is optional. Start with apps/wood, pkg/wood_core and examples/wasm, no placeholder packages.

Consequences: no Node/pnpm/TypeScript/Turbo build requirement; new packages use Blood-native dependency names and manifest boundaries. Compiler upgrades and external dependencies are explicit, reviewable changes. The released toolchain and linker prerequisites are documented, separately verified from hosted CI.

Update: the initial apps/wood developer CLI is renamed apps/woody under ADR 0013; historical scaffold naming above describes the initial commit.
