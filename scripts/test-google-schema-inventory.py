#!/usr/bin/env python3
"""Regression checks for Gemini SDK converter inventory; no SDK required."""
import ast
import importlib.util
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
SPEC = importlib.util.spec_from_file_location("google_schema_inventory", Path(__file__).with_name("google-schema-inventory.py"))
inv = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(inv)


class ConverterTests(unittest.TestCase):
    def extract(self, source):
        scope = {"_Fixture_to_mldev": ("Fixture", "config")}
        with patch.object(inv, "SCOPES", scope):
            return inv.converters(ast.parse(source))["_Fixture_to_mldev"]["fields"]

    def test_parent_and_nested_body_paths_are_distinct(self):
        rows = self.extract("""
def _Fixture_to_mldev(from_object, parent_object):
    to_object: dict = {}
    if getv(from_object, ['custom_name']) is not None:
        setv(parent_object, ['differentName'], wrap(getv(from_object, ['custom_name'])))
    if getv(from_object, ['top_k']) is not None:
        setv(to_object, ['topK'], getv(from_object, ['top_k']))
    if getv(from_object, ['routing_config']) is not None:
        raise ValueError('rejected')
    return to_object
""")
        self.assertEqual(rows["custom_name"]["wire_path"], ["differentName"])
        self.assertEqual(rows["custom_name"]["placement"], "request_body")
        self.assertEqual(rows["custom_name"]["delegates"], ["wrap"])
        self.assertEqual(rows["top_k"]["wire_path"], ["generationConfig", "topK"])
        self.assertEqual(rows["routing_config"]["status"], "rejected_in_sdk_mode")
        self.assertNotIn("wire_path", rows["routing_config"])

    def test_unrecognized_or_mismatched_branches_fail_closed(self):
        templates = [
            "if getv(from_object, ['a']) is None:\n        setv(to_object, ['a'], getv(from_object, ['a']))",
            "if getv(from_object, ['a']) is not None:\n        setv(to_object, ['a'], getv(from_object, ['b']))",
            "if getv(from_object, ['a']) is not None:\n        setv(to_object, ['a'], getv(from_object, ['a']))\n        setv(to_object, ['b'], getv(from_object, ['a']))",
            "if getv(from_object, ['a']) is not None:\n        dynamic_write(from_object)",
        ]
        for body in templates:
            with self.subTest(body=body), self.assertRaises(ValueError):
                self.extract("def _Fixture_to_mldev(from_object, parent_object):\n    to_object: dict = {}\n    " + body + "\n    return to_object")

    def test_duplicates_fail_closed(self):
        with self.assertRaisesRegex(ValueError, "duplicate mapping"):
            self.extract("""
def _Fixture_to_mldev(from_object):
    to_object: dict = {}
    if getv(from_object, ['a']) is not None:
        setv(to_object, ['a'], getv(from_object, ['a']))
    if getv(from_object, ['a']) is not None:
        setv(to_object, ['b'], getv(from_object, ['a']))
    return to_object
""")

    def test_commit_is_required_not_branch_or_tag(self):
        with self.assertRaisesRegex(ValueError, "immutable"):
            inv.build_inventory(Path("/no/sdk"), "main")


class InventoryTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(inv.OUTPUT.read_text())
        self.maps = self.data["converters"]

    def fields(self, name):
        return self.maps[name]["fields"]

    def test_source_and_method_sites(self):
        self.assertEqual(self.data["source"]["revision"], inv.REVISION)
        self.assertEqual(self.data["source"]["sdk_version"], "3.12.0")
        self.assertEqual(set(self.data["source"]["files_sha256"]), set(inv.FILES))
        self.assertEqual(len(self.data["operations"]), 4)
        self.assertEqual({op["sdk_path_template"] for op in self.data["operations"]},
                         {"{model}:generateContent", "{model}:streamGenerateContent?alt=sse"})
        self.assertTrue(all(op["http_method"] == "POST" for op in self.data["operations"]))

    def test_config_wire_names_not_mechanical_camel_case(self):
        for mode in ("vertex", "mldev"):
            config = self.fields("_GenerateContentConfig_to_" + mode)
            self.assertEqual(config["system_instruction"]["wire_path"], ["systemInstruction"])
            self.assertEqual(config["top_p"]["wire_path"], ["generationConfig", "topP"])
            self.assertEqual(config["automatic_function_calling"]["status"], "sdk_only")
            self.assertNotIn("wire_path", config["http_options"])
            req = self.fields("_GenerateContentParameters_to_" + mode)
            self.assertEqual(req["model"]["placement"], "path_parameter")
            self.assertEqual(req["config"]["wire_path"], ["generationConfig"])
        vertex = self.fields("_GenerateContentConfig_to_vertex")
        mldev = self.fields("_GenerateContentConfig_to_mldev")
        self.assertEqual(vertex["model_selection_config"]["wire_path"], ["generationConfig", "modelConfig"])
        self.assertEqual(vertex["generation_output_config"]["wire_path"], ["outputConfig"])
        self.assertEqual(mldev["model_selection_config"]["status"], "rejected_in_sdk_mode")
        self.assertEqual(mldev["store"]["wire_path"], ["store"])
        self.assertEqual(vertex["store"]["status"], "rejected_in_sdk_mode")

    def test_response_transport_metadata_is_not_native_body(self):
        for mode in ("vertex", "mldev"):
            response = self.fields("_GenerateContentResponse_from_" + mode)
            self.assertEqual(response["sdk_http_response"]["status"], "sdk_only")
            self.assertEqual(response["sdk_http_response"]["placement"], "sdk_transport_metadata")
            self.assertEqual(response["parsed"]["status"], "sdk_only")
            self.assertEqual(response["automatic_function_calling_history"]["status"], "sdk_only")
        mldev = self.fields("_GenerateContentResponse_from_mldev")
        vertex = self.fields("_GenerateContentResponse_from_vertex")
        self.assertEqual(mldev["candidates"]["delegates"], ["_Candidate_from_mldev"])
        self.assertEqual(vertex["candidates"]["delegates"], [])
        self.assertEqual(mldev["create_time"]["status"], "not_mapped_by_selected_converter")
        self.assertEqual(vertex["create_time"]["wire_path"], ["createTime"])
        self.assertEqual(vertex["model_status"]["status"], "not_mapped_by_selected_converter")

    def test_tool_mapping_modes_and_passthrough_declarations(self):
        mldev = self.fields("_Tool_to_mldev")
        vertex = self.fields("_Tool_to_vertex")
        self.assertEqual(len(mldev), 13)
        self.assertEqual(len(vertex), 13)
        for field in ("retrieval", "enterprise_web_search", "parallel_ai_search", "exa_ai_search"):
            self.assertEqual(mldev[field]["status"], "rejected_in_sdk_mode")
            self.assertEqual(vertex[field]["status"], "mapped")
        self.assertEqual(vertex["file_search"]["status"], "rejected_in_sdk_mode")
        self.assertEqual(mldev["file_search"]["wire_path"], ["fileSearch"])
        for mode in ("mldev", "vertex"):
            converter = self.fields("_Tool_to_" + mode)
            self.assertEqual(converter["function_declarations"]["wire_path"], ["functionDeclarations"])
            self.assertEqual(converter["function_declarations"]["delegates"], [])
            self.assertEqual(self.data["passthrough_declarations"]["FunctionDeclaration"]["sites"][mode]["status"],
                             "nested_items_passed_through")
        self.assertEqual(len(self.data["sdk_declarations"]["FunctionDeclaration"]["fields"]), 7)
        self.assertEqual(self.data["passthrough_declarations"]["FunctionDeclaration"]["nested_wire_members"], "not_extracted")
        self.assertEqual(self.fields("_ToolConfig_to_mldev")["function_calling_config"]["delegates"],
                         ["_FunctionCallingConfig_to_mldev"])
        self.assertEqual(self.fields("_ToolConfig_to_vertex")["function_calling_config"]["delegates"], [])
        self.assertEqual(self.fields("_FunctionCallingConfig_to_mldev")["stream_function_call_arguments"]["status"],
                         "rejected_in_sdk_mode")
        self.assertEqual(self.fields("_FunctionCallingConfig_to_mldev")["allowed_function_names"]["wire_path"],
                         ["allowedFunctionNames"])

    def test_part_mapping_delegates_and_rejections(self):
        mldev = self.fields("_Part_to_mldev")
        vertex = self.fields("_Part_to_vertex")
        self.assertEqual(len(mldev), 21)
        self.assertEqual(len(vertex), 21)
        self.assertEqual(mldev["thought_signature"]["wire_path"], ["thoughtSignature"])
        self.assertEqual(mldev["function_call"]["delegates"], ["_FunctionCall_to_mldev"])
        self.assertEqual(vertex["tool_call"]["delegates"], ["_ToolCall_to_vertex"])
        self.assertEqual(vertex["part_metadata"]["status"], "rejected_in_sdk_mode")
        self.assertEqual(self.fields("_FunctionCall_to_mldev")["partial_args"]["status"], "rejected_in_sdk_mode")
        self.assertEqual(self.fields("_ToolCall_to_vertex")["tool_type"]["guards"], ["_ToolType_to_vertex_enum_validate"])
        # No implementation coverage claimed by the source-only fixture.
        self.assertNotIn("coverage", self.data)


if __name__ == "__main__":
    unittest.main()
