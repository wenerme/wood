ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
number_token "number"
  = value:$((('0x'i hex_digits) / decimal_number) !ident_part) {
      if (!isSqliteNumber(value)) error('invalid SQLite numeric literal');
      return value;
    }
hex_digits = [0-9A-Fa-f] ('_'? [0-9A-Fa-f])*
digits = [0-9] ('_'? [0-9])*
decimal_number = (digits ('.' digits?)? / '.' digits) ([eE] [+-]? digits)?
