#!/usr/bin/env python3
import copy
import importlib.util
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("wire_inventory", HERE / "wire-contract-inventory.py")
wire = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wire)


class ContractInventoryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.snapshot = wire.sdk.read(wire.OUTPUT)
        cls.inventories = {f: wire.sdk.read_inventory(wire.SOURCE, f) for f in wire.PREFIX}

    def row(self, direction, source_suffix, path=None):
        matches = [r for r in self.snapshot["contracts"] if r["direction"] == direction and
                   r["source"].endswith(source_suffix) and (path is None or r["endpoint"]["path"] == path)]
        self.assertEqual(len(matches), 1)
        return matches[0]

    def fields(self, *args):
        return {f["name"]: f for f in self.row(*args)["fields"]}

    def altered(self, family, suffix, mutate):
        copy_inv = copy.deepcopy(self.inventories)
        matches = [d for d in copy_inv[family]["types"] if d["id"].endswith(suffix)]
        self.assertEqual(len(matches), 1)
        mutate(matches[0])
        with patch.object(wire.sdk, "read_inventory", side_effect=lambda _, f: copy_inv[f]):
            return wire.extract(wire.SOURCE)

    def test_checked_snapshot_and_unique_directional_occurrences(self):
        self.assertEqual(self.snapshot, wire.extract(wire.SOURCE))
        ids = [r["id"] for r in self.snapshot["contracts"]]
        self.assertEqual(len(set(ids)), len(ids))
        self.assertTrue(all(r["endpoint"]["sdk_namespace"] == "stable_sdk_namespace" for r in self.snapshot["contracts"]))

    def test_sdk_alias_and_directional_shape_not_conflated(self):
        call = self.fields("request", "#ResponseFunctionToolCallParam")
        final = self.fields("response", "#ResponseFunctionToolCall")
        listed = self.fields("response", "#ResponseFunctionToolCallItem")
        self.assertEqual(call["async"]["annotation"], "bool")
        self.assertEqual(final["async"]["sdk_name"], "async_")
        self.assertEqual(final["async"]["annotation"], "Optional[bool]")
        self.assertFalse(call["id"]["sdk_required"])
        self.assertFalse(final["id"]["sdk_required"])
        self.assertTrue(listed["id"]["sdk_required"])
        self.assertTrue(listed["status"]["sdk_required"])
        output = self.fields("request", "response_input_item_param.py#FunctionCallOutput")
        output_response = self.fields("response", "#ResponseFunctionToolCallOutputItem", "/responses")
        self.assertFalse(output["id"]["sdk_required"])
        self.assertTrue(output_response["id"]["sdk_required"])
        self.assertFalse(output["call_id"]["sdk_required"])
        self.assertTrue(output["output"]["sdk_required"])
        self.assertEqual(len(self.row("request", "response_input_item_param.py#FunctionCallOutput")["equivalent_sdk_object_sites"]), 1)
        self.assertIn("cache_control", self.fields("request", "#ToolUseBlockParam"))
        self.assertNotIn("cache_control", self.fields("response", "#ToolUseBlock"))
        self.assertFalse(self.fields("request", "#ToolResultBlockParam")["is_error"]["sdk_required"])
        self.assertFalse(self.fields("request", "#ToolResultBlockParam")["content"]["sdk_required"])

    def test_partial_chunk_discriminator_is_not_required_event_type(self):
        chunk = self.row("stream", "#ChoiceDeltaToolCall")
        self.assertFalse(chunk["discriminator"]["sdk_required"])
        event = self.row("stream", "#ResponseFunctionCallArgumentsDoneEvent")
        self.assertTrue(event["discriminator"]["sdk_required"])

    def test_drift_in_requiredness_changes_semantic_snapshot(self):
        def change(d):
            next(f for f in d["fields"] if f["wire_name"] == "id")["required"] = False
        changed = self.altered(wire.RESP, "#ResponseFunctionToolCallItem", change)
        self.assertNotEqual(changed, self.snapshot)

    def test_alias_divergence_fails_closed(self):
        def change(d):
            next(f for f in d["fields"] if f["wire_name"] == "arguments")["annotation"] = "int"
        with self.assertRaisesRegex(ValueError, "aliases diverged"):
            self.altered(wire.CHAT, "chat_completion_message_function_tool_call_param.py#Function", change)

    def test_duplicate_nested_caller_drift_fails_closed(self):
        def change(d):
            next(f for f in d["fields"] if f["wire_name"] == "caller_id")["annotation"] = "int"
        with self.assertRaisesRegex(ValueError, "caller shape diverged"):
            self.altered(wire.RESP, "response_input_param.py#FunctionCallOutputCallerProgram", change)

    def test_discriminator_drift_fails_closed(self):
        def change(d):
            next(f for f in d["fields"] if f["wire_name"] == "type")["variants"] = ['literal:"renamed"']
        with self.assertRaisesRegex(ValueError, "discriminator changed"):
            self.altered(wire.RESP, "#ResponseFunctionCallArgumentsDoneEvent", change)

    def test_reserved_keyword_supplement_cannot_silently_drift(self):
        data = ('_ResponseFunctionToolCallParamReservedKeywords = '
                'TypedDict("_ResponseFunctionToolCallParamReservedKeywords", {"async": bool}, total=False)')
        with patch.object(wire.sdk, "git", return_value=data.encode()):
            wire.verify_reserved(Path("."), "unused", wire.sdk.sha(data))
        changed = data.replace("bool", "str")
        with patch.object(wire.sdk, "git", return_value=changed.encode()):
            with self.assertRaisesRegex(ValueError, "source digest changed"):
                wire.verify_reserved(Path("."), "unused", wire.sdk.sha(data))
            with self.assertRaisesRegex(ValueError, "fields changed"):
                wire.verify_reserved(Path("."), "unused", wire.sdk.sha(changed))

    def test_union_membership_drift_fails_closed(self):
        def change(d):
            d["annotation"] = d["annotation"].replace(", ToolResultBlockParam,", ",")
        with self.assertRaisesRegex(ValueError, "union membership changed"):
            self.altered(wire.ANT, "#MessageContentParam", change)


if __name__ == "__main__":
    unittest.main()
