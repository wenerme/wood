#!/usr/bin/env python3
"""Offline inventory + reviewed coverage ledger for pinned official Python SDKs.

No SDK execution or install: inspect source AST. SDK declarations are evidence
of the SDK surface, not proof of full wire specification or Wood behavior.
"""
import argparse
import ast
from collections import Counter
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / "fixtures/schema-inventory"
VERSION = 1
DIMENSIONS = ("typed_construct", "typed_read", "decode", "encode", "validation",
              "unknown_preservation", "fixtures", "streaming", "operations", "clients")
STATES = ("unassessed", "missing", "partial", "implemented", "not_applicable")
PROFILES = {
    "openai-chat": ("https://github.com/openai/openai-python", "src/openai/types",
                    ["chat/**/*.py"]),
    "openai-responses": ("https://github.com/openai/openai-python", "src/openai/types",
                         ["responses/**/*.py"]),
    "anthropic-messages": ("https://github.com/anthropics/anthropic-sdk-python",
                           "src/anthropic/types",
                           ["message_create_params.py", "message.py",
                            "message_count_tokens_params.py", "message_tokens_count.py",
                            "raw_message_stream_event.py", "shared/error_response.py"]),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args])


def name(node):
    return ast.unparse(node) if node is not None else ""


def tail(node):
    return name(node).split(".")[-1]


def keyword(node, key):
    if isinstance(node, ast.Call):
        for kw in node.keywords:
            if kw.arg == key:
                return kw.value
    return None


def subargs(node, typ):
    if isinstance(node, ast.Subscript) and tail(node.value) == typ:
        return list(node.slice.elts) if isinstance(node.slice, ast.Tuple) else [node.slice]
    return []


def annotation_details(node):
    """Declared literal alternatives only; referenced aliases remain references."""
    literals = []
    for elem in ast.walk(node):
        for arg in subargs(elem, "Literal"):
            try:
                literals.append(ast.literal_eval(arg))
            except (ValueError, TypeError):
                pass
    return literals


def union_members(node):
    """Direct union branches (including aliases); no transitive flattening."""
    annotated = subargs(node, "Annotated")
    if annotated:
        return union_members(annotated[0])
    union = subargs(node, "Union")
    if union:
        return [name(x) for x in union]
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.BitOr):
        return (union_members(node.left) or [name(node.left)]) + (union_members(node.right) or [name(node.right)])
    return []


def variants(node):
    return ["union:" + value for value in union_members(node)] + [
        "literal:" + json.dumps(value, sort_keys=True, ensure_ascii=False)
        for value in annotation_details(node)]


def field(node, typed_dict, total):
    ann = node.annotation
    required = (total if typed_dict else node.value is None)
    if subargs(ann, "Required"):
        required = True
    if subargs(ann, "NotRequired"):
        required = False
    alias_node = keyword(node.value, "alias")
    if isinstance(node.value, ast.Call) and tail(node.value.func) in {"Field", "FieldInfo"}:
        required = not bool(node.value.args or keyword(node.value, "default") is not None
                            or keyword(node.value, "default_factory") is not None)
    for nested in ast.walk(ann):
        if isinstance(nested, ast.Call) and tail(nested.func) == "PropertyInfo":
            alias_node = keyword(nested, "alias") or alias_node
    wire_name = node.target.id
    if isinstance(alias_node, ast.Constant) and isinstance(alias_node.value, str):
        wire_name = alias_node.value
    return {"name": node.target.id, "wire_name": wire_name,
            "annotation": name(ann), "required": required,
            "variants": variants(ann)}


def declarations(tree, path):
    result = []
    for node in tree.body:
        if isinstance(node, ast.ClassDef) and not node.name.startswith("_"):
            fields = []
            typed_dict = any(tail(base) == "TypedDict" for base in node.bases)
            # Generated TypedDict subtypes are often derived from another
            # TypedDict with total=False. Class-provided total is recorded;
            # inherited fields are not flattened or counted again.
            total = next((kw.value.value for kw in node.keywords
                          if kw.arg == "total" and isinstance(kw.value, ast.Constant)), None)
            typed_dict = typed_dict or total is not None
            total = True if total is None else total
            for item in node.body:
                if isinstance(item, ast.AnnAssign) and isinstance(item.target, ast.Name):
                    fields.append(field(item, typed_dict, total))
            result.append({"id": f"{path}#{node.name}", "kind": "class",
                           "bases": [name(base) for base in node.bases],
                           "fields": fields})
        elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name) \
                and not node.target.id.startswith("_") and tail(node.annotation) == "TypeAlias":
            result.append({"id": f"{path}#{node.target.id}", "kind": "alias",
                           "annotation": name(node.value),
                           "variants": variants(node.value)})
        elif hasattr(ast, "TypeAlias") and isinstance(node, ast.TypeAlias):
            result.append({"id": f"{path}#{node.name.id}", "kind": "alias",
                           "annotation": name(node.value),
                           "variants": variants(node.value)})
    return result


def import_paths(tree, path, prefix, files):
    parent = PurePosixPath(path).parent.parts
    for node in ast.walk(tree):
        if not isinstance(node, ast.ImportFrom) or not node.level:
            continue
        parts = parent[: len(parent) - node.level + 1]
        if node.module:
            parts += tuple(node.module.split("."))
        base = "/".join(parts)
        candidates = [base + ".py"]
        candidates.extend(base + "/" + alias.name + ".py" for alias in node.names)
        for candidate in candidates:
            if candidate.startswith(prefix + "/") and candidate in files:
                yield candidate


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n"


def inventory(repo, profile, revision):
    repository, prefix, seeds = PROFILES[profile]
    require(re.fullmatch("[0-9a-f]{40}", revision), "revision must be immutable full git SHA")
    require(git(repo, "rev-parse", revision).decode().strip() == revision,
            "revision does not resolve to exact SHA")
    files = set(git(repo, "ls-tree", "-r", "--name-only", revision, "--", prefix)
                .decode().splitlines())
    selected = set()
    for pattern in seeds:
        # pathlib glob matching '**/' also includes direct children.
        pattern = prefix + "/" + pattern
        matches = {p for p in files if (PurePosixPath(p).match(pattern) or
                   PurePosixPath(p).match(pattern.replace("**/", ""))) and not p.endswith("/__init__.py")}
        require(matches, f"seed has no files: {pattern}")
        selected.update(matches)
    modules = {}
    types = []
    while selected:
        path = min(selected)
        selected.remove(path)
        if path in modules:
            continue
        data = git(repo, "show", f"{revision}:{path}")
        tree = ast.parse(data, filename=path)
        modules[path] = hashlib.sha256(data).hexdigest()
        types.extend(declarations(tree, path))
        selected.update(p for p in import_paths(tree, path, prefix, files) if p not in modules)
    return {"schema_version": VERSION, "family": profile,
            "source": {"repository": repository, "revision": revision,
                       "scope": seeds, "type_root": prefix,
                       "license": {"path": "LICENSE", "spdx": "Apache-2.0",
                                   "sha256": hashlib.sha256(git(repo, "show", revision + ":LICENSE")).hexdigest()}},
            "modules": modules, "types": sorted(types, key=lambda t: t["id"])}


def read(path):
    def unique(pairs):
        value = {}
        for key, child in pairs:
            require(key not in value, f"duplicate JSON key {key} in {path}")
            value[key] = child
        return value
    return json.loads(path.read_text(), object_pairs_hook=unique)


def sha(data):
    return hashlib.sha256(data.encode()).hexdigest()


def inventory_files(data):
    """Bounded deterministic shards; each declaration stays whole."""
    manifest = {k: v for k, v in data.items() if k != "types"}
    shards = {}
    rows = []
    size = 3
    def flush():
        if not rows:
            return
        path = data["family"] + ".types-" + f"{len(shards) + 1:03d}.json"
        shards[path] = "[\n" + ",\n".join(rows) + "\n]\n"
    for typ in data["types"]:
        line = "  " + json.dumps(typ, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        n = len(line.encode()) + 2
        require(n < 90000, "single declaration exceeds shard budget")
        if size + n > 90000:
            flush()
            rows, size = [], 3
        rows.append(line)
        size += n
    flush()
    manifest["shards"] = {path: sha(content) for path, content in shards.items()}
    return {data["family"] + ".json": dump(manifest), **shards}


def read_inventory(directory, family):
    manifest = read(directory / (family + ".json"))
    shards = manifest.pop("shards")
    require(bool(shards), f"{family}: empty shard list")
    types = []
    for path, digest in sorted(shards.items()):
        require(re.fullmatch(re.escape(family) + r"\.types-[0-9]{3}\.json", path),
                f"{family}: invalid shard name {path}")
        file = directory / path
        require(sha(file.read_text()) == digest, f"{family}: shard hash mismatch {path}")
        rows = read(file)
        require(isinstance(rows, list) and rows, f"{family}: invalid shard {path}")
        types.extend(rows)
    manifest["types"] = types
    return manifest


def target_ids(data, profile):
    require(data["schema_version"] == VERSION and data["family"] == profile,
            f"{profile}: invalid format/family")
    repo, prefix, seeds = PROFILES[profile]
    source = data["source"]
    require(source["repository"] == repo and source["type_root"] == prefix
            and source["scope"] == seeds, f"{profile}: unexpected provenance")
    require(re.fullmatch("[0-9a-f]{40}", source["revision"]), f"{profile}: mutable revision")
    require(source["license"]["path"] == "LICENSE" and source["license"]["spdx"] == "Apache-2.0"
            and re.fullmatch("[0-9a-f]{64}", source["license"]["sha256"]),
            f"{profile}: invalid license evidence")
    ids = set()
    require(bool(data["modules"]) and bool(data["types"]), f"{profile}: empty inventory")
    for path, digest in data["modules"].items():
        require(path.startswith(prefix + "/") and path.endswith(".py") and
                ".." not in PurePosixPath(path).parts and re.fullmatch("[0-9a-f]{64}", digest),
                f"{profile}: invalid source module {path}")
    for typ in data["types"]:
        ident = typ["id"]
        require(ident.rsplit("#", 1)[0] in data["modules"] and ident not in ids,
                f"{profile}: invalid or duplicate declaration {ident}")
        ids.add(ident)
        require(typ["kind"] in ("alias", "class"), f"{ident}: invalid kind")
        for variant in set(typ.get("variants", [])):
            ids.add(ident + "@" + variant)
        seen = set()
        for f in typ.get("fields", []):
            key = f["wire_name"]
            require(key not in seen and "." not in key and isinstance(f["required"], bool),
                    f"{ident}: invalid or duplicate wire field {key}")
            seen.add(key)
            ids.add(ident + "." + key)
            for variant in set(f.get("variants", [])):
                ids.add(ident + "." + key + "@" + variant)
    return ids


def declaration_sites(data, profile):
    """Stable site identity and syntax facts, not resolved wire semantics."""
    target_ids(data, profile)
    sites = {}
    for typ in data["types"]:
        ident = typ["id"]
        sites[ident] = {k: v for k, v in typ.items() if k not in ("fields", "variants")}
        for variant in set(typ.get("variants", [])):
            sites[ident + "@" + variant] = {"variant": variant}
        for member in typ.get("fields", []):
            field_id = ident + "." + member["wire_name"]
            sites[field_id] = {k: v for k, v in member.items() if k != "variants"}
            for variant in set(member.get("variants", [])):
                sites[field_id + "@" + variant] = {"variant": variant}
    return sites


def compare_inventories(before, after, profile, ledger=None):
    """Report syntactic changes; never migrate old coverage automatically."""
    old = declaration_sites(before, profile)
    new = declaration_sites(after, profile)
    added = sorted(new.keys() - old.keys())
    removed = sorted(old.keys() - new.keys())
    changed = [{"id": ident, "before": old[ident], "after": new[ident]}
               for ident in sorted(old.keys() & new.keys()) if old[ident] != new[ident]]
    changed_ids = {row["id"] for row in changed}
    impacted = set(added) | set(removed) | changed_ids
    # An added/removed child can change the meaning of a still-present parent.
    for ident in list(impacted):
        path, member = ident.split("#", 1)
        field = member.split("@", 1)[0]
        impacted.add(path + "#" + field)
        impacted.add(path + "#" + field.split(".", 1)[0])
    old_modules = before["modules"]
    new_modules = after["modules"]
    modules = sorted(p for p in old_modules.keys() | new_modules.keys()
                     if old_modules.get(p) != new_modules.get(p))
    reviewed = []
    if ledger is not None:
        require(ledger["family"] == profile and
                ledger["revision"] == before["source"]["revision"] and
                ledger["inventory_sha256"] == sha(dump(before)), "stale baseline ledger")
        # Conservatively include every reviewed site in a changed module;
        # annotations can depend on other declarations without changing text.
        reviewed = sorted(ident for ident in ledger["entries"]
                          if ident in impacted or ident.split("#", 1)[0] in modules)
    return {"family": profile, "before_revision": before["source"]["revision"],
            "after_revision": after["source"]["revision"],
            "counts": {"added": len(added), "removed": len(removed), "changed": len(changed)},
            "added": added, "removed": removed, "changed": changed,
            "changed_modules": modules, "reviewed_sites_requiring_attention": reviewed,
            "coverage_migration": "manual review required; unchanged syntax does not prove unchanged wire semantics"}


def evidence_exists(root, ref):
    path, sep, marker = ref.partition("#")
    require(sep and path and marker, f"evidence must be path#literal: {ref}")
    candidate = (root / path).resolve()
    require(candidate.is_relative_to(root.resolve()) and candidate.is_file(), f"missing evidence: {ref}")
    require(marker in candidate.read_text(), f"missing evidence marker: {ref}")


def check_coverage(data, profile, ledger, root):
    ids = target_ids(data, profile)
    require(ledger["schema_version"] == VERSION and ledger["family"] == profile
            and ledger["revision"] == data["source"]["revision"]
            and ledger["inventory_sha256"] == sha(dump(data)),
            f"{profile}: stale or invalid coverage ledger")
    require(re.fullmatch("[0-9a-f]{40}", ledger["reviewed_wood_revision"]),
            f"{profile}: invalid reviewed Wood revision")
    per_kind = {"declarations": {d: Counter() for d in DIMENSIONS},
                "fields": {d: Counter() for d in DIMENSIONS},
                "variants": {d: Counter() for d in DIMENSIONS}}
    entries = ledger["entries"]
    for ident, dimensions in entries.items():
        require(ident in ids, f"unknown or stale target {ident}")
        require(isinstance(dimensions, dict) and dimensions, f"{ident}: invalid coverage entry")
        for dim, claim in dimensions.items():
            require(dim in DIMENSIONS, f"{ident}: unknown dimension {dim}")
            state = claim["status"]
            require(state in STATES and state != "unassessed", f"{ident}: invalid explicit status {state}")
            require(bool(claim.get("reason", "").strip()), f"{ident}/{dim}: missing reason")
            evidence = claim.get("evidence", [])
            require(state not in ("implemented", "partial") or evidence,
                    f"{ident}/{dim}: positive claim needs evidence")
            require(isinstance(evidence, list) and all(isinstance(x, str) for x in evidence),
                    f"{ident}/{dim}: invalid evidence")
            for ref in evidence:
                evidence_exists(root, ref)
    decl_ids = {x["id"] for x in data["types"]}
    for ident in ids:
        group = per_kind["declarations" if ident in decl_ids else "variants" if "@" in ident else "fields"]
        for dim in DIMENSIONS:
            group[dim][entries.get(ident, {}).get(dim, {}).get("status", "unassessed")] += 1
    return {kind: {dim: {s: counts[s] for s in STATES}
                  for dim, counts in dimensions.items()} for kind, dimensions in per_kind.items()}


def check_endpoints(directory):
    inventory = read(directory / "endpoints.json")
    require(inventory["schema_version"] == VERSION, "invalid endpoint inventory version")
    require(re.fullmatch(r"\d{4}-\d{2}-\d{2}", inventory["verified_date"]), "missing endpoint verification date")
    require(set(inventory["families"]) == set(PROFILES), "endpoint inventory families differ")
    for family, data in inventory["families"].items():
        manifest = read(directory / (family + ".json"))
        require(data["repository"] == PROFILES[family][0] and data["revision"] == manifest["source"]["revision"], f"{family}: endpoint provenance differs")
        seen = set()
        for path, digest in data["source_sha256"].items():
            require(path.startswith("src/") and "/resources/" in path and path.endswith(".py") and ".." not in PurePosixPath(path).parts and re.fullmatch("[0-9a-f]{64}", digest), f"{family}: invalid endpoint source")
        for endpoint in data["endpoints"]:
            key = (endpoint["method"], endpoint["path"])
            require(key not in seen and key[0] in ("GET", "POST", "DELETE", "PUT", "PATCH") and key[1].startswith("/") and "://" not in key[1], f"{family}: duplicate/invalid endpoint {key}")
            seen.add(key)
            require(endpoint["source"] in data["source_sha256"] and endpoint["stability"] == "stable_sdk_namespace" and all(endpoint[k] for k in ("sdk_operation", "request", "response", "scope")), f"{family}: incomplete endpoint evidence")
    return {family: len(data["endpoints"]) for family, data in inventory["families"].items()}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, default=DIRECTORY)
    commands = parser.add_subparsers(dest="command", required=True)
    generate = commands.add_parser("generate", help="generate or verify from a local SDK Git clone")
    generate.add_argument("family", choices=PROFILES)
    generate.add_argument("sdk", type=Path)
    generate.add_argument("revision")
    generate.add_argument("--verify", action="store_true")
    check = commands.add_parser("check", help="validate checked-in inventory and coverage evidence offline")
    check.add_argument("--json", action="store_true")
    diff = commands.add_parser("diff", help="compare pinned inventory to another immutable SDK revision without writing files")
    diff.add_argument("family", choices=PROFILES)
    diff.add_argument("sdk", type=Path)
    diff.add_argument("revision")
    args = parser.parse_args(argv)
    if args.command == "generate":
        data = inventory(args.sdk, args.family, args.revision)
        outputs = inventory_files(data)
        if args.verify:
            for path, content in outputs.items():
                require((args.directory / path).read_text() == content, f"inventory differs: {path}")
            require(set(p.name for p in args.directory.glob(args.family + ".types-*.json"))
                    == set(outputs) - {args.family + ".json"}, "unexpected stale shards")
        else:
            args.directory.mkdir(parents=True, exist_ok=True)
            for path in args.directory.glob(args.family + ".types-*.json"):
                if path.name not in outputs:
                    path.unlink()
            for path, content in outputs.items():
                (args.directory / path).write_text(content)
        print(f"{args.family}: {len(data['modules'])} modules, {len(data['types'])} declarations")
    elif args.command == "diff":
        before = read_inventory(args.directory, args.family)
        ledger = read(args.directory / (args.family + ".coverage.json"))
        check_coverage(before, args.family, ledger, ROOT)
        after = inventory(args.sdk, args.family, args.revision)
        print(dump(compare_inventories(before, after, args.family, ledger)), end="")
    else:
        endpoints = check_endpoints(args.directory)
        reports = {}
        for family in PROFILES:
            data = read_inventory(args.directory, family)
            ledger = read(args.directory / (family + ".coverage.json"))
            reports[family] = check_coverage(data, family, ledger, ROOT)
        if args.json:
            print(dump({"endpoints":endpoints,"coverage":reports}), end="")
        else:
            for family, groups in reports.items():
                print(f"{family} ({endpoints[family]} endpoint records; reviewed claims; unassessed is not implemented):")
                for kind, dims in groups.items():
                    print(f"  {kind}:")
                    for dim, counts in dims.items():
                        print("    " + dim + ": " + ", ".join(f"{k}={v}" for k, v in counts.items()))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, KeyError, TypeError, OSError, subprocess.CalledProcessError) as exc:
        sys.exit(f"schema inventory: {exc}")
