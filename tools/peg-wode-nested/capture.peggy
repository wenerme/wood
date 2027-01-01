quoted_identifier = '"' value:('""' { return '"'; } / [^"\0])+ '"' { return value.join(""); }
single_quoted_string = "'" parts:("''" { return "'"; } / [^'\0])* "'" { return parts.join(""); }

// Fixture-only nested local-label, predicate and typed failure examples.
NestedLocal = items:("(" x:[a-z] ")" { return x; })+ { return items; }
NestedPredicate = items:("(" x:[a-z] &{ return x !== "z"; } ")" { return x; })+ { return items; }
NestedChoice = item:("a" { return "a"; } / "b") { return item; }
NestedFault = items:("x" { return "x"; })* { return items; }
FaultChoice = NestedFault / "x"
FaultText = $NestedFault
