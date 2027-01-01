#!/usr/bin/env python3
"""Instrument an isolated, exact generated capture fixture; never edit Wood sources."""
import argparse
import hashlib
from pathlib import Path
import re

EXPECTED="5ce2d07d524d040046d7cd8a0212a57014271598318594b71607774996ff8247"
p=argparse.ArgumentParser()
p.add_argument("source",type=Path);p.add_argument("output",type=Path)
a=p.parse_args()
raw=a.source.read_bytes();assert hashlib.sha256(raw).hexdigest()==EXPECTED
s=raw.decode()
def unique(old,new):
    global s
    assert s.count(old)==1,old
    s=s.replace(old,new)
unique("priv struct PegBudget { remaining:u64, max_depth:u64 }",
       "priv struct PegBudget { remaining:u64, max_depth:u64, site_calls:u64=0, site_steps:u64=0, text_vectors:u64=0, text_units:u64=0, list_vectors:u64=0, list_pushes:u64=0, single_picks:u64=0 }")
unique("budget.remaining=budget.remaining-cost",
       "budget.remaining=budget.remaining-cost;budget.site_calls=budget.site_calls+1u64;budget.site_steps=budget.site_steps+cost")
unique("let units=Vec.new<u16>();for k in pos..end{units.push(input[k])}",
       "budget.text_vectors=budget.text_vectors+1u64;budget.text_units=budget.text_units+end-pos;let units=Vec.new<u16>();for k in pos..end{units.push(input[k])}")
assert s.count("let items=Vec.new<Capture>()")>10
s=s.replace("let items=Vec.new<Capture>()","budget.list_vectors=budget.list_vectors+1u64;let items=Vec.new<Capture>()")
s,n=re.subn(r"items.push\(move (next(?:[0-9]+)?\.value)\)",r"budget.list_pushes=budget.list_pushes+1u64;items.push(move \1)",s)
assert n>30
s,n=re.subn(r"let value=items.pop\(\)",r"budget.single_picks=budget.single_picks+1u64;let value=items.pop()",s)
assert n>=1
s+='''
/// Profiling counters describe executed semantic sites, not heap allocations.
@derive(Copy)
pub struct SiteProfile{
    pub accepted:bool=false
    pub calls:u64=0
    pub steps:u64=0
    pub text_vectors:u64=0
    pub text_units:u64=0
    pub list_vectors:u64=0
    pub list_pushes:u64=0
    pub single_picks:u64=0
}
pub fn profile_case(input:Vec<u16>,start:u8,capture:bool)->SiteProfile fails {RecognitionError}{
    let limits=RecognitionLimits.defaults()
    let budget=PegBudget{remaining:limits.max_steps,max_depth:limits.max_depth}
    let accepted=if capture{
        let found=if start==1u8{peg_cr1(input,0u64,1u64,mut budget)?}else if start==2u8{peg_cr2(input,0u64,1u64,mut budget)?}else{peg_cr0(input,0u64,1u64,mut budget)?}
        if found is .Some(value){value.end==input.len()}else{false}
    }else{
        let found=if start==1u8{peg_r1(input,0u64,1u64,mut budget)?}else if start==2u8{peg_r2(input,0u64,1u64,mut budget)?}else{peg_r0(input,0u64,1u64,mut budget)?}
        found==.Some(input.len())
    }
    SiteProfile{accepted,calls:budget.site_calls,steps:budget.site_steps,text_vectors:budget.text_vectors,text_units:budget.text_units,list_vectors:budget.list_vectors,list_pushes:budget.list_pushes,single_picks:budget.single_picks}
}
'''
a.output.write_text(s)
