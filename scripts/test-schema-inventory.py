#!/usr/bin/env python3
"""Independent regression checks for schema inventory tooling."""
import ast
import copy
import importlib.util
from pathlib import Path
import tempfile
import sys

sys.dont_write_bytecode = True
import unittest

SPEC = importlib.util.spec_from_file_location("schema_inventory", Path(__file__).with_name("schema-inventory.py"))
inv = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(inv)


class InventoryTests(unittest.TestCase):
    def setUp(self):
        self.family = "openai-chat"
        original = inv.read_inventory(inv.DIRECTORY, self.family)
        self.data = copy.deepcopy(original)
        self.ledger = inv.read(inv.DIRECTORY / (self.family + ".coverage.json"))

    def validate(self):
        return inv.check_coverage(self.data, self.family, self.ledger, inv.ROOT)

    def test_ast_fields_alias_and_union_are_not_runtime_introspection(self):
        tree = ast.parse("""
class Request(TypedDict, total=False):
    name: Required[str]
    optional: Optional[str]
    schema_: Annotated[dict, PropertyInfo(alias="schema")]
    kind: Literal["known", "future"]
class Response(BaseModel):
    value: Optional[str] = None
    schema_: dict = FieldInfo(alias="schema")
Alias: TypeAlias = Annotated[Union[Request, Response], PropertyInfo(discriminator="kind")]
""")
        request, response, alias = inv.declarations(tree, "sample.py")
        self.assertEqual([f["required"] for f in request["fields"]], [True, False, False, False])
        self.assertEqual(request["fields"][2]["wire_name"], "schema")
        self.assertEqual(request["fields"][3]["variants"], ['literal:"known"', 'literal:"future"'])
        self.assertEqual([f["required"] for f in response["fields"]], [False, True])
        self.assertEqual(alias["variants"], ["union:Request", "union:Response"])

    def test_actual_inventory_and_partial_wire_claim_do_not_imply_typed_coverage(self):
        report = self.validate()
        self.assertGreaterEqual(report["declarations"]["decode"]["partial"], 3)
        self.assertGreater(report["fields"]["typed_read"]["unassessed"], 0)
        self.assertGreater(report["variants"]["typed_read"]["unassessed"], 0)
        # Verify inference independently of real typed coverage growth. A wire-only
        # ledger keeps every non-typed claim, including the partial decode claims,
        # but must never cause the checker to infer typed read or construction.
        wire_only = copy.deepcopy(self.ledger)
        wire_only["entries"] = {
            ident: remaining
            for ident, claims in wire_only["entries"].items()
            if (remaining := {
                dimension: claim for dimension, claim in claims.items()
                if dimension not in {"typed_construct", "typed_read"}
            })
        }
        wire_report = inv.check_coverage(self.data, self.family, wire_only, inv.ROOT)
        self.assertEqual(wire_report["declarations"]["decode"], report["declarations"]["decode"])
        for kind in ("declarations", "fields", "variants"):
            for dimension in ("typed_construct", "typed_read"):
                self.assertEqual(wire_report[kind][dimension]["implemented"], 0)
                self.assertEqual(wire_report[kind][dimension]["partial"], 0)

    def test_stale_revision_and_mutation_rejected(self):
        self.ledger["revision"] = "0" * 40
        with self.assertRaisesRegex(ValueError, "stale"):
            self.validate()
        self.ledger["revision"] = self.data["source"]["revision"]
        self.data["types"].pop()
        with self.assertRaisesRegex(ValueError, "stale"):
            self.validate()

    def test_unknown_target_dimension_and_evidence_missing_are_rejected(self):
        self.ledger["entries"]["invented"] = {"typed_read": {"status": "missing", "reason": "no"}}
        with self.assertRaisesRegex(ValueError, "unknown or stale target"):
            self.validate()
        del self.ledger["entries"]["invented"]
        ident = next(iter(self.ledger["entries"]))
        self.ledger["entries"][ident]["typed_everything"] = {"status": "missing", "reason": "no"}
        with self.assertRaisesRegex(ValueError, "unknown dimension"):
            self.validate()
        del self.ledger["entries"][ident]["typed_everything"]
        self.ledger["entries"][ident]["typed_construct"] = {"status": "implemented", "reason": "unproved"}
        with self.assertRaisesRegex(ValueError, "positive claim needs evidence"):
            self.validate()
        self.ledger["entries"][ident]["typed_construct"]["evidence"] = [
            "pkg/api/openai/chat.blood#nonexistent_symbol"]
        with self.assertRaisesRegex(ValueError, "missing evidence marker"):
            self.validate()

    def test_duplicate_keys_and_shard_tampering_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            outputs = inv.inventory_files(self.data)
            for path, content in outputs.items():
                (root / path).write_text(content)
            self.assertEqual(inv.read_inventory(root, self.family), self.data)
            shard = next(path for path in outputs if ".types-" in path)
            with (root / shard).open("a") as f:
                f.write(" ")
            with self.assertRaisesRegex(ValueError, "shard hash mismatch"):
                inv.read_inventory(root, self.family)
            (root / "duplicate.json").write_text('{"one":1,"one":2}')
            with self.assertRaisesRegex(ValueError, "duplicate JSON key"):
                inv.read(root / "duplicate.json")

    def test_endpoint_inventory_counts_and_stale_revision(self):
        self.assertEqual(inv.check_endpoints(inv.DIRECTORY), {"openai-chat":6,"openai-responses":7,"anthropic-messages":8})
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for family in inv.PROFILES:
                (root / (family + ".json")).write_text((inv.DIRECTORY / (family + ".json")).read_text())
            data = inv.read(inv.DIRECTORY / "endpoints.json")
            data["families"]["openai-chat"]["endpoints"].append(data["families"]["openai-chat"]["endpoints"][0])
            (root / "endpoints.json").write_text(inv.dump(data))
            with self.assertRaisesRegex(ValueError, "duplicate/invalid endpoint"):
                inv.check_endpoints(root)
            data["families"]["openai-chat"]["endpoints"].pop()
            data["families"]["openai-chat"]["revision"] = "main"
            (root / "endpoints.json").write_text(inv.dump(data))
            with self.assertRaisesRegex(ValueError, "endpoint provenance differs"):
                inv.check_endpoints(root)

    def test_inventory_diff_is_exact_and_does_not_propagate_coverage(self):
        before = self.data
        after = copy.deepcopy(before)
        after["source"]["revision"] = "a" * 40
        typ = next(t for t in after["types"] if t["id"].endswith("#CompletionCreateParamsBase"))
        base = typ["id"]
        f = next(f for f in typ["fields"] if f["wire_name"] == "model")
        f["annotation"] = "str"
        f["variants"].append('literal:"future-model"')
        removed = typ["fields"].pop(next(i for i, x in enumerate(typ["fields"]) if x["wire_name"] == "seed"))
        typ["fields"].append({"name": "new_field", "wire_name": "new_field", "annotation": "bool",
                              "required": False, "variants": []})
        module = base.split("#")[0]
        after["modules"][module] = "b" * 64
        report = inv.compare_inventories(before, after, self.family, self.ledger)
        self.assertIn(base + ".new_field", report["added"])
        self.assertIn(base + '.model@literal:"future-model"', report["added"])
        self.assertIn(base + "." + removed["wire_name"], report["removed"])
        self.assertIn(base + ".model", [x["id"] for x in report["changed"]])
        self.assertIn(module, report["changed_modules"])
        self.assertIn(base + ".model", report["reviewed_sites_requiring_attention"])
        self.assertNotIn("entries", report)
        self.assertEqual(before["source"]["revision"], self.ledger["revision"])
        self.ledger["inventory_sha256"] = "0" * 64
        with self.assertRaisesRegex(ValueError, "stale baseline ledger"):
            inv.compare_inventories(before, after, self.family, self.ledger)

    def test_same_revision_diff_has_no_changes(self):
        report = inv.compare_inventories(self.data, copy.deepcopy(self.data), self.family, self.ledger)
        self.assertEqual(report["counts"], {"added": 0, "removed": 0, "changed": 0})
        self.assertEqual(report["changed_modules"], [])
        self.assertEqual(report["reviewed_sites_requiring_attention"], [])

    def test_source_path_and_evidence_escape_rejected(self):
        self.data["source"]["revision"] = "main"
        with self.assertRaisesRegex(ValueError, "mutable revision"):
            inv.target_ids(self.data, self.family)
        with self.assertRaisesRegex(ValueError, "missing evidence"):
            inv.evidence_exists(inv.ROOT, "../README.md#anything")


if __name__ == "__main__":
    unittest.main()
