#!/usr/bin/env python3
"""Offline deterministic generator tests (real Blood behavior is in probe/)."""
from pathlib import Path
import tempfile
import unittest
import subprocess
import sys

sys.dont_write_bytecode = True
import generate

ROOT = Path(__file__).resolve().parent
TEMPLATE = (ROOT / "create_request.blood.in").read_text()
PRODUCTION = ROOT.parent.parent / "pkg/api/openai/responses/create_request.blood"


class GeneratorTests(unittest.TestCase):
    def test_optional_object_schema_shape_and_reject_unsupported(self):
        template = (ROOT / "input_tokens_details.blood.in").read_text()
        code = generate.generate(template)
        self.assertEqual(code, (PRODUCTION.parent / "input_tokens_details.blood").read_text())
        self.assertIn("impl std.JsonSchema for InputTokensDetails", code)
        self.assertIn('properties.push("cache_write_tokens_details",shape_2.finish())', code)
        self.assertIn('kinds_2.push(.Str{value:"object"})', code)
        self.assertIn('kinds_2.push(.Str{value:"null"})', code)
        self.assertNotIn('properties.push("extensions"', code)
        self.assertNotIn('root.push("required"', code)
        extra = template.replace("    pub extensions:", "    pub extra_object: std.FieldPatch<std.json.Value> = .Unchanged // codec: shape Object\n    pub extensions:")
        generated = generate.generate(extra)
        self.assertIn('properties.push("extra_object",shape_3.finish())', generated)
        self.assertIn('read_shape(v,"extra_object",.Object)?', generated)
        for invalid in [template.replace("shape Object","shape Array"),template.replace("shape Object","union Object"),template.replace("shape Object","custom read_object emit_object"),template.replace(" // codec: shape Object","")]:
            with self.assertRaises(ValueError):
                generate.generate(invalid)


    def test_schema_export_uses_same_field_and_refuses_unsupported_wire_shape(self):
        template = (ROOT / "output_tokens_details.blood.in").read_text()
        template = template.replace("    pub extensions:", "    pub extra_count: std.FieldPatch<u64> = .Unchanged\n    pub extensions:", 1)
        code = generate.generate(template)
        self.assertIn('properties.push("extra_count"', code)
        self.assertIn('field_u64(v,"extra_count")', code)
        self.assertNotIn('properties.push("extensions"', code)
        self.assertNotIn('root.push("required"', code)
        with self.assertRaises(ValueError):
            generate.generate(template.replace("extra_count: std.FieldPatch<u64>", "extra_count: std.FieldPatch<str>"))


    def test_usage_detail_templates_and_all_target_drift(self):
        for name, keys in [
            ("input_tokens_details", ["cached_tokens","cache_write_tokens","cache_write_tokens_details"]),
            ("output_tokens_details", ["reasoning_tokens"]),
        ]:
            template = (ROOT / f"{name}.blood.in").read_text()
            _, fields, _, _ = generate.parse_template(template)
            self.assertEqual([f.name for f in fields], keys)
            code = generate.generate(template)
            self.assertEqual(code, (PRODUCTION.parent / f"{name}.blood").read_text())
            self.assertIn(f"{name}_keys().view_of()", code)
            self.assertIn(f"decode_{name}_value", code)
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            tools = base / "tools/codec-gen"
            out = base / "pkg/api/openai/responses"
            tools.mkdir(parents=True)
            out.mkdir(parents=True)
            script = tools / "generate.py"
            script.write_bytes((ROOT / "generate.py").read_bytes())
            for name in generate.TARGETS:
                (tools / f"{name}.blood.in").write_bytes((ROOT / f"{name}.blood.in").read_bytes())
                (out / f"{name}.blood").write_bytes((PRODUCTION.parent / f"{name}.blood").read_bytes())
            cmd = [sys.executable, str(script), "--check"]
            subprocess.run(cmd, check=True)
            broken = out / "output_tokens_details.blood"
            broken.write_bytes(b"stale")
            snapshots = {p: p.read_bytes() for p in out.iterdir()}
            check = subprocess.run(cmd, capture_output=True)
            self.assertNotEqual(check.returncode, 0)
            self.assertIn(b"output_tokens_details.blood", check.stderr)
            self.assertEqual({p: p.read_bytes() for p in out.iterdir()}, snapshots)


    def test_checked_in_output_and_complete_single_source_key_order(self):
        name, fields, _, _ = generate.parse_template(TEMPLATE)
        self.assertEqual(name, "CreateRequest")
        self.assertEqual(len(fields), 35)
        self.assertEqual([f.name for f in fields], [
            "access_programs", "background", "background_options", "context_management",
            "conversation", "image", "include", "input", "instructions", "max_output_tokens",
            "max_tool_calls", "metadata", "model", "moderation", "parallel_tool_calls",
            "previous_response_id", "prompt", "prompt_cache_key", "prompt_cache_options",
            "prompt_cache_retention", "reasoning", "safety_identifier", "service_tier",
            "storage_routing", "store", "stream_options", "temperature", "text",
            "tool_choice", "tools", "top_logprobs", "top_p", "truncation", "user", "stream",
        ])
        result = generate.generate(TEMPLATE)
        self.assertEqual(result, PRODUCTION.read_text())
        self.assertEqual(result, generate.generate(TEMPLATE))
        self.assertIn('read_tools(v,true)?', result)
        self.assertIn('emit_tools(mut b,x.tools,true)?', result)
        self.assertIn('Extensions.from_object(v,create_request_keys().view_of())?', result)
        self.assertIn('x.extensions.merge(b.finish(),create_request_keys().view_of())?', result)
        self.assertIn("wood.api.openai.ResponsesRequest.from_value(move value)?", result)
        self.assertNotIn("decode_responses_request(x.encode()", result)
        self.assertNotIn(" // codec:", result)
        subprocess.run([sys.executable, str(ROOT / "generate.py"), "--check"], check=True)

    def test_field_added_once_drives_all_four_generated_sites(self):
        amended = TEMPLATE.replace(
            "    pub extensions:", "    pub extra_count: std.FieldPatch<u64> = .Unchanged\n    pub extensions:"
        )
        code = generate.generate(amended)
        self.assertIn('pub extra_count: std.FieldPatch<u64> = .Unchanged', code)
        self.assertIn('"stream","extra_count"]', code)
        self.assertIn('extra_count:wood.api.wire.field_u64(v,"extra_count")?', code)
        self.assertIn('emit_count(mut b,"extra_count",x.extra_count)', code)

    def test_duplicate_required_untyped_or_unsupported_codec_rejected(self):
        variants = [
            TEMPLATE.replace("pub model:", "pub background:"),
            TEMPLATE.replace("std.FieldPatch<bool> = .Unchanged", "bool"),
            TEMPLATE.replace(" // codec: shape Object", "", 1),
            TEMPLATE.replace("codec: shape Object", "codec: shape Unknown", 1),
            TEMPLATE.replace("codec: shape Object", "codec: custom read emit 123", 1),
            TEMPLATE.replace("codec: shape Object", "codec: arbitrary", 1),
            TEMPLATE.replace("Extensions.empty()", "Extensions.other()"),
        ]
        for text in variants:
            with self.subTest(template=text[:150]), self.assertRaises(ValueError):
                generate.generate(text)

    def test_custom_infallible_emitter_is_explicit_and_keeps_fallible_reader(self):
        code = generate.generate(TEMPLATE)
        self.assertIn("prompt_cache_retention:read_prompt_cache_retention(v)?", code)
        self.assertIn("emit_prompt_cache_retention(mut b,x.prompt_cache_retention)\n", code)
        self.assertNotIn("emit_prompt_cache_retention(mut b,x.prompt_cache_retention)?", code)
        alternate = TEMPLATE.replace("custom_infallible read_prompt_cache_retention emit_prompt_cache_retention", "custom read_prompt_cache_retention emit_prompt_cache_retention")
        self.assertIn("emit_prompt_cache_retention(mut b,x.prompt_cache_retention)?", generate.generate(alternate))
        invalid = TEMPLATE.replace("custom_infallible read_prompt_cache_retention emit_prompt_cache_retention", "custom_infallible read_prompt_cache_retention emit_prompt_cache_retention 123")
        with self.assertRaises(ValueError):
            generate.generate(invalid)

    def test_check_mode_detects_drift_without_writing(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "out.blood"
            cmd = [sys.executable, str(ROOT / "generate.py"), str(ROOT / "create_request.blood.in"), str(path)]
            subprocess.run(cmd, check=True)
            subprocess.run(cmd + ["--check"], check=True)
            path.write_text("stale")
            check = subprocess.run(cmd + ["--check"], capture_output=True)
            self.assertNotEqual(check.returncode, 0)
            self.assertEqual(path.read_text(), "stale")


if __name__ == "__main__":
    unittest.main()
