#!/usr/bin/env python3
"""Render isolated typed public-API profile sources; never compile or time."""
import argparse,hashlib,json,shutil
from pathlib import Path
from corpus import load,sha
HERE=Path(__file__).resolve().parent
PKG=Path("pkg/lang/miniquery")
PINS={
 "generated.blood":"3c346e7c77ffe29ddbd15426241dcec892ba92dbece1af5b8ea3032c8d3d8603",
 "generated_hooks.blood":"b35407348f2fa1aba8a85cad6e7ad0fa89588112dc0b4c7846788aae053e6a6d",
 "ast_projection.blood":"188461e8852dd3e4612f0934f8477c10b44959cfc80ae81cd580f352908796aa",
 "parse_ast.blood":"23d5e329b77296fe775766fa651924ae98a98c0f747da5d9872b42ec716156f2",
 "lower_predicate.blood":"496b04d66c0143778d8b6b5579ffc6d4ecf69a3ddfa8d6c21b9649bbed3a0532",
 "ast_format.blood":"def9a1a05230c13d8309a72ff9f5ad013f7bfa1ec03c509d9649da782ae5f1d9",
 "ast_format_equal.blood":"d03cdd1d38bb555e566f5278c0d762bd0b7d80ce5ebb8bd55adf8183530ba428",
 "ast_format_number.blood":"e4ab6472ee914d0d1b75660cb31ae5da88b3f89c5774b2ad4d93e4ca364e203e",
 "ast.blood":"a0ce82eea83207a821702134c5b92889bb774d8deb412baec710c1e08c15ab66",
 "ast_lengths.blood":"830aebcc9c375770939abccde8713d49ded1b2b430f61c70a6348f98fc5199dd",
}
def arr(xs):return "["+",".join(f"{x}u16" for x in xs)+"]"
def lit(s):return json.dumps(s,ensure_ascii=False)
def cap(v):
    k=v["kind"]
    if k=="text":return ".Text{units:"+arr(v["units"])+"}"
    if k=="list":return ".List{items:["+",".join(cap(x) for x in v["items"])+"]}"
    if k=="integer":return f'.Integer{{value:{v["value"]}i64}}'
    return ".Null" if k=="null" else ".Undefined"
def chunked(name,typ,rows,size=24,visibility="priv"):
    chunks=[rows[i:i+size] for i in range(0,len(rows),size)]
    s=f"{visibility} fn {name}_groups()->u64{{{len(chunks)}u64}}\n"
    s+=f"{visibility} fn {name}(group:u64)->Vec<{typ}>{{match group{{\n"
    for i in range(len(chunks)):s+=f"    {i}u64=>{name}_{i}(),\n"
    s+="    _=>[],\n}}\n"
    for i,chunk in enumerate(chunks):s+=f"priv fn {name}_{i}()->Vec<{typ}>{{[\n"+"".join("    "+x+",\n" for x in chunk)+"]}\n"
    return s

def make_main(m):
    names=list(m["main"]["groups"])
    masks={c["index"]:sum(1<<i for i,g in enumerate(names) if c["index"] in m["main"]["groups"][g]) for c in m["main"]["cases"]}
    rows=[]
    for c in m["main"]["cases"]:
        v=(".Some("+cap(c["expected"])+")") if c["expected"] is not None else ".None"
        rows.append(f'PPMainCase{{units:{arr(c["units"])},mask:{masks[c["index"]]}u32,expected:{v},checksum:{c["checksum"]}u64}}')
    s="""namespace wood.lang.miniquery
priv struct PPMainCase { units:Vec<u16>, mask:u32, expected:Option<Capture>, checksum:u64 }
pub struct PublicProfileInput{pub units:Vec<u16>,pub accepted:bool,pub checksum:u64}
"""
    s+=chunked("pp_main_cases","PPMainCase",rows)
    s+="""
pub fn public_profile_inputs(group:u32)->Vec<PublicProfileInput>{
    let result=Vec.new<PublicProfileInput>()
    for i in 0u64..pp_main_cases_groups(){for c in pp_main_cases(i){
        if (c.mask&(1u32<<group))!=0u32{
            result.push(PublicProfileInput{units:c.units.clone(),accepted:c.expected.is_some(),checksum:c.checksum})
        }
    }}
    move result
}
pub fn public_profile_verify_main()->bool{
    for i in 0u64..pp_main_cases_groups(){for c in pp_main_cases(i){
        let raw:Result<Option<Capture>,AstParseError> =try pp_raw(c.units)
        let .Ok{value}=raw else{return false}
        let recognized:Result<bool,AstParseError> =try public_profile_recognize(c.units)
        let .Ok{value:yes}=recognized else{return false}
        if yes!=c.expected.is_some(){return false}
        let typed:Result<wood.lang.miniquery.ast.Expr,AstParseError> =try parse_ast_units(c.units,AstLimits.defaults())
        match c.expected{
            .None=>{
                if value.is_some()||!(typed is .Err{error:.NoMatch})||c.checksum!=31u64{return false}
            },
            .Some(expected)=>{
                let .Some(actual)=value else{return false}
                if !pp_same_capture(actual,expected)||pp_capture(actual)!=c.checksum{return false}
                let .Ok{value:ast}=typed else{return false}
                if public_profile_typed_checksum(ast)!=c.checksum{return false}
                // Expected AST projected from independently pinned exact
                // capture, not a second parse of the same input.
                let expected_ast:Result<wood.lang.miniquery.ast.Expr,AstParseError> =try ast_project_expr(expected,0u64)
                let .Ok{value:projected}=expected_ast else{return false}
                let remaining=1048576u64
                let equal:Result<bool,AstFormatError> =try ast_format_equal(ast,projected,0u64,mut remaining)
                if !(equal is .Ok{value:true}){return false}
            },
        }
    }}
    true
}
"""
    return s

def make_other(m):
    s="""namespace wood.examples.miniquery_public_profile
priv struct PPPredicateCase {source:str,canonical:str,outcomes:str}
priv struct PPFormatterCase {units:Vec<u16>,expected:Vec<u16>,status:u8}
"""
    s+=chunked("pp_predicates","PPPredicateCase",[
         f'PPPredicateCase{{source:{lit(x["source"])},canonical:{lit(x["legacy_canonical"])},outcomes:{lit(x["outcomes"])}}}'
         for x in m["predicates"]["cases"]])
    s+=chunked("pp_formatter","PPFormatterCase",[
         f'PPFormatterCase{{units:{arr(x["units"])},expected:{arr(x["expected"])},status:{0 if x["status"]=="Exact" else 1}u8}}'
         for x in m["formatter"]["source_cases"]])
    for label,x in [("pp_rows",m["predicates"]["rows"]),("pp_unsupported",m["predicates"]["valid_but_lowering_unsupported"]),("pp_invalid",m["predicates"]["syntax_rejected"])]:
        s+=f"priv fn {label}()->Vec<str>{{["+",\n".join(lit(v) for v in x)+"]}\n"
    return s
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--repo",type=Path,required=True);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    repo=a.repo.resolve();out=a.out.resolve();assert not out.exists(),"fresh scratch only"
    m=load(repo)
    for name,digest in PINS.items():assert sha(repo/PKG/name)==digest,f"code pin drift {name}"
    out.mkdir(parents=True)
    (out/"workspace.blood").write_text('Workspace { members:["pkg/**","examples/*"], toolchain:"0.0.30" }\n')
    for path in ("pkg/lang/miniquery","pkg/query/expr","pkg/query/eval","pkg/query/doc","pkg/json"):
        shutil.copytree(repo/path,out/path)
    (out/PKG/"public_profile_bridge.blood").write_text((HERE/"profile_bridge.blood.in").read_text())
    (out/PKG/"public_profile_expected.blood").write_text(make_main(m))
    app=out/"examples/miniquery-public-profile";app.mkdir(parents=True)
    (app/"package.blood").write_text('''Package {
 name:"wood.examples.miniquery_public_profile"
 version:"0.1.0"
 src:"."
 caps:[.Clock,.Stdio,.Env]
 test_caps:[]
 deps:[Dep{name:"wood.lang.miniquery",caps:[]},Dep{name:"wood.query.expr",caps:[]},Dep{name:"wood.query.eval",caps:[]}]
}
''')
    (app/"cases.blood").write_text(make_other(m))
    (app/"main.blood").write_text((HERE/"profile_main.blood.in").read_text())
    source_hashes={str(x.relative_to(out)):sha(x) for x in sorted(out.rglob("*.blood"))}
    manifest={"source_only":True,"compiler_builds":False,"timed_samples":0,"pinned_fixtures":m["fixture_sha256"],
        "pinned_parser_sources":PINS,"groups":{k:len(v) for k,v in m["main"]["groups"].items()},
        "source_sha256":source_hashes}
    (out/"profile-manifest.json").write_text(json.dumps(manifest,indent=2,sort_keys=True)+"\n")
    print(json.dumps({"out":str(out),"generated_sources":len(source_hashes),"compiler_builds":False,"timed_samples":0}))
if __name__=="__main__":main()
