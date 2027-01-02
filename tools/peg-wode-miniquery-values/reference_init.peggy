{{
  /* eslint-disable @typescript-eslint/interface-name-prefix,@typescript-eslint/no-empty-interface,no-case-declarations,no-control-regex,prefer-const */
  // ts-nocheck

  const OPS = {
    "!": "NOT",
    "&&": "AND",
    "||": "OR",
    "==": "=",
    "===": "=",
  };

  const KEYWORDS = new Set([
		"FALSE",
		"NULL",
		"TRUE",
    "AND",
    "AS",
    "BETWEEN",
    "CASE",
    "ELSE",
    "END",
    "ILIKE",
    "IN",
    "IS",
    "LIKE",
    "LIKE",
    "NOT",
    "OR",
    "RLIKE",
    "THEN",
    "WHEN",
  ]);

  function _op(op) {
    let s = Array.isArray(op)
      ? op
          .flat()
          .filter((v) => v && v.trim())
          .join(" ")
      : op;
    s = s.toUpperCase();
    return OPS[s] || s;
  }
}}
