ident_start = [A-Za-z_] / [^\x00-\x7f]u

ident_tag_part = ident_start / [0-9]

ident_part = ident_tag_part / "$"

bare_identifier = raw:$(ident_start ident_part*) { return raw.replace(/[A-Z]/g, (c) => c.toLowerCase()); }

quoted_identifier = '"' value:('""' { return '"'; } / [^"\0])+ '"' { return value.join(""); }

identifier
  = quoted_identifier
  / n:bare_identifier &{ return !reserved.has(n) && !typeFunctionKeywords.has(n); } { return n; }

label = quoted_identifier / bare_identifier

target_alias
  = AS _ @label
  / quoted_identifier
  / n:bare_identifier &{ return !explicitAliasOnly.has(n); } { return n; }

relation_name = first:identifier rest:(_ "." _ @label)|..2| { return [first, ...rest]; }

column_name = first:identifier rest:(_ "." _ @label)|..3| { return [first, ...rest]; }

function_name
  = first:identifier rest:(_ "." _ @label)|1..2| { return [first, ...rest]; }
  / n:(quoted_identifier / v:bare_identifier &{ return !reserved.has(v) && !columnKeywords.has(v); } { return v; }) { return [n]; }

AS = "AS"i !ident_part

_ = ([ \t\r\n\f\v] / line_comment / block_comment)*

line_comment = "--" [^\r\n\0]*

block_comment = "/*" (block_comment / !("/*" / "*/") [^\0])* "*/"
