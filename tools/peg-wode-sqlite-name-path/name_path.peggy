_ = (white / line_comment / block_comment)*
white = [ \t\r\n\f\uFEFF]
line_comment = '--' [^\n\0]*
block_comment = '/*' &. (!'*/' [^\0])* ('*/' / !.)
Identifier "identifier"
  = name:bare_name { return { name }; }
  / '"' content:$(('""' / [^"\0])*) '"' { return { name: content.replaceAll('""', '"'), quote: '"' }; }
  / '`' content:$(('``' / [^`\0])*) '`' { return { name: content.replaceAll('``', '`'), quote: '`' }; }
  / '[' name:$([^\]\0]*) ']' { return { name, quote: '[' }; }
ObjectIdentifier = Identifier / name:string_value { return { name, quote: "'" }; }
QualifiedName = first:ObjectIdentifier second:(_ '.' _ @ObjectIdentifier)? { return second ? [first, second] : [first]; }
ColumnPath
  = first:ObjectIdentifier _ '.' _ rest:ObjectIdentifier|1..2, _ '.' _| { return [first, ...rest]; }
  / name:Identifier { return [name]; }
bare_name = !('x'i "'") name:$(ident_start ident_part*) &{ return isSqliteBareIdentifier(name); } { return name; }
ident_start = [A-Za-z_\u0080-\uFFFF]
ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
string_value "string literal" = "'" body:$( ("''" / [^'\0])* ) "'" { return body.replaceAll("''", "'"); }
