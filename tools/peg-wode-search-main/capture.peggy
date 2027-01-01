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
// Fixture-only reduced Expr: one lowercase keyword or simple parentheses.
Expr = "(" value:$([a-z]+) ")" { return {type:"parentheses",value:[keyword(value)]}; } / value:$([a-z]+) { return keyword(value); }

_ "whitespace" = white* { return ""; }

__ "whitespace" = white+ { return " "; }

white = [ \t\n\r]
EOF = !.
