import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

import compare as tool

ROOT = Path(__file__).resolve().parents[2]
TOOLS = ROOT / "tools"


def path(directory, name):
    return TOOLS / directory / name


CLASS_CORPUS = path("peg-broader-bench", "class-corpus.json")
CLASS_RECEIPT = path("peg-broader-bench", "class-linux-x86_64.json")


class ReceiptTests(unittest.TestCase):
    def test_actual_historical_receipts(self):
        cases = [
            ("peg-bench", "baseline-linux-x86_64.json", "corpus.json", 6, False),
            ("peg-capture-bench", "baseline-linux-x86_64.json", "corpus.json", 20, True),
            ("peg-broader-bench", "class-linux-x86_64.json", "class-corpus.json", 30, True),
            ("peg-broader-bench", "delimited-linux-x86_64.json", "delimited-corpus.json", 30, True),
        ]
        for suite, rows in (("string", 70), ("logic", 50), ("boundary", 50)):
            cases.append(("peg-wode-bench", f"wode-{suite}-linux-x86_64.json", f"{suite}-corpus.json", rows, True))
        cases.append(("peg-wode-bench","wode-search-grammar-linux-x86_64.json","search-grammar-corpus.json",100,True))
        for directory, name, corpus, rows, exact in cases:
            with self.subTest(receipt=name):
                result = tool.inspect(path(directory, name), path(directory, corpus))
                self.assertEqual(len(result["rows"]), rows)
                self.assertIs(result["exact_preflight_recorded"], exact)
        for runtime in ("node", "bun"):
            fresh = tool.inspect(path("peg-query-browser", f"{runtime}-linux-x86_64.json"), CLASS_CORPUS)
            self.assertTrue(fresh["exact_preflight_recorded"])
            self.assertEqual({r["engine"] for r in fresh["rows"]}, {runtime + "/wasm-host-fresh"})
            for order in ("forward", "reverse"):
                result = tool.inspect(path("peg-query-workspace", f"{runtime}-{order}.json"), CLASS_CORPUS)
                self.assertFalse(result["exact_preflight_recorded"])
                self.assertEqual({r["engine"] for r in result["rows"]}, {runtime + "/wasm-host-fresh", runtime + "/wasm-host-workspace"})
                with self.assertRaisesRegex(tool.Invalid, "exact preflight"):
                    tool.compare(result, result)

    def test_exact_same_identity_comparison(self):
        a = tool.inspect(CLASS_RECEIPT, CLASS_CORPUS, path("peg-class", "capture.peggy"))
        compared = tool.compare(a, a)
        self.assertEqual(len(compared["rows"]), 30)
        for row in compared["rows"]:
            self.assertEqual(row["left"], row["right"])
            self.assertEqual(len(row["left"]["ns_per_input_samples"]), 7)
        self.assertEqual({row["engine"] for row in compared["rows"]}, {
            "native", "node/peggy", "node/wasm-kernel", "bun/peggy", "bun/wasm-kernel"})

    def test_scope_and_versions_not_interchangeable(self):
        kernel = tool.inspect(CLASS_RECEIPT, CLASS_CORPUS)
        node = tool.inspect(path("peg-query-browser", "node-linux-x86_64.json"), CLASS_CORPUS)
        bun = tool.inspect(path("peg-query-browser", "bun-linux-x86_64.json"), CLASS_CORPUS)
        with self.assertRaisesRegex(tool.Invalid, "comparison scope"):
            tool.compare(kernel, node)
        with self.assertRaisesRegex(tool.Invalid, "runtime_versions"):
            tool.compare(node, bun)
        old = tool.inspect(path("peg-bench", "baseline-linux-x86_64.json"), path("peg-bench", "corpus.json"))
        with self.assertRaisesRegex(tool.Invalid, "exact preflight"):
            tool.compare(old, old)

    def test_real_receipt_mutations_fail_closed(self):
        original, _ = tool.read(CLASS_RECEIPT)
        def rejected(mutator, label):
            altered = copy.deepcopy(original)
            mutator(altered)
            with tempfile.TemporaryDirectory() as td:
                receipt = Path(td) / "receipt.json"
                receipt.write_text(json.dumps(altered))
                with self.assertRaisesRegex(tool.Invalid, label):
                    tool.inspect(receipt, CLASS_CORPUS)
        rejected(lambda x: x.update(corpus_sha256="f" * 64), "corpus hash")
        rejected(lambda x: x.update(generated_source_sha256="not-a-hash"), "invalid generated_source")
        rejected(lambda x: x["checksum_per_round"].__setitem__(0, 0), "checksum")
        rejected(lambda x: x["corpus_counts"].__setitem__(0, 1), "corpus counts")
        rejected(lambda x: x["passes"][0]["node"]["js"].update(exact_capture_preflight=False), "exact preflight")
        rejected(lambda x: x["passes"][1]["node"]["wasm"]["runtime"].update(node="0.0.0"), "runtime version")
        rejected(lambda x: x["passes"][0]["native"]["samples"].pop(), "sample coverage")
        rejected(lambda x: x["passes"][0]["native"]["samples"][0].update(elapsed_ns=0), "sample elapsed")
        rejected(lambda x: x["passes"][0]["native"]["summary"]["mixed"].update(ns_per_input_p50=1), "inconsistent summary")

    def test_compare_rejects_valid_different_pins(self):
        a = tool.inspect(CLASS_RECEIPT, CLASS_CORPUS)
        raw, _ = tool.read(CLASS_RECEIPT)
        raw["generated_source_sha256"] = "a" * 64
        with tempfile.TemporaryDirectory() as td:
            receipt = Path(td) / "receipt.json"
            receipt.write_text(json.dumps(raw))
            b = tool.inspect(receipt, CLASS_CORPUS)
            with self.assertRaisesRegex(tool.Invalid, "comparison hashes"):
                tool.compare(a, b)
        with self.assertRaisesRegex(tool.Invalid, "grammar_sha256"):
            tool.inspect(CLASS_RECEIPT, CLASS_CORPUS, path("peg-delimited", "capture.peggy"))

    def test_reject_duplicate_json_and_invalid_corpus_capture(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "duplicate.json"
            p.write_text('{"hash":"a","hash":"b"}')
            with self.assertRaisesRegex(tool.Invalid, "duplicate JSON key"):
                tool.read(p)
            corpus, _ = tool.read(CLASS_CORPUS)
            accepted = next(c for c in corpus["cases"] if c["accepted"])
            accepted["value"] = {"kind": "text", "units": [65536]}
            p.write_text(json.dumps(corpus))
            r, _ = tool.read(CLASS_RECEIPT)
            r["corpus_sha256"] = hashlib.sha256(p.read_bytes()).hexdigest()
            receipt = Path(td) / "receipt.json"
            receipt.write_text(json.dumps(r))
            with self.assertRaisesRegex(tool.Invalid, "invalid UTF16 unit"):
                tool.inspect(receipt, p)

    def test_miniquery_value_exact_corpus_contract(self):
        corpus, digest = tool.read(path("peg-wode-bench","miniquery-value-corpus.json"))
        self.assertEqual(digest,"8d3fb32b0a426767cdd585e4cbb3d21f10482a40e9cdaa0402eeeb2fdbfc86b3")
        receipt={"suite":"wode-miniquery-value","start_rule_counts":[
            {"start":"Value","accepted":170,"rejected":83},
            {"start":"ref","accepted":31,"rejected":83},
            {"start":"name","accepted":26,"rejected":88}]}
        _, counts, sums=tool.corpus_groups(corpus,"kernel-wode",receipt)
        self.assertEqual(list(counts),["mixed","accepted_only","rejected_only","short_base","long_base","value_start","ref_start","name_start"])
        self.assertEqual(list(counts.values()),[481,227,254,424,57,253,114,114])
        self.assertEqual(list(sums.values()),[10451982,10444108,7874,5603884,4848098,10411897,26298,13787])
        receipt["start_rule_counts"][0]["accepted"]+=1
        with self.assertRaisesRegex(tool.Invalid,"start rule inventory"):
            tool.corpus_groups(corpus,"kernel-wode",receipt)

    def test_miniquery_main_exact_corpus_contract(self):
        corpus,digest=tool.read(path("peg-wode-bench","miniquery-main-corpus.json"))
        self.assertEqual(digest,"6fa80e4a863950882d18c3ec2b8d2ff0d34cdef559a5e71e54d2d4b103aaed36")
        receipt={"suite":"wode-miniquery-main","start_rule_counts":[{"start":"Main","accepted":242,"rejected":41}],
                 "benchmark_only_extension_count":18,"upstream_goldens":corpus["upstreamGoldens"],
                 "admitted_corpus_sha256":corpus["admittedCorpusSha256"]}
        _,counts,sums=tool.corpus_groups(corpus,"kernel-wode",receipt)
        self.assertEqual(list(counts),["mixed","accepted_only","rejected_only","short_base","long_base","upstream_goldens",
                                      "realistic_main","long_accepted","late_rejected"])
        self.assertEqual(list(counts.values()),[283,242,41,94,189,48,6,6,6])
        self.assertEqual(list(sums.values()),[5563966,5562695,1271,1623249,3940717,1093082,318186,3690214,186])
        bad=copy.deepcopy(receipt);bad["benchmark_only_extension_count"]=17
        with self.assertRaisesRegex(tool.Invalid,"extension count"):
            tool.corpus_groups(corpus,"kernel-wode",bad)
        bad=copy.deepcopy(receipt);bad["admitted_corpus_sha256"]="f"*64
        with self.assertRaisesRegex(tool.Invalid,"admitted corpus digest"):
            tool.corpus_groups(corpus,"kernel-wode",bad)
        bad=copy.deepcopy(corpus);bad["cases"][-1]["benchmarkGroup"]="long_accepted"
        with self.assertRaisesRegex(tool.Invalid,"long_accepted count"):
            tool.corpus_groups(bad,"kernel-wode",receipt)

    def test_wode_origin_and_bindings(self):
        for suite in ("string", "logic", "boundary", "search-grammar"):
            d = "peg-wode-" + suite
            r = tool.inspect(path("peg-wode-bench", f"wode-{suite}-linux-x86_64.json"),
                             path("peg-wode-bench", f"{suite}-corpus.json"), path(d, "capture.peggy"), path(d, "bindings.json"))
            self.assertEqual(r["identity"]["origin"]["commit"], "52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d")


if __name__ == "__main__":
    unittest.main()
