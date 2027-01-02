Transaction = WriteBegin / WriteCommit / WriteRollback / WriteSavepoint / WriteRelease
WriteBegin
  = W_BEGIN mode:(_ @WriteTransactionMode)? transaction:(_ @WriteTransaction)? {
      return at(omit({ type: 'Begin', mode, transaction }));
    }
WriteCommit
  = (W_COMMIT / W_END) transaction:(_ @WriteTransaction)? {
      return at(omit({ type: 'Commit', transaction }));
    }
WriteRollback
  = W_ROLLBACK transaction:(_ @WriteTransaction)? savepoint:(_ W_TO _ @WriteSavepointName)? {
      return at(omit({ type: 'Rollback', transaction, savepoint }));
    }
WriteSavepoint
  = W_SAVEPOINT _ name:ObjectIdentifier { return at({ type: 'Savepoint', name }); }
WriteRelease
  = W_RELEASE _ name:WriteSavepointName { return at({ type: 'Release', name }); }
WriteSavepointName = (W_SAVEPOINT _)? @ObjectIdentifier
WriteTransaction
  = W_TRANSACTION name:(_ !W_TO @ObjectIdentifier)? { return name ?? true; }
WriteTransactionMode = keyword:$(W_DEFERRED / W_IMMEDIATE / W_EXCLUSIVE) { return keyword.toUpperCase(); }
W_BEGIN = 'BEGIN'i !ident_part
W_COMMIT = 'COMMIT'i !ident_part
W_DEFERRED = 'DEFERRED'i !ident_part
W_END = 'END'i !ident_part
W_EXCLUSIVE = 'EXCLUSIVE'i !ident_part
W_IMMEDIATE = 'IMMEDIATE'i !ident_part
W_RELEASE = 'RELEASE'i !ident_part
W_ROLLBACK = 'ROLLBACK'i !ident_part
W_SAVEPOINT = 'SAVEPOINT'i !ident_part
W_TO = 'TO'i !ident_part
W_TRANSACTION = 'TRANSACTION'i !ident_part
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
