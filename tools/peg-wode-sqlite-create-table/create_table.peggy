DdlCreateTable
  = DDL_CREATE _ temporary:(@DdlTemporary _)? DDL_TABLE _ ifNotExists:(@DdlIfNotExists _)? name:QualifiedName _
    body:(DdlTableDefinition)
    { return at(omit({ type: 'CreateTable', temporary, ifNotExists, name, ...body })); }
DdlTableDefinition
  = "(" _ columns:DdlColumnDefinition|1.., _ "," _|
    constraints:(_ "," _ @DdlTableConstraint|1.., _ ","? _|)? _ ")"
    options:(_ @DdlTableOption|1.., _ "," _|)?
    { return { columns, constraints: constraints ?? [], options }; }
DdlTableOption
  = DDL_WITHOUT _ DDL_ROWID { return 'WITHOUT ROWID'; }
  / DDL_STRICT { return 'STRICT'; }
DdlColumnDefinition
  = !(DDL_PRIMARY / DDL_UNIQUE / DDL_CHECK / DDL_FOREIGN / DDL_CONSTRAINT)
    name:ObjectIdentifier dataType:(_ @TypeName)? constraints:(_ @DdlColumnConstraint)*
    { return at(omit({ type: 'ColumnDefinition', name, dataType, constraints })); }
DdlColumnConstraint
  = name:(@DdlConstraintName _)? constraint:(
      DDL_PRIMARY _ DDL_KEY direction:(_ @DdlDirection)? conflict:(_ @DdlConflict)? autoIncrement:(_ @DdlAutoIncrement)?
      { return { type: 'ColumnPrimaryKey', direction, conflict, autoIncrement }; }
    / notNull:DdlColumnNullabilityFlag conflict:(_ @DdlConflict)?
      { return { type: 'ColumnNullability', notNull, conflict }; }
    / DDL_UNIQUE conflict:(_ @DdlConflict)?
      { return { type: 'ColumnUnique', conflict }; }
    / DDL_DEFAULT _ value:DdlDefault
      { return { type: 'ColumnDefault', value }; }
    / DDL_COLLATE _ collation:ObjectIdentifier
      { return { type: 'ColumnCollate', collation }; }
    / references:DdlReferences
      { return { type: 'ColumnReferences', references }; }
    )
    { return at(omit({ ...constraint, name })); }
DdlDefault
  = expr:(StringLiteral / BlobLiteral) { return { kind: 'literal', expr }; }
    / value:SignedNumber { return { kind: 'number', value }; }
    / value:(CURRENT_DATE_TIME / $(DDL_NULL / DDL_TRUE / DDL_FALSE))
    { return { kind: 'keyword', value: value.toUpperCase() }; }
    / name:Identifier { return { kind: 'name', name }; }
DdlTableConstraint
  = name:(@DdlConstraintName _)? constraint:(
      DDL_PRIMARY _ DDL_KEY _ "(" _ columns:DdlKeyColumn|1.., _ "," _|
      autoIncrement:(_ @DdlAutoIncrement)? _ ")" conflict:(_ @DdlConflict)?
      { return { type: 'TablePrimaryKey', columns, conflict, autoIncrement }; }
    / DDL_UNIQUE _ "(" _ columns:DdlKeyColumn|1.., _ "," _| _ ")" conflict:(_ @DdlConflict)?
      { return { type: 'TableUnique', columns, conflict }; }
    / DDL_FOREIGN _ DDL_KEY _ columns:DdlColumnNames _ references:DdlReferences
      { return { type: 'TableForeignKey', columns, references }; }
    )
    { return at(omit({ ...constraint, name })); }
DdlKeyColumn
  = term:DdlKeyTerm direction:(_ @DdlDirection)?
    { return at(omit({ type: 'TableKeyColumn', ...term, direction })); }
DdlKeyTerm
  // Table keys model columns. SQLite reads a bare date keyword here as an expression.
  = term:(DdlParenthesizedKeyTerm / !CURRENT_DATE_TIME name:ObjectIdentifier { return { name }; })
    collation:(_ DDL_COLLATE _ @ObjectIdentifier)? {
      if (term.collation && collation) error('multiple collations on a table-key column are not supported');
      return { ...term, ...(collation && { collation }) };
    }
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
DdlDirection
  = direction:$(DDL_ASC / DDL_DESC) { return direction.toUpperCase(); }
DdlAutoIncrement
  = DDL_AUTOINCREMENT { return true; }
DdlConflict
  = DDL_ON _ DDL_CONFLICT _ action:$(DDL_ROLLBACK / DDL_ABORT / DDL_FAIL / DDL_IGNORE / DDL_REPLACE)
    { return action.toUpperCase(); }
DdlConstraintName = DDL_CONSTRAINT _ @ObjectIdentifier
DdlColumnNames = "(" _ @ObjectIdentifier|1.., _ "," _| _ ")"
DdlTemporary = (DDL_TEMPORARY / DDL_TEMP) { return true; }
DdlIfNotExists = DDL_IF _ DDL_NOT _ DDL_EXISTS { return true; }
DDL_ABORT = "ABORT"i !ident_part
DDL_ACTION = "ACTION"i !ident_part
DDL_ASC = "ASC"i !ident_part
DDL_AUTOINCREMENT = "AUTOINCREMENT"i !ident_part
DDL_CASCADE = "CASCADE"i !ident_part
DDL_CHECK = "CHECK"i !ident_part
DDL_COLLATE = "COLLATE"i !ident_part
DDL_CONFLICT = "CONFLICT"i !ident_part
DDL_CONSTRAINT = "CONSTRAINT"i !ident_part
DDL_CREATE = "CREATE"i !ident_part
DDL_DEFAULT = "DEFAULT"i !ident_part
DDL_DEFERRABLE = "DEFERRABLE"i !ident_part
DDL_DEFERRED = "DEFERRED"i !ident_part
DDL_DELETE = "DELETE"i !ident_part
DDL_DESC = "DESC"i !ident_part
DDL_EXISTS = "EXISTS"i !ident_part
DDL_FAIL = "FAIL"i !ident_part
DDL_FALSE = "FALSE"i !ident_part
DDL_FOREIGN = "FOREIGN"i !ident_part
DDL_IF = "IF"i !ident_part
DDL_IGNORE = "IGNORE"i !ident_part
DDL_IMMEDIATE = "IMMEDIATE"i !ident_part
DDL_INITIALLY = "INITIALLY"i !ident_part
DDL_KEY = "KEY"i !ident_part
DDL_MATCH = "MATCH"i !ident_part
DDL_NO = "NO"i !ident_part
DDL_NOT = "NOT"i !ident_part
DDL_NULL = "NULL"i !ident_part
DDL_ON = "ON"i !ident_part
DDL_PRIMARY = "PRIMARY"i !ident_part
DDL_REFERENCES = "REFERENCES"i !ident_part
DDL_REPLACE = "REPLACE"i !ident_part
DDL_RESTRICT = "RESTRICT"i !ident_part
DDL_ROLLBACK = "ROLLBACK"i !ident_part
DDL_ROWID = "ROWID"i !ident_part
DDL_SET = "SET"i !ident_part
DDL_STRICT = "STRICT"i !ident_part
DDL_TABLE = "TABLE"i !ident_part
DDL_TEMP = "TEMP"i !ident_part
DDL_TEMPORARY = "TEMPORARY"i !ident_part
DDL_TRUE = "TRUE"i !ident_part
DDL_UNIQUE = "UNIQUE"i !ident_part
DDL_UPDATE = "UPDATE"i !ident_part
DDL_WITHOUT = "WITHOUT"i !ident_part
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
bare_name = !('x'i "'") name:$(ident_start ident_part*) &{ return isSqliteBareIdentifier(name); } { return name; }
CURRENT_DATE_TIME = $(('CURRENT_DATE'i / 'CURRENT_TIMESTAMP'i / 'CURRENT_TIME'i) !ident_part)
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
StringLiteral = value:string_value { return at({ type: 'Literal', kind: 'string', value }); }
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
BlobLiteral = 'x'i "'" value:$(([0-9A-Fa-f] [0-9A-Fa-f])*) "'" { return at({ type: 'Literal', kind: 'blob', value }); }
DdlColumnNullabilityFlag = DDL_NOT _ DDL_NULL { return true; } / DDL_NULL { return false; }
DdlParenthesizedKeyTerm = '(' _ @DdlKeyTerm _ ')'
