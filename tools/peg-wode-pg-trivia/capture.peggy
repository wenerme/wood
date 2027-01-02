string_continuation = ([ \t\f\v] / line_comment)* [\r\n] ([ \t\r\n\f\v] / line_comment)*

_ = ([ \t\r\n\f\v] / line_comment / block_comment)*

line_comment = "--" [^\r\n\0]*

block_comment = "/*" (block_comment / !("/*" / "*/") [^\0])* "*/"

EOF = !.

