AliasExpr
  = expr:Expr alias:(_ as _ @name:name)? {
      return !alias ? expr : { type: "alias", expr, alias };
    }
Exprs = head:Expr tail:(_ "," _ Expr)* _ ","?
Expr = _ @expr:OrExpr _
as = "AS"i !identifier_start
OrExpr = Value
Value
  = literal
  / ref
ref = a:name|1.., _ "." _| { return { type: "ref", value: a }; }
name
  = name:bare_name ! { return KEYWORDS.has(name.toUpperCase()); } {
      return name;
    }
bare_name = ([a-zA-Z] [_a-zA-Z0-9]*) { return text(); }
literal
  = string
  / float
  / int
  / bool
  / null
int
  = ("+" / "-")? [0-9]+ { return { type: "literal", value: parseInt(text()) }; }
float
  = ("+" / "-")? ([0-9]+)? "." [0-9]+ {
      return { type: "literal", value: parseFloat(text()) };
    }
string
  = "'" v:[^']* "'" { return { type: "literal", value: v.join("") }; }
  / "\"" v:[^"]* "\"" { return { type: "literal", value: v.join("") }; }
null = ("null" / "NULL") !identifier_start { return { type: "literal", value: null }; }
bool
  = ("true" / "false" / "TRUE" / "FALSE") !identifier_start {
      return { type: "literal", value: text().toLowerCase() === "true" };
    }
identifier_start = [A-Za-z0-9_]
_ "whitespace" = white* { return ""; }
white
  = "/*" [^*]* "*/"
  / "--" [^\r\n]* ("\n" / EOF)
  / [ \t\n\r]
EOF = !.
