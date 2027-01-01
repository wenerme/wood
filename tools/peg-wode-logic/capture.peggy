OrExpr
  = head:AndExpr tail:(__ KW_OR __ @AndExpr)* {
      return tail.length ? { type: "logical", operator: "or", value: [head, ...tail] } : head;
    }

AndExpr
  = head:NotExpr tail:(__ KW_AND __ @NotExpr)* {
      return tail.length ? { type: "logical", operator: "and", value: [head, ...tail] } : head;
    }
// Fixture-only reduced leaf; not the Wode NotExpr rule.
NotExpr = $([a-z]+)

ident_part = [A-Za-z0-9_]

KW_OR = "OR" !ident_part

KW_AND = "AND" !ident_part

KW_NOT = "NOT" !ident_part

_ "whitespace" = white* { return ""; }

__ "whitespace" = white+ { return " "; }

white = [ \t\n\r]
// Independent local capture examples; not Wode source.
LocalMulti = items:("," @"a" @"b")* { return items; }
LocalOptional = item:("," @"x")? { return item; }
LocalGroup = value:("a" @"b") { return value; }
