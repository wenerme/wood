Ascii = tag:$('a'*) ':' .|{ return tag.length; }| { return tag; }
Unicode = tag:$([^\x00-\x7f]u) ':' .|{ return tag.length; }| { return tag; }
Fallback = tag:$('a'*) ':' .|{ return tag.length; }| 'z' { return tag; } / $.*
HighCount = .|{ return 1048577; }| { return 'x'; } / ''
FailedHook = .|{ return 0; }| { return 'x'; } / ''
FixedCount = .|{ return 4; }| { return 'x'; }
