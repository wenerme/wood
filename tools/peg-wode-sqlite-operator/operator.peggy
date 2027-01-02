_ = (white / line_comment / block_comment)*
white = [ \t\r\n\f\uFEFF]
line_comment = '--' [^\n\0]*
block_comment = '/*' &. (!'*/' [^\0])* ('*/' / !.)
ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
PrefixOperator
  = operator:(E_NOT / '+' / '-' / '~') {
      return { kind: 'prefix', operator, start: offset(), precedence: operator === 'NOT' ? sqlitePrecedence.not : sqlitePrecedence.unary };
    }
binary_operator
  = is_operator
  / '==' / '<>' / '!=' / '<=' / '>=' / '<<' / '>>' / '=' / '<' / '>'
  / '||' / '->>' / '->' / '|' / '&' / '+' / '-' / '*' / '/' / '%'
null_operator
  = E_NOT _ E_NULL { return 'NOT NULL'; }
  / 'ISNULL'i !ident_part { return 'ISNULL'; }
  / 'NOTNULL'i !ident_part { return 'NOTNULL'; }
is_operator
  = E_IS _ E_NOT _ Q_DISTINCT _ Q_FROM { return 'IS NOT DISTINCT FROM'; }
  / E_IS _ Q_DISTINCT _ Q_FROM { return 'IS DISTINCT FROM'; }
  / E_IS _ E_NOT { return 'IS NOT'; }
  / E_IS { return 'IS'; }
pattern_operator = op:('LIKE'i / 'GLOB'i / 'REGEXP'i / 'MATCH'i) !ident_part { return op.toUpperCase(); }
E_NOT = 'NOT'i !ident_part { return 'NOT'; }
E_OR = 'OR'i !ident_part { return 'OR'; }
E_AND = 'AND'i !ident_part { return 'AND'; }
E_IS = 'IS'i !ident_part
E_NULL = 'NULL'i !ident_part
Q_FROM = 'FROM'i !ident_part
Q_DISTINCT = 'DISTINCT'i !ident_part { return 'DISTINCT'; }
