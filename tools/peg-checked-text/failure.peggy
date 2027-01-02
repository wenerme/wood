Nested = tag:$('a'+) ':' content:$(!{ return false; } [^\0])* { return content; } / $.*
Direct = tag:$('a'+) &{ return true; } ':' { return tag; } / $.*
NonText = tag:('a' 'b') &{ return true; } ':' { return tag; } / $.*
