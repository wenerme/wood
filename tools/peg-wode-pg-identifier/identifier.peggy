ident_start = [A-Za-z_] / [^\x00-\x7f]u

ident_tag_part = ident_start / [0-9]

ident_part = ident_tag_part / "$"

bare_identifier = raw:$(ident_start ident_part*) { return raw.replace(/[A-Z]/g, (c) => c.toLowerCase()); }

quoted_identifier = '"' value:('""' { return '"'; } / [^"\0])+ '"' { return value.join(""); }

label = quoted_identifier / bare_identifier
