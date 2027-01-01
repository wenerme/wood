
pub fn profile_sites(capture:bool,accepted_only:bool)->Option<wood.examples.peg_capture_generated.SiteProfile>{
    let aggregate=wood.examples.peg_capture_generated.SiteProfile{}
    for c in cases(){
        if accepted_only&&!c.accepted{continue}
        let r:Result<wood.examples.peg_capture_generated.SiteProfile,wood.examples.peg_capture_generated.RecognitionError> = try wood.examples.peg_capture_generated.profile_case(c.units,c.start,capture)
        let .Ok{value}=r else {return .None}
        if value.accepted!=c.accepted{return .None}
        aggregate.calls=aggregate.calls+value.calls
        aggregate.steps=aggregate.steps+value.steps
        aggregate.text_vectors=aggregate.text_vectors+value.text_vectors
        aggregate.text_units=aggregate.text_units+value.text_units
        aggregate.list_vectors=aggregate.list_vectors+value.list_vectors
        aggregate.list_pushes=aggregate.list_pushes+value.list_pushes
        aggregate.single_picks=aggregate.single_picks+value.single_picks
    }
    .Some(aggregate)
}
