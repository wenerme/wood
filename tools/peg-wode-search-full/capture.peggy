Main = _ items:Items EOF { return items.filter(Boolean); }

// Top level: any input parses. A `(` without `)` closes at the end of input. Syntax noise is dropped
// (null, filtered out): an unmatched `)` and empty groups such as `()`, `( (  ) )` or a trailing `(`.
Items = Item*

Item
  = @Comment _
  / EmptyGroup _ { return null; }
  / e:Expr (__ / &"/*" / &")" / !. / &{ return closed(e); }) { return e; }
  / ")" _ { return null; }
  / value:$[^ \t\r\n]+ _ { return keyword(value); }

// Inside parentheses `)` closes the group.
GroupItems = items:GroupItem+ { return items.filter(Boolean); }

GroupItem
  = @Comment _
  / EmptyGroup _ { return null; }
  / e:Expr (__ / &"/*" / &")" / !. / &{ return closed(e); }) { return e; }
  / value:$[^ \t\r\n)]+ _ { return keyword(value); }

EmptyGroup = "(" _ (EmptyGroup _)* (")" / !.)

Comment
  = "/*" value:$(!"*/" .)* "*/" { return { type: "comment", value: value.trim() }; }
Expr = OrExpr

OrExpr
  = head:AndExpr tail:(__ KW_OR __ @AndExpr)* {
      return tail.length ? { type: "logical", operator: "or", value: [head, ...tail] } : head;
    }

AndExpr
  = head:NotExpr tail:(__ KW_AND __ @NotExpr)* {
      return tail.length ? { type: "logical", operator: "and", value: [head, ...tail] } : head;
    }

NotExpr
  = KW_NOT _ value:ParenthesesExpr { return { type: "not", value }; }
  / KW_NOT __ value:NotExpr { return { type: "not", value }; }
  / ParenthesesExpr
  / ComparisonExpr

ParenthesesExpr
  = "(" _ value:GroupItems _ (")" / !.) &{ return value.length > 0; } { return { type: "parentheses", value }; }
// Fixture-only reduction: field comparisons are not implemented.
ComparisonExpr = KeywordExpr

// explicit alternatives: an optional `-` is greedy and would not give a lone `-` back to `keyword`
KeywordExpr
  = "-" value:string &delimiter { return keyword(value, true, true); }
  / value:string &delimiter { return keyword(value, false, true); }
  // a quote left open runs to the end of input, like an unclosed `(`
  / negative:"-"? value:string_to_end { return keyword(value, negative, true); }
  / "-" value:keyword { return keyword(value, true); }
  / value:keyword { return keyword(value); }

// A bare keyword runs to whitespace or an unbalanced `)`; `f(x)` keeps its parentheses. It does not
// start with a quote, parenthesis or comment.
keyword = $(!"/*" [^ \t\r\n()"] bare_part*)

bare_part = [^ \t\r\n()] / "(" [^ \t\r\n()]* ")"
delimiter = [ \t\r\n)] / "/*" / !.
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
ident_part = [A-Za-z0-9_]

KW_OR = "OR" !ident_part

KW_AND = "AND" !ident_part

KW_NOT = "NOT" !ident_part

_ "whitespace" = white* { return ""; }

__ "whitespace" = white+ { return " "; }

white = [ \t\n\r]

EOF = !.
