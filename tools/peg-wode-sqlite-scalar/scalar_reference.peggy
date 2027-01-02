ScalarSubset = BlobLiteral
  / NumberLiteral
  / Parameter
  / E_NULL { return at({ type: 'Literal', kind: 'null', value: null }); }
  / name:CURRENT_DATE_TIME {
      return at({ type: 'Keyword', name: name.toUpperCase() });
    }
  / StringLiteral
CURRENT_DATE_TIME = $(('CURRENT_DATE'i / 'CURRENT_TIMESTAMP'i / 'CURRENT_TIME'i) !ident_part)
ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
StringLiteral = value:string_value { return at({ type: 'Literal', kind: 'string', value }); }
string_value "string literal" = "'" body:$( ("''" / [^'\0])* ) "'" { return body.replaceAll("''", "'"); }
NumberLiteral = value:number_token { return at({ type: 'Literal', kind: 'number', value }); }
number_token "number"
  = value:$((('0x'i hex_digits) / decimal_number) !ident_part) {
      if (!isSqliteNumber(value)) error('invalid SQLite numeric literal');
      return value;
    }
hex_digits = [0-9A-Fa-f] ('_'? [0-9A-Fa-f])*
digits = [0-9] ('_'? [0-9])*
decimal_number = (digits ('.' digits?)? / '.' digits) ([eE] [+-]? digits)?
BlobLiteral = 'x'i "'" value:$(([0-9A-Fa-f] [0-9A-Fa-f])*) "'" { return at({ type: 'Literal', kind: 'blob', value }); }
Parameter = token:parameter_token { return at({ type: 'Parameter', token }); }
parameter_token
  = $('?' [0-9]*)
  / $([:@$] ('::')* ident_part+ (ident_part / '::')* ('(' [^) \t\n\v\f\r\0]* ')')?)
E_NULL = 'NULL'i !ident_part
