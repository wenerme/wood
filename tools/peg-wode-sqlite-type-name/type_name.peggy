_ = (white / line_comment / block_comment)*
__ = (white / line_comment / block_comment)+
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
TypeName = names:TypeWord|1.., __| size:(_ '(' _ @SignedNumber|1..2, _ ',' _| _ ')')? {
  const typeName = omit({ names, size });
  const source = text();
  return formatSqliteTypeName(typeName) === source ? typeName : { ...typeName, source };
}
TypeWord
  = !('CONSTRAINT'i !ident_part / 'DEFAULT'i !ident_part / 'CHECK'i !ident_part / 'COLLATE'i !ident_part
      / 'PRIMARY'i !ident_part / 'NOT'i !ident_part / 'NULL'i !ident_part / 'REFERENCES'i !ident_part
      / 'UNIQUE'i !ident_part / ('GENERATED'i !ident_part _ 'ALWAYS'i !ident_part _ 'AS'i !ident_part)
      / 'AS'i !ident_part)
    @ObjectIdentifier
string_value "string literal" = "'" body:$( ("''" / [^'\0])* ) "'" { return body.replaceAll("''", "'"); }
SignedNumber = sign:('+' / '-')? _ n:number_token { return (sign ?? '') + n; }
number_token "number"
  = value:$((('0x'i hex_digits) / decimal_number) !ident_part) {
      if (!isSqliteNumber(value)) error('invalid SQLite numeric literal');
      return value;
    }
hex_digits = [0-9A-Fa-f] ('_'? [0-9A-Fa-f])*
digits = [0-9] ('_'? [0-9])*
decimal_number = (digits ('.' digits?)? / '.' digits) ([eE] [+-]? digits)?
