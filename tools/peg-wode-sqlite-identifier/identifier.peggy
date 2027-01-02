Identifier "identifier"
  = name:bare_name { return { name }; }
  / '"' content:$(('""' / [^"\0])*) '"' { return { name: content.replaceAll('""', '"'), quote: '"' }; }
  / '`' content:$(('``' / [^`\0])*) '`' { return { name: content.replaceAll('``', '`'), quote: '`' }; }
  / '[' name:$([^\]\0]*) ']' { return { name, quote: '[' }; }
bare_name = !('x'i "'") name:$(ident_start ident_part*) &{ return isSqliteBareIdentifier(name); } { return name; }
ident_start = [A-Za-z_\u0080-\uFFFF]
ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
