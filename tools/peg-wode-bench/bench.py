#!/usr/bin/env python3
"""Pinned Wode rule-family exact normalized capture benchmarks; previous baselines untouched."""
import argparse
from datetime import datetime, timezone
import gzip
import hashlib
import importlib.util
import json
import math
import os
from pathlib import Path
import shutil
import statistics
import tempfile

ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("peg_bench_helpers",ROOT/"tools/peg-bench/bench.py")
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
run,sha,package,measured_process,host_info=base.run,base.sha,base.package,base.measured_process,base.host_info
SUITES={"wode-string":(475,283,"d47f8aa90ef20af17db201df2c75184b55617e1f2e228541aff724949592a6c0"),
        "wode-logic":(184,57,"4e72206060306f876402a0a137fd5649d97c1135074d8fef6fd346473bb440b0"),
        "wode-boundary":(216,94,"6109804a7d5a858d800a1bbbdd5ce6066d2d1483fa819305e7557b732661c034")}
BASELINE="c70c35a542c1967ff33cc2b97375acc60fe3a186"
# Opt-in only: preserve the existing three-suite default and historical receipts.
SEARCH_SUITE="wode-search-full"
SUITES[SEARCH_SUITE]=(607,454,"66ee44533bbe2cd28c9b20698d885f094ffae3d1fcf42584302b519b034a4b26")
SEARCH_SCOPE="exact normalized Wode Search boolean/keyword subset capture; same structural checksum; rejected JS exceptions vs Blood None; ComparisonExpr reduced to KeywordExpr; no full MiniQuery parity"
SEARCH_PINS={
    "tools/peg-wode-search-full/capture.peggy":"276b908caf81d5cb0b334cad71a1a99ade464d5e60214b813c7d00219bbbcb28",
    "tools/peg-wode-search-full/reference_init.peggy":"d2c9180bc6300894dc5f40d83ee7a9c1fc86efe397eb6800974f69edbf91d657",
    "tools/peg-wode-search-full/bindings.json":"62e9d33fb1b9ba13ca43456d0a4b4894dc00f007584d30c415f71d4925ba5763",
    "tools/peg-wode-search-full/origin.json":"c383f652a85a0e3b123934891509e301d9c43621ce1a57cbc00dcbda1e0b8a86",
    "tools/peg-wode-search-full/wode-test-cases.json":"d8204864d274467ff16bc5e0a011f59e5d17dd2d509e560e8313928562ceeba1",
    "tools/peg-wode-search-full/oracle.cjs":"08d65e6301cabf7d386155fd5e51211b980b65573428ba233ac52c10347d1b3c",
    "examples/peg-wode-search-full-generated/generated.blood":"66ee44533bbe2cd28c9b20698d885f094ffae3d1fcf42584302b519b034a4b26",
    "examples/peg-wode-search-full-generated/expected.blood":"ec78dc118c86e6d72926b08d4e543d55779999724466be34bf2f0a2a1d498618",
    "examples/peg-wode-search-full-generated/oracle.blood":"7fa30979c72760daef54bc959b322bbef5186aa582eaac17c6fcda6c10424aa5",
    "examples/peg-wode-search-full-generated/hooks.blood":"d1c1b574d055d8ad9f0c1a5b53b7f8afc7b4911bfd2393d370ba91b4fa4a7ff0",
    "tools/peg-wode-bench/search-full-corpus.json":"510fde5dd328f5328befce72b69921cc59a40bc79bfae43fd2a1cc311c71c5a4",
}

GRAMMAR_SUITE="wode-search-grammar"
SUITES[GRAMMAR_SUITE]=(1256,1050,"2875ed7124804d4564477c15faec7b7a780072a01d10ee741a2dc76514b18c81")
GRAMMAR_SCOPE="exact normalized Wode Search full rule closure capture; same structural checksum incl IEEE f64 words; rejected JS exceptions vs Blood None; no parseSearch wrapper or wider MiniQuery dialect parity"
GRAMMAR_PINS={
    "tools/peg-wode-search-grammar/capture.peggy":"24e85f6b002abbe999b02b299317cee636a37d5f4274fe69b076983c49ac6464",
    "tools/peg-wode-search-grammar/reference_init.peggy":"f293c1efc9d1a8a48c3ca7b90a91089c8c678418d5c89a815d12eddb93813a78",
    "tools/peg-wode-search-grammar/bindings.json":"30179c605712d08b1c7f50991b901288b54b1160e053382577f9fc04f69e7ce9",
    "tools/peg-wode-search-grammar/origin.json":"db9d3289feb12194154346aff87b252fa4a6c74db78ae9b4847d4be8bf883110",
    "tools/peg-wode-search-grammar/wode-test-cases.json":"d8204864d274467ff16bc5e0a011f59e5d17dd2d509e560e8313928562ceeba1",
    "tools/peg-wode-search-grammar/full-test-cases.json":"5d8679e4024c0fae0a5a35e46130b3acc2b8880922d901e9061fd5b284a7786b",
    "tools/peg-wode-search-grammar/comparison-test-cases.json":"8b1cd99a9e4d5c632469f8ba3328f5b33276ffca053495541d4799a9f1f0ab8b",
    "tools/peg-wode-search-grammar/oracle.cjs":"89d02d502239d4eb5f192e375dcbe496d76f604ceb4dca134f2b726a01ce1437",
    "examples/peg-wode-search-grammar-generated/generated.blood":"2875ed7124804d4564477c15faec7b7a780072a01d10ee741a2dc76514b18c81",
    "examples/peg-wode-search-grammar-generated/expected.blood":"b6dc261d8f6346f91e7d96effad6f79621adf790fda8da53af27882862344a85",
    "examples/peg-wode-search-grammar-generated/oracle.blood":"5149ee9eff2669489be994349bb8dfe3be1e8f87dfbe716f248cbe7f65cc4224",
    "examples/peg-wode-search-grammar-generated/hooks.blood":"84db934d78154ee47751a98b15635e9a5faa08459e414ebff6b3ec51103e5326",
    "tools/peg-wode-bench/search-grammar-corpus.json":"aea817a131e2f0238ad82abd78f9b1002123f6e2867410bf310e7f8c023130a2",
}
GRAMMAR_ORACLE_PATH="examples/peg-wode-search-grammar-generated/oracle.blood"
GRAMMAR_ORACLE_NORMALIZED="49553972be4961c02523fa5589f76092f9683dac248a23f43bd94b9ba6d6c524"
SEARCH_SUITE_PINS={SEARCH_SUITE:SEARCH_PINS,GRAMMAR_SUITE:GRAMMAR_PINS}

# Exact MiniQuery Value/ref/name closure; no generator benchmark or
# upstream Search wrapper claim. Opt-in, historical default unchanged.
VALUE_SUITE="wode-miniquery-value"
VALUE_SCOPE="exact normalized Wode MiniQuery Value 14-rule closure capture; same structural checksum incl IEEE f64 words and bool tags; rejected JS exceptions vs Blood None; no full MiniQuery parity"
SUITES[VALUE_SUITE]=(481,227,"2f31903b34e91aedf8a7b470c0457db909e0f8c494ce5b1bd54f5195d6d28224")
VALUE_PINS={
    "tools/peg-wode-miniquery-value/capture.peggy":"5b29e1753b89afcb4d3c17ce30bf07068aab7bc336801d22a88ef2492f52b465",
    "tools/peg-wode-miniquery-value/reference_init.peggy":"63f49161face8e438689cb0166cd8787271b1d0245f50ccd2845cd93ff21d843",
    "tools/peg-wode-miniquery-value/bindings.json":"ed42da6a05e1d790a53e54732f796bdf55971a3820cc7c07293f959e6b3fd19f",
    "tools/peg-wode-miniquery-value/origin.json":"9956c560cc00c3ce38e563d98f62a5953480da76f13bb85341de24fe2486a847",
    "tools/peg-wode-miniquery-value/oracle.cjs":"b08d61f6be56c23b4275d13c20068928e223719dbf47b59776c24220599d8604",
    "examples/peg-wode-miniquery-value-generated/generated.blood":"2f31903b34e91aedf8a7b470c0457db909e0f8c494ce5b1bd54f5195d6d28224",
    "examples/peg-wode-miniquery-value-generated/expected.blood":"d1412765f2e3d06a89c45723deb9c0345e664831dd36bdb48d83327f3b61a46e",
    "examples/peg-wode-miniquery-value-generated/hooks.blood":"77605b5f7994fc4e0b33d9db4b1fb9a76a1b574ffc016636ebe180aa38b1cf44",
    "examples/peg-wode-miniquery-value-generated/oracle.blood":"52391997a7fb5ac97494e2ee77e676ac6df8955d23ccaddada8da1d088f8b41a",
    "examples/peg-wode-miniquery-value-generated/package.blood":"10200e970b225cd1cad09f79891b8710d6785a5010ea16679d33302e3a84ac67",
    "examples/peg-wode-miniquery-value-generated/oracle_tests.blood":"5460c0258831395a3dc27103f2fac0f3d1f2503a76ee762f82fc5b9827a5ee14",
    "tools/peg-wode-bench/miniquery-value-corpus.json":"8d3fb32b0a426767cdd585e4cbb3d21f10482a40e9cdaa0402eeeb2fdbfc86b3",
}


# Exact default Main closure. Only the benchmark extension inputs are new.
MAIN_SUITE="wode-miniquery-main"
MAIN_SCOPE="exact normalized Wode MiniQuery Main 45-rule closure capture; same structural checksum incl IEEE f64 words and missing CASE else; rejected JS exceptions vs Blood None; no full 53-rule grammar or production typed AST timing"
SUITES[MAIN_SUITE]=(283,242,"903fbbe4817b8cb482f4977caea57b46249db1895127b57e9914eacfca86c037")
MAIN_PINS={
    "tools/peg-wode-miniquery-main/capture.peggy":"278babe271262218ab43b8af98f89db77285fe09179163b75de6e6774e4e37ff",
    "tools/peg-wode-miniquery-main/reference_init.peggy":"4d5aa863c6f5251d9b1b9ab14fb2867b665efe8169083ce8dc286b1b609c822d",
    "tools/peg-wode-miniquery-main/bindings.json":"cf0c110af482ea7faaba45c0d145f706ccc088a61d66eb3a2f1005956f14dae4",
    "tools/peg-wode-miniquery-main/origin.json":"da80c0e018601d191c35a25169d00a93062e03c66e2eec6448a33acf12c976be",
    "tools/peg-wode-miniquery-main/corpus.json":"13b5f034ca0fedbff644a89d28427c4d6fb4d7d9cc44d52f1a70362999667c8f",
    "tools/peg-wode-miniquery-full/oracle.cjs":"61239ecf81e52e1231e8726d99f0bbe09378c6ced89555312cbcd34784285495",
    "tools/peg-wode-miniquery-expr/corpus.json":"9e57cd95694efb89ea5d3a7196af5e7f2a76e373e88a4682c9b280a8464bd0f0",
    "examples/peg-wode-miniquery-main-generated/generated.blood":"903fbbe4817b8cb482f4977caea57b46249db1895127b57e9914eacfca86c037",
    "examples/peg-wode-miniquery-main-generated/expected.blood":"b1cf693e671e4d28fba08a150b754534f7a55d0ca8e1b241b5500ebdd0ce328e",
    "examples/peg-wode-miniquery-main-generated/hooks.blood":"76c5957046c4574054164e7c5aca10bad26633cf554771d135d8535d2e08f735",
    "examples/peg-wode-miniquery-main-generated/oracle.blood":"901a1e9c896dda8f80bfbae89b9321b958ac3854071cf2ecb2191a51de83ba7d",
    "examples/peg-wode-miniquery-main-generated/package.blood":"0826e24026a335cf3279a57d4261d2518eee658eed2b506bd3153ca08184c6d4",
    "examples/peg-wode-miniquery-main-generated/oracle_tests.blood":"2288bf5f11ea3d691e99a588dfe661fd2398826ac4d009f23a1bb5a12004cfd7",
    "tools/peg-wode-bench/miniquery-main-corpus.json":"6fa80e4a863950882d18c3ec2b8d2ff0d34cdef559a5e71e54d2d4b103aaed36",
    "tools/peg-wode-bench/miniquery-main-oracle.cjs":"be6a42cd38a63b2b1f60d41d001acf51285e49955302fa8be0fe41527f23f2fe",
    "tools/peg-wode-bench/miniquery-main-normalize.cjs":"8e654fe04ed688409cc228975209f45a6e904133bbe49d676c2c92bda02f7a83",
}

PRECOMPILED_SUITES=(VALUE_SUITE,MAIN_SUITE)
PRETIMING_SUITES=(GRAMMAR_SUITE,*PRECOMPILED_SUITES)

def grammar_oracle_variant(path):
    # The owner reviewed exactly 20 trailing ASCII spaces (one per line)
    # in the original fixture; root integration normalizes only these.
    # Both exact digests are admissible, with no semantic/hash wildcard.
    raw=path.read_bytes()
    actual=hashlib.sha256(raw).hexdigest()
    original=GRAMMAR_PINS[GRAMMAR_ORACLE_PATH]
    if actual not in (original,GRAMMAR_ORACLE_NORMALIZED):
        raise RuntimeError("Full Search oracle source pin drift")
    normalized=b"".join(line.rstrip(b"\r\n").rstrip(b" \t")+(b"\n" if line.endswith(b"\n") else b"")
                        for line in raw.splitlines(keepends=True))
    changed=sum(a!=b for a,b in zip(raw.splitlines(),normalized.splitlines()))
    if hashlib.sha256(normalized).hexdigest()!=GRAMMAR_ORACLE_NORMALIZED or changed!=(20 if actual==original else 0):
        raise RuntimeError("Full Search oracle whitespace-equivalence mismatch")
    return {"actual_variant":"original" if actual==original else "normalized",
            "original_sha256":original,"normalized_sha256":GRAMMAR_ORACLE_NORMALIZED,
            "changed_lines_original":20,"actual_sha256":actual}

NAMES=("mixed","accepted_only","rejected_only","short_base","long_base","extended_accepted","extended_rejected")
def selected_groups(ref,suite):
    base=ref["cases"][:ref.get("baseCount",len(ref["cases"]))]
    long=ref["cases"][len(base):]
    threshold=3 if suite=="wode-string" else 8
    groups=[base,[c for c in base if c["accepted"]],[c for c in base if not c["accepted"]],
            [c for c in base if len(c["units"])<=threshold],[c for c in base if len(c["units"])>threshold]]
    if long and suite not in (GRAMMAR_SUITE,MAIN_SUITE): groups.extend([[c for c in long if c["accepted"]],[c for c in long if not c["accepted"]]])
    if suite in SEARCH_SUITE_PINS:
        if suite==SEARCH_SUITE: assert not long
        else: assert len(long)==18
        golden_count=30 if suite==SEARCH_SUITE else 75
        pins=SEARCH_SUITE_PINS[suite]
        main=[c for c in base if c["start"]==0]
        goldens=ref["upstreamGoldens"]
        indices=goldens["indices"]
        assert goldens["count"]==len(indices)==len(set(indices))==golden_count
        assert goldens["fixtureSha256"]==pins[f"tools/peg-{suite}/wode-test-cases.json"]
        if suite==GRAMMAR_SUITE:
            assert goldens["fullFixtureSha256"]==pins[f"tools/peg-{suite}/full-test-cases.json"]
            assert goldens["comparisonFixtureSha256"]==pins[f"tools/peg-{suite}/comparison-test-cases.json"]
        assert goldens["sourceBlob"]=="44c78b2c41a6ee56426e8a1c1e70211a36980b4e"
        assert goldens["sourceCommit"]=="52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d"
        assert all(0<=i<len(base) and base[i]["start"]==0 and base[i]["accepted"] for i in indices)
        # This lenient Main accepts every selected public-start input;
        # avoid a duplicate main_accepted timing group.
        assert all(c["accepted"] for c in main)
        groups.extend([main,[base[i] for i in sorted(indices)]])
        if suite==GRAMMAR_SUITE:
            for category in ("realistic_main","long_accepted","late_rejected"):
                group=[c for c in long if c["benchmarkGroup"]==category]
                assert len(group)==6
                assert all(c["accepted"]==(category!="late_rejected") for c in group)
                assert all(c["start"]==0 if category=="realistic_main" else c["start"] in (17,29) for c in group)
                groups.append(group)
    if suite==MAIN_SUITE:
        assert len(long)==18 and ref["allowedStarts"]==["Main"]
        assert all(c["start"]==0 for c in base+long)
        goldens=ref["upstreamGoldens"];indices=goldens["indices"]
        assert goldens["count"]==len(indices)==len(set(indices))==48
        assert all(0<=i<len(base) and base[i]["accepted"] for i in indices)
        assert goldens["sourceCommit"]=="52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d"
        assert ref["admittedCorpusSha256"]==MAIN_PINS["tools/peg-wode-miniquery-main/corpus.json"]
        groups.append([base[i] for i in sorted(indices)])
        for category in ("realistic_main","long_accepted","late_rejected"):
            group=[c for c in long if c["benchmarkGroup"]==category]
            assert len(group)==6 and all(c["accepted"]==(category!="late_rejected") for c in group)
            groups.append(group)
    if suite==VALUE_SUITE:
        assert not long and ref["allowedStarts"]==["Value","ref","name"]
        groups.extend([[c for c in base if c["start"]==start] for start in range(3)])
    return groups


def group_names(suite,count):
    names=NAMES[:5]+("main_only","upstream_goldens") if suite in SEARCH_SUITE_PINS else NAMES
    if suite==GRAMMAR_SUITE: names+=("realistic_main","long_accepted","late_rejected")
    if suite==VALUE_SUITE: names=NAMES[:5]+("value_start","ref_start","name_start")
    if suite==MAIN_SUITE: names=NAMES[:5]+("upstream_goldens","realistic_main","long_accepted","late_rejected")
    return list(names[:count])


def checksum(v):
    k=v["kind"]
    if k=="text":return 11+len(v["units"])+sum(v["units"])
    if k=="list":return 17+len(v["items"])+sum(checksum(item) for item in v["items"])
    if k=="null":return 23
    if k=="undefined":return 29
    if k=="integer":return 37+v["value"]
    raise ValueError(k)


def summary(samples,counts,names=NAMES):
    out={}
    for mode,count in enumerate(counts):
        selected=[s for s in samples if s["mode"]==mode];assert len(selected)==7
        values=sorted(s["elapsed_ns"]/(s["rounds"]*count) for s in selected)
        out[names[mode]]={"cases_per_round":count,"samples":len(values),"ns_per_input_p50":statistics.median(values),
                         "ns_per_input_p95_nearest_rank":values[math.ceil(.95*len(values))-1],
                         "ns_per_input_min":values[0],"ns_per_input_max":values[-1],
                         "inputs_per_second_at_p50":1e9/statistics.median(values),"rounds":selected[0]["rounds"]}
    return out


def validate_inputs(suite,args,env):
    total,accepted,gen_hash=SUITES[suite]
    grammar=ROOT/f"tools/peg-{suite}/capture.peggy"
    oracle=HERE/"miniquery-main-oracle.cjs" if suite==MAIN_SUITE else ROOT/f"tools/peg-{suite}/oracle.cjs"
    corpus=HERE/f"{suite.removeprefix('wode-')}-corpus.json"
    source=ROOT/f"examples/peg-{suite}-generated/generated.blood"
    if suite in SEARCH_SUITE_PINS:
        for path,expected in SEARCH_SUITE_PINS[suite].items():
            if suite==GRAMMAR_SUITE and path==GRAMMAR_ORACLE_PATH:
                grammar_oracle_variant(ROOT/path)
                continue
            if sha(ROOT/path)!=expected:
                raise RuntimeError(f"Search benchmark source pin drift: {path}; review before executing reference")
    if suite==VALUE_SUITE:
        for path,expected in VALUE_PINS.items():
            if sha(ROOT/path)!=expected:
                raise RuntimeError(f"MiniQuery Value benchmark source pin drift: {path}")
        if not args.wode or not env.get("PEGGY_MODULE"):
            raise RuntimeError("MiniQuery Value requires --wode pinned clone and PEGGY_MODULE installed Peggy5.1.1")
    if suite==MAIN_SUITE:
        for path,expected in MAIN_PINS.items():
            if sha(ROOT/path)!=expected:
                raise RuntimeError(f"MiniQuery Main benchmark source pin drift: {path}")
        if not args.wode or not env.get("PEGGY_MODULE"):
            raise RuntimeError("MiniQuery Main requires --wode pinned clone and PEGGY_MODULE installed Peggy5.1.1")
        # Revalidate the complete 566-wrapper reference fixture, not merely
        # a projected benchmark corpus. The independent benchmark oracle
        # then verifies actual original and selected closure ASTs.
        run([args.node,ROOT/"tools/peg-wode-miniquery-full/oracle.cjs",args.wode,env["PEGGY_MODULE"],"--check","main"],ROOT,env)
    assert sha(source)==gen_hash,f"{suite} generated source drift; review baseline"
    ref=json.loads(corpus.read_text())
    oracle_args=[args.node,oracle,args.wode,env["PEGGY_MODULE"],"--corpus"] if suite in PRECOMPILED_SUITES else [args.node,oracle,"--corpus"]
    official=json.loads(run(oracle_args,ROOT,env)[0])
    assert ref==official,f"{suite} official corpus drift"
    cases=ref["cases"];base_cases=cases[:ref.get("baseCount",len(cases))]
    assert len(base_cases)==total and sum(c["accepted"] for c in base_cases)==accepted
    selected=selected_groups(ref,suite)
    totals=[sum(checksum(c["value"]) if c["accepted"] else 31 for c in group) for group in selected]
    counts=[len(group) for group in selected]
    return grammar,oracle,corpus,source,ref,cases,base_cases,selected,totals,counts


def prepare(suite,args,env,common):
    grammar,oracle,corpus,source,ref,cases,base_cases,selected,totals,counts=validate_inputs(suite,args,env)
    group_masks=[sum(1<<i for i,g in enumerate(selected) if c in g) for c in cases]
    work=Path(tempfile.mkdtemp(prefix=f"wood-{suite}-bench.",dir=args.scratch)).resolve()
    if suite in PRECOMPILED_SUITES:
        # This admitted generated closure has no generator probe dependency.
        # Keep the benchmark workspace only parser/kernel/native packages.
        (work/"workspace.blood").write_text('Workspace { members:["examples/*"], toolchain:"0.0.30" }\n')
        peg_tree=None
    else:
        (work/"workspace.blood").write_text('Workspace { members:["pkg/**","examples/*"], toolchain:"0.0.30" }\n')
        shutil.copytree(ROOT/"pkg/peg",work/"pkg/peg")
        peg_tree=hashlib.sha256()
        for path in sorted((work/"pkg/peg").rglob("*")):
            if path.is_file():
                peg_tree.update(str(path.relative_to(work/"pkg/peg")).encode()+b"\0"+sha(path).encode()+b"\0")
        shutil.copytree(ROOT/f"examples/peg-{suite}-probe",work/f"examples/peg-{suite}-probe")
    shutil.copytree(source.parent,work/f"examples/peg-{suite}-generated")
    namespace=f"wood.examples.peg_{suite.replace('-','_')}_generated"
    kernel=work/"examples/peg-broader-bench-kernel"
    package(kernel,"wood.examples.peg_broader_bench_kernel",deps=f'Dep{{name:"{namespace}",caps:[]}}',
            ffi=' ffi:Ffi{symbols:["wood_peg_broader_bench_run","wood_peg_broader_bench_verify"]}')
    def val(v):
        k=v["kind"]
        if k=="text": return ".Text{units:["+ ",".join(f"{u}u16" for u in v["units"])+"]}"
        if k=="list":return ".List{items:["+",".join(val(x) for x in v["items"])+"]}"
        if k=="integer":return f'.Integer{{value:{v["value"]}i64}}'
        return ".Null" if k=="null" else ".Undefined"
    def row(c,i):
        return "        InputCase{units:["+",".join(f"{n}u16" for n in c["units"])+f"],mask:{group_masks[i]}u32,start:{c['start']}u8,accepted:{str(c['accepted']).lower()}}},"
    rows=[row(c,i) for i,c in enumerate(cases)]
    extended="\n".join("        ExtendedCase{input:"+row(c,i).strip().rstrip(",")+",value:"+
      (f".Some({val(c['value'])})" if c['accepted'] else ".None")+"}," for i,c in enumerate(cases) if i>=len(base_cases))
    starts="\n".join(f"{i}u8=>.None," if suite in PRECOMPILED_SUITES and i==0 else
                    f"{i}u8=>.Some(["+",".join(f"{ord(u)}u16" for u in name)+"]),"
                    for i,name in enumerate(ref["allowedStarts"]))
    groups=[rows[i:i+32] for i in range(0,len(rows),32)]
    group_src="".join(f"priv fn input_group_{i}()->Vec<InputCase>{{[\n"+"\n".join(g)+"\n]}\n" for i,g in enumerate(groups))
    group_match="\n".join(f"            {i}u64=>input_group_{i}()," for i in range(len(groups)))
    kernel_source=(HERE/"kernel.blood.in").read_text()
    if suite in SEARCH_SUITE_PINS:
        old="if !@@PARSER@@.oracle_cases()||!@@PARSER@@.resource_cases(){return false}"
        assert kernel_source.count(old)==1
        kernel_source=kernel_source.replace(old,"if !@@PARSER@@.oracle_cases()||!@@PARSER@@.resource_cases()||!@@PARSER@@.trim_contract(){return false}")
    (kernel/"kernel.blood").write_text(kernel_source.replace("@@PARSER@@",namespace).replace("@@GROUPS@@",group_src)
                                      .replace("@@GROUP_COUNT@@",str(len(groups))).replace("@@GROUP_MATCH@@",group_match).replace("@@STARTS@@",starts).replace("@@EXTENDED@@",extended))
    native=work/"examples/peg-broader-bench-native"
    native_source=(HERE/"native.blood.in").read_text()
    native_caps=".Clock,.Stdio"
    if suite in PRETIMING_SUITES:
        # Verify the actual would-be timed native binary without timing it.
        native_caps+=",.Env"
        signature="needs {std.sys.Clock,std.sys.Stdio}"
        assert native_source.count(signature)==1
        native_source=native_source.replace(signature,"needs {std.sys.Clock,std.sys.Stdio,std.sys.Env}")
        guard="if !wood.examples.peg_broader_bench_kernel.verify(){return 2u8}"
        assert native_source.count(guard)==1
        native_source=native_source.replace(guard,guard+"""
    let args=std.os.args()
    if args.len()==1u64&&args[0]=="--preflight-only"{
        let totals:Vec<u64>=[@@TOTALS@@]
        for mode in [@@MODES@@]{
            if wood.examples.peg_broader_bench_kernel.run(1u32,mode)!=totals[mode.to_u64()]{return 3u8}
        }
        return 0u8
    }
    if args.len()!=0u64{return 4u8}""")
    package(native,"wood.examples.peg_broader_bench_native",deps='Dep{name:"wood.examples.peg_broader_bench_kernel",caps:[]}',caps=native_caps)
    (native/"main.blood").write_text(native_source.replace("@@TOTALS@@",",".join(f"{n}u64" for n in totals)).replace("@@MODES@@",",".join(f"{i}u32" for i in range(len(counts)))))
    if args.prepare_sources_only:
        return {"suite":suite,"work":str(work),"generated_kernel_sha256":sha(kernel/"kernel.blood"),
                "generated_native_sha256":sha(native/"main.blood"),"corpus_counts":counts,
                "checksum_per_round":totals,"blood_builds":False,"timed_samples":0}
    target=work/"target";target.mkdir()
    build=[args.blood,"--frozen","build"];generator=target/"gen"
    generation=[];gen_build=None
    if suite not in PRECOMPILED_SUITES:
        print(f"[{suite}] Building exact generator…",flush=True)
        _,gen_build=run(build+[f"wood.examples.peg_{suite.replace('-','_')}_probe.main","--release","-o",generator],work,env)
        for i in range(9):
            data,ns=run([generator],work,env,grammar.read_bytes()+b"\0"+(grammar.parent/"bindings.json").read_bytes())
            assert data==source.read_bytes(),f"{suite}: regenerated source mismatch"
            if i>=2:generation.append(ns)
    native_bin=target/"native-bench";wasm_bin=target/"bench.wasm"
    print(f"[{suite}] Building native benchmark…",flush=True)
    _,native_build=run(build+["wood.examples.peg_broader_bench_native.main","--release","-o",native_bin],work,env)
    print(f"[{suite}] Building freestanding WASM benchmark…",flush=True)
    _,wasm_build=run(build+["wood.examples.peg_broader_bench_kernel.bench_run","--release","--emit","cdylib","--target","wasm32-unknown-unknown","-o",wasm_bin],work,env)
    result={
        **common,"suite":suite,"corpus_counts":counts,"checksum_per_round":totals,
        "scope":"exact normalized Wode rule-family capture; same structural checksum; rejected JS exceptions vs Blood None; reduced dependencies for logic/boundary; no full MiniQuery parity",
        "origin":json.loads((grammar.parent/"origin.json").read_text()),"bindings_sha256":sha(grammar.parent/"bindings.json"),
        "group_names":group_names(suite,len(counts)),"input_units":{"min":min(len(c["units"]) for c in cases),"max":max(len(c["units"]) for c in cases)},
        "group_length_ranges":[[min(len(c["units"]) for c in g),max(len(c["units"]) for c in g)] for g in selected],
        "generated_source_sha256":sha(source),"corpus_sha256":sha(corpus),"grammar_sha256":sha(grammar),"oracle_source_sha256":sha(oracle),
        "expected_source_sha256":sha(source.parent/"expected.blood"),"oracle_test_source_sha256":sha(source.parent/"oracle.blood"),
        "build_wall_ns":{"generator_release":gen_build,"native_release":native_build,"wasm_release":wasm_build},
        "blood_generation_process_wall_ns":generation,
        "artifacts":{"generated_blood_bytes":source.stat().st_size,"generated_blood_gzip_bytes":len(gzip.compress(source.read_bytes(),mtime=0)),
                     "native_executable_bytes":native_bin.stat().st_size,"native_sha256":sha(native_bin),
                     "wasm_module_bytes":wasm_bin.stat().st_size,"wasm_module_gzip_bytes":len(gzip.compress(wasm_bin.read_bytes(),mtime=0)),
                     "wasm_sha256":sha(wasm_bin)},
        "passes":[]
    }
    if suite==VALUE_SUITE:
        result.update(scope=VALUE_SCOPE,
            baseline_main_commit=run(["git","rev-parse","HEAD"],ROOT,env)[0].decode().strip(),
            source_dirty=bool(run(["git","status","--porcelain"],ROOT,env)[0].strip()),
            reference_init_sha256=VALUE_PINS[f"tools/peg-{suite}/reference_init.peggy"],
            hooks_sha256=VALUE_PINS[f"examples/peg-{suite}-generated/hooks.blood"],
            generated_kernel_sha256=sha(kernel/"kernel.blood"),generated_native_sha256=sha(native/"main.blood"),
            generator_benchmark="not executed; exact previously admitted generated source hash",
            start_rule_counts=[{"start":name,"accepted":sum(c["accepted"] for c in cases if c["start"]==i),
                                "rejected":sum(not c["accepted"] for c in cases if c["start"]==i)}
                               for i,name in enumerate(ref["allowedStarts"])])
    if suite==MAIN_SUITE:
        result.update(scope=MAIN_SCOPE,
            baseline_main_commit=run(["git","rev-parse","HEAD"],ROOT,env)[0].decode().strip(),
            source_dirty=bool(run(["git","status","--porcelain"],ROOT,env)[0].strip()),
            reference_init_sha256=MAIN_PINS[f"tools/peg-{suite}/reference_init.peggy"],
            hooks_sha256=MAIN_PINS[f"examples/peg-{suite}-generated/hooks.blood"],
            admitted_corpus_sha256=ref["admittedCorpusSha256"],
            admitted_oracle_source_sha256=MAIN_PINS["tools/peg-wode-miniquery-full/oracle.cjs"],
            main_normalizer_sha256=MAIN_PINS["tools/peg-wode-bench/miniquery-main-normalize.cjs"],
            upstream_goldens=ref["upstreamGoldens"],benchmark_only_extension_count=len(cases)-len(base_cases),
            generated_kernel_sha256=sha(kernel/"kernel.blood"),generated_native_sha256=sha(native/"main.blood"),
            generator_benchmark="not executed; exact previously admitted generated source hash",
            start_rule_counts=[{"start":"Main","accepted":sum(c["accepted"] for c in base_cases),
                                "rejected":sum(not c["accepted"] for c in base_cases)}])
    if suite in SEARCH_SUITE_PINS:
        # New suite is not the historical c70c35a baseline. Record the
        # actual integrated source revision plus exact reviewed fixture pins.
        pins=SEARCH_SUITE_PINS[suite]
        result.update(scope=GRAMMAR_SCOPE if suite==GRAMMAR_SUITE else SEARCH_SCOPE,
            baseline_main_commit=run(["git","rev-parse","HEAD"],ROOT,env)[0].decode().strip(),
            source_dirty=bool(run(["git","status","--porcelain"],ROOT,env)[0].strip()),
            reference_init_sha256=pins[f"tools/peg-{suite}/reference_init.peggy"],
            hooks_sha256=pins[f"examples/peg-{suite}-generated/hooks.blood"],
            upstream_goldens_sha256=pins[f"tools/peg-{suite}/wode-test-cases.json"],
            upstream_goldens=ref["upstreamGoldens"],generated_kernel_sha256=sha(kernel/"kernel.blood"),
            peg_package_tree_sha256=peg_tree.hexdigest())
        if suite==GRAMMAR_SUITE:
            result.update(full_goldens_sha256=pins[f"tools/peg-{suite}/full-test-cases.json"],
                comparison_goldens_sha256=pins[f"tools/peg-{suite}/comparison-test-cases.json"],
                benchmark_only_extension_count=len(cases)-len(base_cases),
                generated_native_sha256=sha(native/"main.blood"),
                oracle_whitespace_variant=grammar_oracle_variant(source.parent/"oracle.blood"))
    if suite in PRETIMING_SUITES:
        # Before the requested timing window, execute exact canonical
        # and extension preflights in the *same built artifacts*.
        run([native_bin,"--preflight-only"],work,env)
        readiness={"native":{"exact_capture_and_resource_preflight":True,"timed_samples":0}}
        for host,executable in [("node",args.node)]+([("bun",args.bun)] if args.bun else []):
            for mode in ("js","wasm"):
                m=json.loads(run([executable,HERE/"host.cjs",mode,corpus,grammar,wasm_bin,"--preflight-only"],work,env)[0])
                assert m["exact_capture_preflight"] and not m["samples"]
                assert m["checksum_per_round"]==totals
                if host=="bun":assert m["runtime"].get("bun")
                readiness[f"{host}/{mode}"]={"runtime":m["runtime"].get(host),"exact_capture_preflight":True,"timed_samples":0}
        result["before_timing_preflight"]=readiness
        (work/"preflight.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
        print(f"[{suite}] READY after exact preflights: {work}/preflight.json",flush=True)
    return {"suite":suite,"work":work,"native":native_bin,"wasm":wasm_bin,"corpus":corpus,"grammar":grammar,"result":result}


def measure(state,args,env,order):
    result=state["result"]
    pass_={"measured_at_utc":datetime.now(timezone.utc).isoformat(),"order":order}
    assert sha(state["wasm"])==result["artifacts"]["wasm_sha256"] and sha(state["native"])==result["artifacts"]["native_sha256"]
    for target in order:
        print(f"[{state['suite']}] Measuring {target}…",flush=True)
        if target=="native":
            raw,peak=measured_process([state["native"]],state["work"],env)
            samples=[json.loads(line) for line in raw.decode().splitlines()]
            pass_["native"]={"exact_capture_and_resource_preflight":True,"samples":samples,
                             "summary":summary(samples,result["corpus_counts"],result["group_names"]),"peak_rss_kib_sampled":peak}
        else:
            host,mode=target.split("/")
            executable=args.node if host=="node" else args.bun
            raw,peak=measured_process([executable,HERE/"host.cjs",mode,state["corpus"],state["grammar"],state["wasm"]],state["work"],env)
            m=json.loads(raw)
            assert m["exact_capture_preflight"] and m["checksum_per_round"]==result["checksum_per_round"]
            if host=="bun":assert m["runtime"].get("bun")
            m["summary"]=summary(m["samples"],result["corpus_counts"],result["group_names"]);m["peak_rss_kib_sampled"]=peak
            pass_.setdefault(host,{})[mode]=m
    result["passes"].append(pass_)
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/f"{state['suite']}-linux-x86_64.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--scratch",type=Path);p.add_argument("--output",type=Path)
    p.add_argument("--blood",default=os.environ.get("BLOOD_BIN","blood"));p.add_argument("--node",default="node")
    p.add_argument("--bun",help="official installed executable; optional independently measured Bun")
    p.add_argument("--wode",type=Path,help="pinned Wode checkout required by exact MiniQuery oracles")
    p.add_argument("--suite",choices=[*SUITES,"all"],default="all")
    p.add_argument("--pause-file",type=Path,help="wait after builds for an external quiet timing window")
    p.add_argument("--verify-inputs",action="store_true",help="verify pinned corpus and JS normalization only; no Blood builds/timing")
    p.add_argument("--prepare-sources-only",action="store_true",help="render isolated MiniQuery benchmark source, no compiler or timing")
    args=p.parse_args()
    env=os.environ.copy()
    if args.verify_inputs:
        if args.suite=="all":
            p.error("--verify-inputs requires an explicit suite")
        grammar,oracle,corpus,source,ref,cases,base,selected,totals,counts=validate_inputs(args.suite,args,env)
        runtimes={}
        for name,executable in [("node",args.node)]+([("bun",args.bun)] if args.bun else []):
            host=json.loads(run([executable,HERE/"host.cjs","js",corpus,grammar,"--preflight-only"],ROOT,env)[0])
            assert host["exact_capture_preflight"] and not host["samples"]
            assert host["checksum_per_round"]==totals
            if name=="bun": assert host["runtime"].get("bun")
            runtimes[name]=host["runtime"].get(name)
        print(json.dumps({"suite":args.suite,"group_names":group_names(args.suite,len(counts)),
                          "corpus_counts":counts,"checksum_per_round":totals,"exact_js_preflight":True,
                          "blood_builds":False,"timed_samples":0,"verified_runtimes":runtimes}))
        return
    if args.prepare_sources_only:
        if args.suite not in PRECOMPILED_SUITES or args.scratch is None:
            p.error("--prepare-sources-only requires explicit MiniQuery suite and --scratch")
        args.scratch.mkdir(parents=True,exist_ok=True)
        print(json.dumps(prepare(args.suite,args,env,{})))
        return
    if args.suite in PRECOMPILED_SUITES:
        if args.pause_file is None:
            p.error("MiniQuery requires --pause-file for preflight-before-timing coordination")
        if args.pause_file.exists():
            p.error("MiniQuery pause file must not already exist")
        if args.output and (args.output/f"{args.suite}-linux-x86_64.json").exists():
            p.error("MiniQuery receipt already exists; preserve prior measurements")
    if args.scratch is None or args.output is None:
        p.error("--scratch and --output are required for timed benchmarks")
    args.scratch.mkdir(parents=True,exist_ok=True)
    env.update({"BLOOD_TOOLCHAIN":"local","BLOOD_NO_VERDICT_CACHE":"1","BLOOD_JOBS":env.get("BLOOD_JOBS","2")})
    version=run([args.blood,"--version"],ROOT,env)[0].decode().strip();assert version.startswith("blood 0.0.30 "),version
    compiler={}
    for tool in ["clang","wasm-ld"]:
        try:compiler[tool]=run([tool,"--version"],ROOT,env)[0].decode().splitlines()[0]
        except (OSError,RuntimeError):compiler[tool]=None
    common={"baseline_main_commit":BASELINE,"host":host_info(),"blood":version,"compiler":compiler,"blood_jobs":env["BLOOD_JOBS"],
            "recognizer_generator_sha256":sha(ROOT/"pkg/peg/generate.blood"),"capture_generator_sha256":sha(ROOT/"pkg/peg/capture.blood"),
            "class_generator_sha256":sha(ROOT/"pkg/peg/generate_class.blood"),"delimited_generator_sha256":sha(ROOT/"pkg/peg/generate_delimited.blood"),
            "checker_sha256":sha(ROOT/"pkg/peg/check.blood"),"kernel_template_sha256":sha(HERE/"kernel.blood.in"),
            "native_template_sha256":sha(HERE/"native.blood.in"),"host_script_sha256":sha(HERE/"host.cjs"),
            "build_flags":{"native":["--frozen","--release"],"wasm":["--frozen","--release","--emit","cdylib","--target","wasm32-unknown-unknown"]},
            "samples_per_group":7,"warmup_batches":2,"calibration_consecutive_probes":2,"calibration_target_ns":100000000,
            "bun_requested":bool(args.bun)}
    states=[prepare(s,args,env,common) for s in SUITES if args.suite==s or (args.suite=="all" and s not in SEARCH_SUITE_PINS and s not in PRECOMPILED_SUITES)]
    print("ALL_BUILDS_READY",flush=True)
    if args.pause_file:
        import time
        while not args.pause_file.exists():time.sleep(1)
    order=["native","node/js","node/wasm"]+(["bun/js","bun/wasm"] if args.bun else [])
    for state in states:measure(state,args,env,order)
    # Counterbalance corpus and engine order using the same binaries.
    for state in reversed(states):measure(state,args,env,list(reversed(order)))
    for state in states:print(f"[{state['suite']}] receipt and retained artifacts: {args.output}; {state['work']}")

if __name__=="__main__":
    main()
