
/// Profiling only: identical corpus/start names, compare no-value vs full
/// capture construction/ownership disposal vs capture+checksum in native.
pub fn profile(rounds:u32,mode:u32,accepted_only:u32)->u64{
    if mode==2u32{return run(rounds,accepted_only)}
    let selected=Vec.new<InputCase>()
    for c in cases(){if accepted_only==0u32||c.accepted{selected.push(c.clone())}}
    let sum=0u64
    let limits=wood.examples.peg_capture_generated.RecognitionLimits.defaults()
    for _ in 0u32..rounds{
        for c in selected{
            let yes=if mode==0u32{
                let result:Result<bool,wood.examples.peg_capture_generated.RecognitionError> = try wood.examples.peg_capture_generated.recognize_with(c.units,start_name(c.start),limits)
                let .Ok{value}=result else {return 18446744073709551615u64}
                value
            }else{
                let result:Result<Option<wood.examples.peg_capture_generated.Capture>,wood.examples.peg_capture_generated.RecognitionError> = try wood.examples.peg_capture_generated.parse_capture_with(c.units,start_name(c.start),limits)
                let .Ok{value}=result else {return 18446744073709551615u64}
                value.is_some()
            }
            if yes!=c.accepted{return 18446744073709551615u64}
            if yes{sum=sum+1u64}
        }
    }
    sum
}
