ident_start = [A-Za-z_] / [^\x00-\x7f]u

ident_tag_part = ident_start / [0-9]

string_literal
  = first:single_quoted_string rest:(string_continuation @single_quoted_string)* { return [first, ...rest].join(""); }
  / tag:dollar_tag content:$(!{ return input.startsWith(tag, offset()); } [^\0])*
    &{ return input.startsWith(tag, offset()); } .|{ return tag.length; }| { return content; }

single_quoted_string = "'" parts:("''" { return "'"; } / [^'\0])* "'" { return parts.join(""); }

string_continuation = ([ \t\f\v] / line_comment)* [\r\n] ([ \t\r\n\f\v] / line_comment)*

dollar_tag = $("$" (ident_start ident_tag_part*)? "$")

line_comment = "--" [^\r\n\0]*
