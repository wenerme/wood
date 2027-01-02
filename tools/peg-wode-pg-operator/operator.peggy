op_plain = !("--" / "/*") [+/*<>=-]

op_plain_end = !"/*" [/*<>=]

op_other = [~!@#%^&|`?]

op_token
  = value:$(&(op_plain* op_other) (op_plain / op_other)+ / ((!"--" [+-])* op_plain_end)+ / !"--" [+-])
    &{ return value.length <= 63; } { return value; }

other_operator = op:op_token &{ return !builtinOps.has(op); } { return op; }

comparison_operator = op:op_token &{ return comparisonOps.has(op); } { return op === "!=" ? "<>" : op; }

sum_operator = op:op_token &{ return op === "+" || op === "-"; } { return op; }

product_operator = op:op_token &{ return op === "*" || op === "/" || op === "%"; } { return op; }

power_operator = op:op_token &{ return op === "^"; } { return op; }
