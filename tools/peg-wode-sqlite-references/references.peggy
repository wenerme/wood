DdlReferences
  = DDL_REFERENCES _ table:ObjectIdentifier columns:(_ @DdlColumnNames)? clauses:(_ @DdlReferenceOption)*
    deferral:(_ @DdlReferenceDeferral)?
    { return at(omit({ type: 'ForeignKeyClause', table, columns, clauses, deferral })); }
DdlReferenceOption
  = DDL_MATCH _ name:ObjectIdentifier { return at({ type: 'ForeignKeyMatch', name }); }
  / DDL_ON _ event:$(DDL_DELETE / DDL_UPDATE) _ action:DdlReferenceAction
    { return at({ type: 'ForeignKeyOn', event: event.toUpperCase(), action }); }
DdlReferenceAction
  = DDL_SET _ DDL_NULL { return 'SET NULL'; }
  / DDL_SET _ DDL_DEFAULT { return 'SET DEFAULT'; }
  / DDL_NO _ DDL_ACTION { return 'NO ACTION'; }
  / action:$(DDL_CASCADE / DDL_RESTRICT) { return action.toUpperCase(); }
DdlReferenceDeferral
  = negated:(DDL_NOT _)? DDL_DEFERRABLE initially:(_ DDL_INITIALLY _ @DdlInitialState)?
    { return omit({ deferrable: negated === null, initially }); }
DdlInitialState
  = state:$(DDL_DEFERRED / DDL_IMMEDIATE) { return state.toUpperCase(); }
DdlColumnNames = "(" _ @ObjectIdentifier|1.., _ "," _| _ ")"
DDL_ACTION = "ACTION"i !ident_part
DDL_CASCADE = "CASCADE"i !ident_part
DDL_DEFAULT = "DEFAULT"i !ident_part
DDL_DEFERRABLE = "DEFERRABLE"i !ident_part
DDL_DEFERRED = "DEFERRED"i !ident_part
DDL_DELETE = "DELETE"i !ident_part
DDL_IMMEDIATE = "IMMEDIATE"i !ident_part
DDL_INITIALLY = "INITIALLY"i !ident_part
DDL_MATCH = "MATCH"i !ident_part
DDL_NO = "NO"i !ident_part
DDL_NOT = "NOT"i !ident_part
DDL_NULL = "NULL"i !ident_part
DDL_ON = "ON"i !ident_part
DDL_REFERENCES = "REFERENCES"i !ident_part
DDL_RESTRICT = "RESTRICT"i !ident_part
DDL_SET = "SET"i !ident_part
DDL_UPDATE = "UPDATE"i !ident_part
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
bare_name = !('x'i "'") name:$(ident_start ident_part*) &{ return isSqliteBareIdentifier(name); } { return name; }
ident_start = [A-Za-z_\u0080-\uFFFF]
ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
string_value "string literal" = "'" body:$( ("''" / [^'\0])* ) "'" { return body.replaceAll("''", "'"); }
