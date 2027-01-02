DdlSupported = DdlAlterTable / DdlDrop
DdlConflict
  = DDL_ON _ DDL_CONFLICT _ action:$(DDL_ROLLBACK / DDL_ABORT / DDL_FAIL / DDL_IGNORE / DDL_REPLACE)
    { return action.toUpperCase(); }
DdlAlterTable
  = DDL_ALTER _ DDL_TABLE _ table:QualifiedName _ action:DdlAlterAction
    { return at({ type: 'AlterTable', table, action }); }
DdlAlterAction
  = DDL_RENAME _ DDL_TO _ name:ObjectIdentifier
    { return at({ type: 'RenameTable', name }); }
  / DDL_RENAME _ (DDL_COLUMN _)? column:ObjectIdentifier _ DDL_TO _ name:ObjectIdentifier
    { return at({ type: 'RenameColumn', column, name }); }
  / DDL_DROP _ DDL_CONSTRAINT _ name:ObjectIdentifier
    { return at({ type: 'DropConstraint', name }); }
  / DDL_DROP _ (DDL_COLUMN _)? column:ObjectIdentifier
    { return at({ type: 'DropColumn', column }); }
  / DDL_ALTER _ (DDL_COLUMN _)? column:ObjectIdentifier _ DDL_SET _ DDL_NOT _ DDL_NULL conflict:(_ @DdlConflict)?
    { return at(omit({ type: 'SetNotNull', column, conflict })); }
  / DDL_ALTER _ (DDL_COLUMN _)? column:ObjectIdentifier _ DDL_DROP _ DDL_NOT _ DDL_NULL
    { return at({ type: 'DropNotNull', column }); }
DdlDrop
  = DDL_DROP _ object:$(DDL_TABLE / DDL_INDEX / DDL_VIEW / DDL_TRIGGER) _ ifExists:(@DdlIfExists _)? name:QualifiedName
    { return at(omit({ type: 'Drop', object: object.toUpperCase(), ifExists, name })); }
DdlIfExists = DDL_IF _ DDL_EXISTS { return true; }
DDL_ABORT = "ABORT"i !ident_part
DDL_ALTER = "ALTER"i !ident_part
DDL_COLUMN = "COLUMN"i !ident_part
DDL_CONFLICT = "CONFLICT"i !ident_part
DDL_CONSTRAINT = "CONSTRAINT"i !ident_part
DDL_DROP = "DROP"i !ident_part
DDL_EXISTS = "EXISTS"i !ident_part
DDL_FAIL = "FAIL"i !ident_part
DDL_IF = "IF"i !ident_part
DDL_IGNORE = "IGNORE"i !ident_part
DDL_INDEX = "INDEX"i !ident_part
DDL_NOT = "NOT"i !ident_part
DDL_NULL = "NULL"i !ident_part
DDL_ON = "ON"i !ident_part
DDL_RENAME = "RENAME"i !ident_part
DDL_REPLACE = "REPLACE"i !ident_part
DDL_ROLLBACK = "ROLLBACK"i !ident_part
DDL_SET = "SET"i !ident_part
DDL_TABLE = "TABLE"i !ident_part
DDL_TO = "TO"i !ident_part
DDL_TRIGGER = "TRIGGER"i !ident_part
DDL_VIEW = "VIEW"i !ident_part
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
