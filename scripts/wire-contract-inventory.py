#!/usr/bin/env python3
"""Reviewed directional contract slice. Derive signatures from the pinned AST inventory."""
import argparse
import ast
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("sdk_inventory", HERE / "schema-inventory.py")
sdk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sdk)
ROOT = HERE.parent
SOURCE = ROOT / "fixtures/schema-inventory"
OUTPUT = SOURCE / "wire-contracts.json"
# These are reviewed occurrence selectors, not an exhaustive API discovery algorithm.
# Same wire shape across directions remains distinct; named groups are structural
# equality assertions checked after normalizing the SDK Required wrapper.
CHAT = "openai-chat"
RESP = "openai-responses"
ANT = "anthropic-messages"
PREFIX = {CHAT: "src/openai/types/chat/", RESP: "src/openai/types/responses/", ANT: "src/anthropic/types/"}
ENDPOINT = {CHAT: "/chat/completions", RESP: "/responses", ANT: "/v1/messages"}
# family, direction, occurrence, source, discriminator field/value, shape group
ROWS = [
    (CHAT, "request", "messages[].assistant.tool_calls[].function", "chat_completion_message_function_tool_call_param.py#ChatCompletionMessageFunctionToolCallParam", "type", "function", "chat.function.call"),
    (CHAT, "response", "choices[].message.tool_calls[].function", "chat_completion_message_function_tool_call.py#ChatCompletionMessageFunctionToolCall", "type", "function", "chat.function.call"),
    (CHAT, "request", "messages[].assistant.tool_calls[].function.function", "chat_completion_message_function_tool_call_param.py#Function", None, None, "chat.function.payload"),
    (CHAT, "response", "choices[].message.tool_calls[].function.function", "chat_completion_message_function_tool_call.py#Function", None, None, "chat.function.payload"),
    (CHAT, "request", "messages[].assistant.tool_calls[].custom", "chat_completion_message_custom_tool_call_param.py#ChatCompletionMessageCustomToolCallParam", "type", "custom", "chat.custom.call"),
    (CHAT, "response", "choices[].message.tool_calls[].custom", "chat_completion_message_custom_tool_call.py#ChatCompletionMessageCustomToolCall", "type", "custom", "chat.custom.call"),
    (CHAT, "request", "messages[].assistant.tool_calls[].custom.custom", "chat_completion_message_custom_tool_call_param.py#Custom", None, None, "chat.custom.payload"),
    (CHAT, "response", "choices[].message.tool_calls[].custom.custom", "chat_completion_message_custom_tool_call.py#Custom", None, None, "chat.custom.payload"),
    (CHAT, "request", "messages[].tool", "chat_completion_tool_message_param.py#ChatCompletionToolMessageParam", "role", "tool", None),
    (CHAT, "stream", "choices[].delta.tool_calls[]", "chat_completion_chunk.py#ChoiceDeltaToolCall", "type", "function", None),
    (CHAT, "stream", "choices[].delta.tool_calls[].function", "chat_completion_chunk.py#ChoiceDeltaToolCallFunction", None, None, None),
    (RESP, "request", "input[].function_call", "response_function_tool_call_param.py#ResponseFunctionToolCallParam", "type", "function_call", None),
    (RESP, "response", "output[].function_call_output", "response_function_tool_call_output_item.py#ResponseFunctionToolCallOutputItem", "type", "function_call_output", "responses.function.output"),
    (RESP, "response", "output[].function_call", "response_function_tool_call.py#ResponseFunctionToolCall", "type", "function_call", None),
    (RESP, "request", "input[].function_call_output", "response_input_item_param.py#FunctionCallOutput", "type", "function_call_output", None),
    (RESP, "stream", "response.function_call_arguments.delta", "response_function_call_arguments_delta_event.py#ResponseFunctionCallArgumentsDeltaEvent", "type", "response.function_call_arguments.delta", None),
    (RESP, "stream", "response.function_call_arguments.done", "response_function_call_arguments_done_event.py#ResponseFunctionCallArgumentsDoneEvent", "type", "response.function_call_arguments.done", None),
    (ANT, "request", "messages[].content[].tool_use", "tool_use_block_param.py#ToolUseBlockParam", "type", "tool_use", None),
    (ANT, "response", "content[].tool_use", "tool_use_block.py#ToolUseBlock", "type", "tool_use", None),
    (ANT, "request", "messages[].content[].tool_result", "tool_result_block_param.py#ToolResultBlockParam", "type", "tool_result", None),
    (ANT, "stream", "content_block_delta", "raw_content_block_delta_event.py#RawContentBlockDeltaEvent", "type", "content_block_delta", None),
    (ANT, "stream", "content_block_delta.delta.input_json_delta", "input_json_delta.py#InputJSONDelta", "type", "input_json_delta", None),
]
# Input list endpoint has materially different output contracts; don't alias to create output.
LIST_ROWS = [
    ("response_function_tool_call_item.py#ResponseFunctionToolCallItem", "function_call", "response_function_tool_call.py#ResponseFunctionToolCall"),
    ("response_function_tool_call_output_item.py#ResponseFunctionToolCallOutputItem", "function_call_output", None),
]


def annotation(text):
    node = ast.parse(text, mode="eval").body
    if isinstance(node, ast.Subscript) and ast.unparse(node.value) in ("Required", "NotRequired"):
        node = node.slice
    return ast.unparse(node)


RESERVED_SOURCE = "src/openai/types/responses/response_function_tool_call_param.py"
RESERVED_BASE = "_ResponseFunctionToolCallParamReservedKeywords"
RESERVED_FIELDS = [{"name": "async", "sdk_name": "async", "annotation": "bool",
                    "sdk_required": False, "literal_values": []}]


def verify_reserved(repo, revision, digest):
    """Check the functional TypedDict omitted by the public AST inventory."""
    raw = sdk.git(repo, "show", f"{revision}:{RESERVED_SOURCE}").decode()
    sdk.require(sdk.sha(raw) == digest, "reserved-keyword source digest changed")
    tree = ast.parse(raw)
    matches = [s for s in tree.body if isinstance(s, ast.Assign) and
               any(isinstance(t, ast.Name) and t.id == RESERVED_BASE for t in s.targets)]
    sdk.require(len(matches) == 1, "reserved-keyword base missing")
    value = matches[0].value
    sdk.require(isinstance(value, ast.Call) and ast.unparse(value.func) == "TypedDict" and
                len(value.args) == 2 and ast.literal_eval(value.args[0]) == RESERVED_BASE and
                isinstance(value.args[1], ast.Dict) and
                len(value.keywords) == 1 and value.keywords[0].arg == "total" and
                ast.literal_eval(value.keywords[0].value) is False, "reserved-keyword base changed")
    fields = [{"name": ast.literal_eval(k), "sdk_name": ast.literal_eval(k),
               "annotation": ast.unparse(v), "sdk_required": False, "literal_values": []}
              for k, v in zip(value.args[1].keys, value.args[1].values)]
    sdk.require(fields == RESERVED_FIELDS, "reserved-keyword fields changed")


def signature(decl, parent=None):
    fields = {}
    if parent:
        sdk.require(decl["bases"] == [parent["id"].split("#")[1]],
                    f"unexpected inherited shape {decl['id']}")
        fields.update({f["name"]: f for f in signature(parent)})
    elif decl["id"] == RESERVED_SOURCE + "#ResponseFunctionToolCallParam":
        sdk.require(decl["bases"] == [RESERVED_BASE], "reserved-keyword base changed")
        fields.update({f["name"]: f for f in RESERVED_FIELDS})
    else:
        sdk.require(decl["bases"] in (["TypedDict"], ["BaseModel"]), f"unreviewed inheritance {decl['id']}")
    sdk.require(decl["kind"] == "class", f"not an object: {decl['id']}")
    for f in decl["fields"]:
        key = f["wire_name"]
        fields[key] = {"name": key, "sdk_name": f["name"], "annotation": annotation(f["annotation"]),
                       "sdk_required": f["required"], "literal_values": [
                           json.loads(v.removeprefix("literal:")) for v in f["variants"] if v.startswith("literal:")]}
    return [fields[k] for k in sorted(fields)]


def extract(directory, openai_sdk=None):
    sdk.check_endpoints(directory)
    endpoint_doc = sdk.read(directory / "endpoints.json")["families"]
    inventories = {f: sdk.read_inventory(directory, f) for f in PREFIX}
    for family, inv in inventories.items():
        sdk.target_ids(inv, family)
    types = {f: {d["id"]: d for d in inv["types"]} for f, inv in inventories.items()}
    reserved_digest = inventories[RESP]["modules"][RESERVED_SOURCE]
    # A new upstream pin/digest requires re-reading the private declaration;
    # never silently carry this reviewed supplement into another source.
    sdk.require(reserved_digest == "ad7c1e27efbbe4e2c33a9f22f3a146adf6793beb0d682cd1d294f518502a3435", "reserved-keyword source changed; review the supplement")
    if openai_sdk is not None:
        verify_reserved(openai_sdk, inventories[RESP]["source"]["revision"], reserved_digest)
    result = []
    ids = set()
    groups = {}

    def row(family, direction, occurrence, source, disc_key, disc_value, group,
            path=None, method="POST", base=None):
        path = path or ENDPOINT[family]
        endpoint = [e for e in endpoint_doc[family]["endpoints"] if e["method"] == method and e["path"] == path]
        sdk.require(len(endpoint) == 1, f"endpoint unavailable: {family} {method} {path}")
        identifier = f"{family}:{method} {path}:{direction}:{occurrence}"
        sdk.require(identifier not in ids, f"duplicate directional contract {identifier}")
        ids.add(identifier)
        src = PREFIX[family] + source
        parent = PREFIX[family] + base if base else None
        fields = signature(types[family][src], types[family][parent] if parent else None)
        discriminator = None
        if disc_key:
            field = next((f for f in fields if f["name"] == disc_key), None)
            sdk.require(field is not None and field["literal_values"] == [disc_value],
                        f"discriminator changed {identifier}")
            discriminator = {"field": disc_key, "value": disc_value, "sdk_required": field["sdk_required"]}
        data = {"id": identifier, "direction": direction, "occurrence": occurrence,
                "endpoint": {"method": method, "path": path, "sdk_namespace": endpoint[0]["stability"]},
                "source": src, "source_base": parent, "discriminator": discriminator, "fields": fields}
        if group:
            if group in groups:
                sdk.require(groups[group] == fields, f"reviewed SDK aliases diverged: {group}")
            groups[group] = fields
            data["equal_shape_group"] = group
        result.append(data)

    for r in ROWS:
        row(*r)
    # The same native request object is declared more than once in generated
    # SDK modules. Check the duplicate independently without counting it.
    original = PREFIX[RESP] + "response_input_item_param.py#FunctionCallOutput"
    duplicate = PREFIX[RESP] + "response_input_param.py#FunctionCallOutput"
    sdk.require(signature(types[RESP][original]) == signature(types[RESP][duplicate]),
                "duplicate function-output SDK shapes diverged")
    request = next(r for r in result if r["source"] == original)
    request["equivalent_sdk_object_sites"] = [duplicate]
    # The caller reference resolves to separate module-local types.
    # Assert those nested branches rather than just their matching names.
    caller_sites = []
    for member in ("FunctionCallOutputCaller", "FunctionCallOutputCallerDirect", "FunctionCallOutputCallerProgram"):
        a = PREFIX[RESP] + "response_input_item_param.py#" + member
        b = PREFIX[RESP] + "response_input_param.py#" + member
        left, right = types[RESP][a], types[RESP][b]
        same = left["kind"] == right["kind"]
        if left["kind"] == "alias":
            same = same and left["annotation"] == right["annotation"]
        else:
            same = same and signature(left) == signature(right)
        sdk.require(same, f"duplicate function-output caller shape diverged: {member}")
        caller_sites.append([a,b])
    request["equivalent_nested_sdk_sites"] = caller_sites
    # Union membership is checked semantically, not by substring markers.
    members = [
        (CHAT, "chat_completion_message_tool_call_union_param.py#ChatCompletionMessageToolCallUnionParam",
         ["ChatCompletionMessageFunctionToolCallParam", "ChatCompletionMessageCustomToolCallParam"]),
        (CHAT, "chat_completion_message_tool_call.py#ChatCompletionMessageToolCallUnion",
         ["ChatCompletionMessageFunctionToolCall", "ChatCompletionMessageCustomToolCall"]),
        (RESP, "response_input_item_param.py#ResponseInputItemParam",
         ["FunctionCallOutput", "ResponseFunctionToolCallParam"]),
        (RESP, "response_input_param.py#ResponseInputItemParam",
         ["FunctionCallOutput", "ResponseFunctionToolCallParam"]),
        (RESP, "response_output_item.py#ResponseOutputItem",
         ["ResponseFunctionToolCall", "ResponseFunctionToolCallOutputItem"]),
        (RESP, "response_item.py#ResponseItem",
         ["ResponseFunctionToolCallItem", "ResponseFunctionToolCallOutputItem"]),
        (ANT, "message_content_param.py#MessageContentParam",
         ["ToolUseBlockParam", "ToolResultBlockParam"]),
        (ANT, "raw_content_block_delta.py#RawContentBlockDelta", ["InputJSONDelta"]),
    ]
    memberships = []
    for family, source, selected in members:
        source = PREFIX[family] + source
        decl = types[family][source]
        sdk.require(decl["kind"] == "alias", f"not an alias: {source}")
        names = {n.id for n in ast.walk(ast.parse(decl["annotation"], mode="eval")) if isinstance(n, ast.Name)}
        sdk.require(set(selected) <= names, f"union membership changed: {source}")
        memberships.append({"source": source, "selected_members": selected})
    # Explicit legacy alias: not the modern union.
    alias = PREFIX[CHAT] + "chat_completion_message_tool_call_param.py#ChatCompletionMessageToolCallParam"
    sdk.require(types[CHAT][alias]["annotation"] == "ChatCompletionMessageFunctionToolCallParam",
                "legacy Chat SDK alias changed")
    for source, kind, base in LIST_ROWS:
        row(RESP, "response", f"data[].{kind}", source, "type", kind,
            path="/responses/{response_id}/input_items", method="GET", base=base,
            group="responses.function.output" if kind=="function_call_output" else None)
    return {"schema_version": 1, "scope": "reviewed tool-workflow directional SDK object slice; not a coverage denominator",
            "sources": {f: inventories[f]["source"]["revision"] for f in PREFIX},
            "supplemental_sources": [
                {"source": RESERVED_SOURCE, "source_sha256": reserved_digest,
                 "symbol": RESERVED_BASE, "kind": "functional TypedDict", "fields": RESERVED_FIELDS}
            ],
            "union_membership": memberships,
            "legacy_sdk_alias": {"source": alias, "target": "ChatCompletionMessageFunctionToolCallParam"},
            "contracts": sorted(result, key=lambda r: r["id"])}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="regenerate reviewed snapshot")
    parser.add_argument("--openai-sdk", type=Path, help="verify reserved-keyword source against exact upstream Git object")
    args = parser.parse_args(argv)
    try:
        actual = sdk.dump(extract(SOURCE, args.openai_sdk))
        if args.write:
            OUTPUT.write_text(actual)
        else:
            sdk.require(OUTPUT.read_text() == actual, "directional contract drift; review upstream semantic changes")
        print(f"directional wire contracts: {len(ROWS)+len(LIST_ROWS)} reviewed occurrences")
    except (KeyError, ValueError, OSError) as exc:
        parser.exit(1, f"wire-contract-inventory: {exc}\n")


if __name__ == "__main__":
    sys.exit(main())
