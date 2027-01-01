string = "\"" v:string_char* "\"" { return v.join(""); }

// a quote that is never closed takes the rest of the input
string_to_end = "\"" v:string_char* !. { return v.join(""); }

// tabs and line breaks may appear unescaped; other control characters must be escaped
string_char
  = [^"\\\0-\x08\x0B\x0C\x0E-\x1F\x7f]
  / escape_char

escape_char
  = "\\'" { return "'"; }
  / "\\\"" { return '"'; }
  / "\\\\" { return "\\"; }
  / "\\/" { return "/"; }
  / "\\b" { return "\b"; }
  / "\\f" { return "\f"; }
  / "\\n" { return "\n"; }
  / "\\r" { return "\r"; }
  / "\\t" { return "\t"; }
  / "\\u" h:$(hex_digit hex_digit hex_digit hex_digit) { return String.fromCharCode(parseInt(h, 16)); }

hex_digit = [0-9a-fA-F]
