#!/usr/bin/env python3
"""Render exact isolated keyword lookup experiment; no compile or timing."""
import argparse
import hashlib
import json
from pathlib import Path
import re

OLD_BLOCK_SHA = "3f0cb167dbfbc503f9fdea4f68bd939104a0bf889ee3efd4ea9682bcb10e3529"
HOOKS = [Path("pkg/lang/miniquery/generated_hooks.blood")] + [
    Path(f"examples/peg-wode-miniquery-{g}-generated/hooks.blood")
    for g in ["value", "values", "wrapper", "alias-exprs", "expr", "main", "full"]]
INIT = Path("tools/peg-wode-miniquery-main/reference_init.peggy")
INIT_SHA = "4d5aa863c6f5251d9b1b9ab14fb2867b665efe8169083ce8dc286b1b609c822d"
def digest(data):
    return hashlib.sha256(data).hexdigest()
def key(word):
    n = 1
    for c in word.encode("ascii"):
        n = (n << 8) | c
    return n
def keywords(repo):
    raw = (repo / INIT).read_bytes()
    assert digest(raw) == INIT_SHA
    text = raw.decode("utf-8")
    m = re.search(r'const KEYWORDS = new Set\(\[(.*?)\]\);', text, re.S)
    assert m
    words = list(dict.fromkeys(re.findall(r'"([A-Z]+)"', m[1])))
    assert len(words) == 18 and max(map(len, words)) == 7
    assert len(set(map(key, words))) == len(words)
    return words
def replacement(words):
    arms = "\n".join(f"        {key(w)}u64=>true, // {w}" for w in words)
    return """priv fn reserved_ascii_keyword(units:Vec<u16>)->bool{
    // Every upstream reserved keyword is ASCII and at most seven units.
    // A leading sentinel keeps different lengths distinct, including NUL.
    // Packing seven folded bytes plus that sentinel fits u64 without overflow.
    if units.len()<2u64||units.len()>7u64{return false}
    let key=1u64
    for unit in units{
        if unit>127u16{return false}
        let upper=if unit>=97u16&&unit<=122u16{unit-32u16}else{unit}
        key=(key<<8u64)|upper.to_u64()
    }
    // Pinned Wode KEYWORDS Set, deduplicated. Decimal packing is reproducible
    // from each adjacent ASCII word using the sentinel+bytes rule above.
    match key{
"""+arms+"""
        _=>false,
    }
}
priv fn hook_reserved(input:Vec<u16>,position:u64,labels:Vec<NamedCapture>)->bool{
    // Keep the pinned grammar's lexical shape checks exactly as before.
    if labels.len()!=1u64||labels[0].name!=[110u16,97u16,109u16,101u16]{return true}
    let .Text{units}=labels[0].value else {return true}
    reserved_ascii_keyword(units)
}"""
def test_source(words):
    literal = ",".join(json.dumps(w) for w in words)
    return f'''namespace wood.lang.miniquery

// Independent test expectation: exact pinned Wode KEYWORDS set, not packed keys.
priv fn keyword_reference(units:Vec<u16>)->bool{{
    let upper=Vec.new<u16>()
    for unit in units{{upper.push(if unit>=97u16&&unit<=122u16{{unit-32u16}}else{{unit}})}}
    for word in [{literal}]{{
        if upper==std.utf16.utf8_to_utf16(word){{return true}}
    }}
    false
}}
priv fn keyword_hook(units:Vec<u16>)->bool{{
    hook_reserved([],0u64,[NamedCapture{{name:[110u16,97u16,109u16,101u16],value:.Text{{units:units.clone()}}}}])
}}

test "reserved keyword lookup preserves every ASCII case and nearby word" {{
    for word in [{literal}]{{
        let upper=std.utf16.utf8_to_utf16(word)
        for mask in 0u64..(1u64<<upper.len()){{
            let mixed=upper.clone()
            for i in 0u64..mixed.len(){{
                if (mask&(1u64<<i))!=0u64{{mixed[i]=mixed[i]+32u16}}
            }}
            assert keyword_hook(mixed)
        }}
        for i in 0u64..upper.len(){{
            for replacement in 0u64..128u64{{
                let edited=upper.clone()
                edited[i]=replacement.to_u16()
                assert keyword_hook(edited)==keyword_reference(edited)
            }}
            let unicode=upper.clone()
            unicode[i]=55296u16
            assert !keyword_hook(unicode)
        }}
        let suffix=upper.clone();suffix.push(88u16)
        assert keyword_hook(suffix)==keyword_reference(suffix)
        let prefix=Vec.new<u16>();prefix.push(88u16)
        for unit in upper{{prefix.push(unit)}}
        assert keyword_hook(prefix)==keyword_reference(prefix)
        let truncated=upper.clone()
        let discarded:Option<u16> = try truncated.pop()
        assert discarded.is_some()
        assert keyword_hook(truncated)==keyword_reference(truncated)
    }}
    assert !keyword_hook([])
    assert !keyword_hook([0u16])
    assert !keyword_hook([78u16,85u16,76u16,76u16,0u16])
    assert !keyword_hook([78u16,85u16,76u16,76u16,65535u16])
}}

test "reserved predicate preserves malformed internal capture shape behavior" {{
    assert hook_reserved([],0u64,[])
    assert hook_reserved([],0u64,[NamedCapture{{name:[],value:.Text{{units:[]}}}}])
    assert hook_reserved([],0u64,[NamedCapture{{name:[110u16,97u16,109u16,101u16],value:.Null}}])
    assert !keyword_hook([97u16,49u16])
}}
'''
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--repo",type=Path,required=True);p.add_argument("--out",type=Path,required=True);args=p.parse_args()
    repo=args.repo.resolve();out=args.out.resolve()
    assert not out.exists(),"fresh scratch only"
    words=keywords(repo);updated={}
    for path in HOOKS:
        old=(repo/path).read_text()
        start=old.index("priv fn hook_reserved(")
        end=old.index("\n}\n",start)+2
        block=old[start:end]
        assert digest(block.encode())==OLD_BLOCK_SHA,path
        # Preserve every other byte, including all lexical hook binding code.
        updated[path]=old[:start]+replacement(words)+old[end:]
    out.mkdir(parents=True)
    for path,data in updated.items():
        dest=out/path;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(data)
    test=Path("pkg/lang/miniquery/keyword_lookup_tests.blood")
    (out/test).write_text(test_source(words))
    manifest={"source_only":True,"compiler_builds":False,"timed_samples":0,
              "upstream_initializer_sha256":digest((repo/INIT).read_bytes()),
              "old_hook_block_sha256":OLD_BLOCK_SHA,"new_hook_block_sha256":digest(replacement(words).encode()),
              "keywords":words,"unique_keywords":len(words),
              "mixed_case_controls":sum(1<<len(w) for w in words),
              "ascii_substitution_controls":128*sum(map(len,words)),
              "files":{str(path):{"before":digest((repo/path).read_bytes()),"after":digest((out/path).read_bytes())} for path in updated},
              "test_source_sha256":digest((out/test).read_bytes())}
    (out/"keyword-source-manifest.json").write_text(json.dumps(manifest,indent=2,sort_keys=True)+"\n")
    print(json.dumps(manifest,indent=2))
if __name__=="__main__": main()
