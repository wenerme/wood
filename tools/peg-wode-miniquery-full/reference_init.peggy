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
{
  function createUnaryExpr(op, expr) {
    return { type: "unary", op: _op(op), expr };
  }
  function createBinaryExpr(op, left, right) {
    return { type: "binary", op: _op(op), left, right };
  }

  function createList(head, tail) {
    return [head, ...tail.map((item) => item[3])];
  }

  function createBinaryExprChain(head, tail) {
    return tail.reduce(
      (result, item) => createBinaryExpr(item[1], result, item[3]),
      head
    );
  }

  function buildChain(head, tail) {
    if (!tail?.length) return head;

    return tail.filter(Boolean).reduce((left, element) => {
      //    return [result, element]
      // element  [ _, op, _, expr ]
      const op = _op(element[1]);
      const right = element[3];
      switch (op) {
        case "OR":
        case "AND":
        case "XOR":
          if (left.op === op) {
            left.exprs.push(right);
            return left;
          }
          return { type: "logic", op, exprs: [left, right] };
      }

      return { type: "binary", op, left, right };
    }, head);
  }
}
