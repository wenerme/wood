Values
  = next:(
    a:Value _ b:(_ "," _ next:Value { return next; })* ","? {
        return b ? [a, ...b] : a;
      }
  )? { return next || []; }
List
  = "[" _ items:Values? _ "]" { return { type: "list", items: items || [] }; }
  / "(" _ items:Values? _ ")" { return { type: "list", items: items || [] }; }
AnyValue
  = List
  / Value
FunctionCall
  = name:name _ "(" _ args:Values? _ ")" {
      return { type: "func", name, args: args || [] };
    }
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
