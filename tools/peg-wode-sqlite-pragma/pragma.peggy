WritePragma
  = W_PRAGMA _ name:QualifiedName argument:(_ @WritePragmaArgument)? {
      return at({ type: 'Pragma', name, ...argument });
    }
WritePragmaArgument
  = '=' _ value:WritePragmaValue { return { style: '=', value }; }
  / '(' _ value:WritePragmaValue _ ')' { return { style: '()', value }; }
WritePragmaValue
  = value:SignedNumber &{ return !value.includes('_'); } { return at({ type: 'PragmaNumber', value }); }
  / name:WritePragmaName { return at({ type: 'PragmaName', name }); }
WritePragmaName
  = ObjectIdentifier
  / name:$(W_ON / W_DELETE / W_DEFAULT) { return { name }; }
W_DEFAULT = 'DEFAULT'i !ident_part
W_DELETE = 'DELETE'i !ident_part
W_ON = 'ON'i !ident_part
W_PRAGMA = 'PRAGMA'i !ident_part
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
bare_name = !('x'i "'") name:$(ident_start ident_part*) &{ return isSqliteBareIdentifier(name); } { return name; }
ident_start = [A-Za-z_\u0080-\uFFFF]
ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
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
