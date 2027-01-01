#!/usr/bin/env python3
"""Generate/verify a bounded Gemini GenerateContent SDK conversion inventory.

Static Python AST and immutable Git blobs only; no SDK import, credentials,
network, API requests, or inference. This is source mapping evidence, not
a complete wire spec or a Wood implementation-coverage ledger.
"""
import argparse
import ast
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "fixtures/google-schema-inventory/generate-content.json"
REPOSITORY = "https://github.com/googleapis/python-genai"
REVISION = "bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e"
FILES = ("google/genai/types.py", "google/genai/models.py", "google/genai/_common.py",
         "google/genai/_extra_utils.py", "google/genai/version.py", "LICENSE")
# A converter absent from this list is not recursively inferred. Vertex
# candidates are passed through rather than individually renamed.
SCOPES = {
    "_GenerateContentParameters_to_mldev": ("_GenerateContentParameters", "request"),
    "_GenerateContentParameters_to_vertex": ("_GenerateContentParameters", "request"),
    "_GenerateContentConfig_to_mldev": ("GenerateContentConfig", "config"),
    "_GenerateContentConfig_to_vertex": ("GenerateContentConfig", "config"),
    "_Content_to_mldev": ("Content", "content"),
    "_Content_to_vertex": ("Content", "content"),
    "_Part_to_mldev": ("Part", "part"),
    "_Part_to_vertex": ("Part", "part"),
    "_FunctionCall_to_mldev": ("FunctionCall", "functionCall"),
    "_ToolCall_to_vertex": ("ToolCall", "toolCall"),
    "_ToolResponse_to_vertex": ("ToolResponse", "toolResponse"),
    "_GenerateContentResponse_from_mldev": ("GenerateContentResponse", "response"),
    "_GenerateContentResponse_from_vertex": ("GenerateContentResponse", "response"),
    "_Candidate_from_mldev": ("Candidate", "candidate"),
    "_Tool_to_mldev": ("Tool", "tool"),
    "_Tool_to_vertex": ("Tool", "tool"),
    "_ToolConfig_to_mldev": ("ToolConfig", "toolConfig"),
    "_ToolConfig_to_vertex": ("ToolConfig", "toolConfig"),
    "_FunctionCallingConfig_to_mldev": ("FunctionCallingConfig", "functionCallingConfig"),
}
# Explicitly selected declarations passed through in both native tool
# converters. Their own members are not converter-mapped by inference.
PASSTHROUGH_MODELS = {"FunctionDeclaration"}

# Explicitly reviewed SDK-only fields. Don't silently classify newly observed
# unconverted fields as SDK-only; classify non-matches as unassessed.
SDK_ONLY = {
    "GenerateContentConfig": {
        "http_options": "transport configuration consumed by Models._generate_content and _generate_content_stream",
        "should_return_http_response": "raw HTTP response option used by Models._generate_content; forbidden for streaming",
        "automatic_function_calling": "client automatic tool orchestration; not a converter branch",
        "automatic_continuation": "client continuation orchestration; not a converter branch",
    },
    "GenerateContentResponse": {
        "sdk_http_response": "SDK transport metadata overwritten with HttpResponse(headers=...) in both operations",
        "automatic_function_calling_history": "SDK-populated tool history",
        "parsed": "SDK-derived response_schema projection",
    },
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def git_blob(repo, revision, filename):
    return subprocess.check_output(["git", "-C", str(repo), "show", f"{revision}:{filename}"])


def callable_name(node):
    return ast.unparse(node.func) if isinstance(node, ast.Call) else None


def path_literal(node):
    require(isinstance(node, ast.List), "converter path is not a literal list")
    path = [ast.literal_eval(x) for x in node.elts]
    require(bool(path) and all(isinstance(x, str) and x for x in path), "non-string converter path")
    return path


def get_path(node):
    require(callable_name(node) == "getv" and len(node.args) == 2
            and isinstance(node.args[0], ast.Name) and node.args[0].id == "from_object"
            and not node.keywords, "unsupported converter read")
    return path_literal(node.args[1])


def branch_path(test):
    require(isinstance(test, ast.Compare) and len(test.ops) == 1 and isinstance(test.ops[0], ast.IsNot)
            and len(test.comparators) == 1 and isinstance(test.comparators[0], ast.Constant)
            and test.comparators[0].value is None, "unsupported converter branch")
    return get_path(test.left)


def declarations(tree):
    models = {}
    wanted = {model for model, _ in SCOPES.values()} | PASSTHROUGH_MODELS
    for node in tree.body:
        if isinstance(node, ast.ClassDef) and node.name in wanted:
            fields = {}
            for field in node.body:
                if isinstance(field, ast.AnnAssign) and isinstance(field.target, ast.Name):
                    key = field.target.id
                    require(key not in fields, f"duplicate declaration {node.name}.{key}")
                    fields[key] = {"annotation": ast.unparse(field.annotation), "line": field.lineno}
            models[node.name] = {"line": node.lineno, "fields": fields}
    require(set(models) == wanted, "missing selected SDK class")
    return models


def converters(tree):
    result = {}
    for fn in tree.body:
        if not isinstance(fn, ast.FunctionDef) or fn.name not in SCOPES:
            continue
        model, scope = SCOPES[fn.name]
        incoming = "_from_" in fn.name
        rows = {}
        for stmt in fn.body:
            # The only selected top-level statements other than conditional
            # mappings are empty local dictionary initialization and return.
            if isinstance(stmt, ast.AnnAssign):
                require(isinstance(stmt.target, ast.Name) and stmt.target.id == "to_object"
                        and isinstance(stmt.value, ast.Dict) and not stmt.value.keys,
                        f"{fn.name}: unexpected converter initializer")
                continue
            if isinstance(stmt, ast.Return):
                require(isinstance(stmt.value, ast.Name) and stmt.value.id == "to_object",
                        f"{fn.name}: unexpected return")
                continue
            require(isinstance(stmt, ast.If) and not stmt.orelse, f"{fn.name}: unhandled statement")
            read_path = branch_path(stmt.test)
            writes = [s.value for s in stmt.body if isinstance(s, ast.Expr) and callable_name(s.value) == "setv"]
            raises = [s for s in stmt.body if isinstance(s, ast.Raise)]
            require(len(writes) + len(raises) == 1, f"{fn.name}: expected one write or explicit rejection")
            guards = [callable_name(s.value) for s in stmt.body if isinstance(s, ast.Expr) and callable_name(s.value) != "setv"]
            require(len(stmt.body) == 1 + len(guards) and all(g and g.endswith("_enum_validate") for g in guards),
                    f"{fn.name}: unhandled branch statement")
            row = {"line": stmt.lineno}
            if raises:
                require(not incoming and len(read_path) == 1 and callable_name(raises[0].exc) == "ValueError"
                        and not guards, f"{fn.name}: unsupported rejection")
                sdk = read_path[0]
                row["status"] = "rejected_in_sdk_mode"
            else:
                write = writes[0]
                require(len(write.args) == 3 and not write.keywords and isinstance(write.args[0], ast.Name),
                        f"{fn.name}: unsupported converter write")
                destination = write.args[0].id
                require(destination in {"to_object", "parent_object"}, f"{fn.name}: unknown write target")
                write_path = path_literal(write.args[1])
                value = write.args[2]
                reads = [get_path(n) for n in ast.walk(value) if callable_name(n) == "getv"]
                require(reads and all(p == read_path for p in reads), f"{fn.name}: mismatched converter read")
                source, wire = (write_path, read_path) if incoming else (read_path, write_path)
                require(len(source) == 1, f"{fn.name}: nested SDK path")
                sdk = source[0]
                if incoming:
                    require(destination == "to_object", f"{fn.name}: incoming parent write")
                    placement = "response"
                elif scope == "request" and wire[0] == "_url":
                    require(len(wire) == 2, f"{fn.name}: unsupported URL path")
                    wire = wire[1:]
                    placement = "path_parameter"
                elif scope == "config":
                    placement = "request_body" if destination == "parent_object" else "generation_config"
                    if placement == "generation_config":
                        wire = ["generationConfig", *wire]
                else:
                    require(destination == "to_object", f"{fn.name}: unexpected parent write")
                    placement = "request_body" if scope == "request" else "nested_request"
                row.update(status="mapped", placement=placement, wire_path=wire,
                           delegates=sorted({callable_name(n) for n in ast.walk(value)
                                             if isinstance(n, ast.Call) and callable_name(n) != "getv"}),
                           guards=guards)
                # SDK HTTP envelope is read by the converter but overwritten by
                # the operation itself; do not count sdkHttpResponse as body.
                if sdk in SDK_ONLY.get(model, {}):
                    require(model == "GenerateContentResponse" and sdk == "sdk_http_response",
                            f"{fn.name}: previously SDK-only field now converted; review classification")
                    row["status"] = "sdk_only"
                    row["placement"] = "sdk_transport_metadata"
                    row["reason"] = SDK_ONLY[model][sdk]
            require(sdk not in rows, f"{fn.name}: duplicate mapping {sdk}")
            rows[sdk] = row
        result[fn.name] = {"model": model, "scope": scope, "line": fn.lineno, "fields": rows}
    require(set(result) == set(SCOPES), "missing selected converter")
    return result


def operations(tree):
    result = []
    for cls in tree.body:
        if not isinstance(cls, ast.ClassDef):
            continue
        for fn in cls.body:
            if not isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)) or fn.name not in {"_generate_content", "_generate_content_stream"}:
                continue
            expected = "{model}:streamGenerateContent?alt=sse" if fn.name.endswith("_stream") else "{model}:generateContent"
            expected_call = "self._api_client." + ("async_" if isinstance(fn, ast.AsyncFunctionDef) else "") + ("request_streamed" if fn.name.endswith("_stream") else "request")
            calls = [n for n in ast.walk(fn) if callable_name(n) == expected_call]
            require(len(calls) == 1 and calls[0].args and isinstance(calls[0].args[0], ast.Constant)
                    and calls[0].args[0].value == "post", f"{cls.name}.{fn.name}: unexpected transport")
            require(any(isinstance(n, ast.Constant) and n.value == expected for n in ast.walk(fn)),
                    f"{cls.name}.{fn.name}: missing path template")
            result.append({"class": cls.name, "method": fn.name, "line": fn.lineno,
                           "http_method": "POST", "sdk_path_template": expected,
                           "async": isinstance(fn, ast.AsyncFunctionDef)})
    require(len(result) == 4, "expected sync/async unary and streaming SDK methods")
    return result


def build_inventory(repo, revision=REVISION):
    require(re.fullmatch("[0-9a-f]{40}", revision) is not None, "immutable full SHA required")
    require(revision == REVISION, "unreviewed SDK revision; update pin and review classifications first")
    actual = subprocess.check_output(["git", "-C", str(repo), "rev-parse", revision]).decode().strip()
    require(actual == revision, "revision does not resolve to exact SHA")
    blobs = {path: git_blob(repo, revision, path) for path in FILES}
    models_tree = ast.parse(blobs["google/genai/models.py"])
    model_fields = declarations(ast.parse(blobs["google/genai/types.py"]))
    mappings = converters(models_tree)
    for name, converter in mappings.items():
        cls = converter["model"]
        declared = model_fields[cls]["fields"]
        require(set(converter["fields"]) <= set(declared), f"{name}: mapped undeclared SDK field")
        for field in set(declared) - set(converter["fields"]):
            if field in SDK_ONLY.get(cls, {}):
                converter["fields"][field] = {"status": "sdk_only", "reason": SDK_ONLY[cls][field]}
            else:
                converter["fields"][field] = {"status": "not_mapped_by_selected_converter"}
    common = ast.parse(blobs["google/genai/_common.py"])
    common_names = {n.name: n.lineno for n in common.body if isinstance(n, (ast.ClassDef, ast.FunctionDef))}
    extra_tree = ast.parse(blobs["google/genai/_extra_utils.py"])
    extra_names = {n.name: n.lineno for n in extra_tree.body if isinstance(n, ast.FunctionDef)}
    version_tree = ast.parse(blobs["google/genai/version.py"])
    version = next(ast.literal_eval(n.value) for n in version_tree.body if isinstance(n, ast.Assign)
                   and any(isinstance(t, ast.Name) and t.id == "__version__" for t in n.targets))
    passthrough = {}
    for mode in ("mldev", "vertex"):
        name = "_Tool_to_" + mode
        row = mappings[name]["fields"]["function_declarations"]
        require(row["status"] == "mapped" and row["wire_path"] == ["functionDeclarations"] and not row["delegates"],
                f"{name}: function declaration pass-through changed")
        passthrough[mode] = {"converter": name, "field": "function_declarations",
                             "status": "nested_items_passed_through"}
    require(not mappings["_ToolConfig_to_vertex"]["fields"]["function_calling_config"]["delegates"],
            "Vertex functionCallingConfig is no longer passed through")
    return {
        "schema_version": 1, "scope": "Gemini GenerateContent SDK conversion evidence only",
        "source": {"repository": REPOSITORY, "revision": revision, "sdk_version": version,
                   "files_sha256": {path: hashlib.sha256(data).hexdigest() for path, data in blobs.items()}},
        "sdk_declarations": model_fields, "converters": mappings, "operations": operations(models_tree),
        "passthrough_declarations": {
            "FunctionDeclaration": {"sites": passthrough, "nested_wire_members": "not_extracted"},
        },
        "common_evidence_lines": {key: common_names[key] for key in ("get_value_by_path", "set_value_by_path",
                                   "convert_to_dict", "BaseModel", "encode_unserializable_types")},
        "orchestration_evidence_lines": {key: extra_names[key] for key in (
            "should_disable_afc", "get_max_remote_calls_afc", "should_enable_automatic_continuation")},
        "limitations": [
            "SDK annotations and converter branches are not comprehensive REST specification, availability, or Wood typed coverage.",
            "Paths are relative to converter scope except config paths, which are rooted at request body; path_parameter is not body.",
            "Delegated and passthrough nested mappings are not expanded or inferred from snake_case.",
            "SDK guards omit None; this is not a native wire null policy.",
            "Vertex response candidates pass through; nested field mappings not extracted for that response path.",
            "SDK-declared unmapped fields are not proof that wire fields are unsupported; explicit rejections report SDK branch behavior only.",
            "Transport metadata and client orchestration/derived fields are not native body fields.",
        ],
    }


def serialize(data):
    return json.dumps(data, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sdk", type=Path)
    parser.add_argument("--revision", default=REVISION)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    data = build_inventory(args.sdk, args.revision)
    encoded = serialize(data)
    if args.verify:
        require(args.output.read_text() == encoded, "checked-in inventory differs")
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(encoded)
    print(f"{len(data['sdk_declarations'])} SDK declarations, {len(data['converters'])} converters, {len(data['operations'])} method sites")


if __name__ == "__main__":
    main()
