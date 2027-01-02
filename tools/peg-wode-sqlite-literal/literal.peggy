CURRENT_DATE_TIME = $(('CURRENT_DATE'i / 'CURRENT_TIMESTAMP'i / 'CURRENT_TIME'i) !ident_part)
ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
BlobLiteral = 'x'i "'" value:$(([0-9A-Fa-f] [0-9A-Fa-f])*) "'" { return at({ type: 'Literal', kind: 'blob', value }); }
