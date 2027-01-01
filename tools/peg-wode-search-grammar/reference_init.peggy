{
  const OPERATORS = {
    ":": "match",
    ":=": "eq",
    ":!=": "ne",
    ":>": "gt",
    ":>=": "gte",
    ":<": "lt",
    ":<=": "lte",
  };

  function keyword(value, negative, exact) {
    const node = { type: "keyword", value };
    if (negative) node.negative = true;
    if (exact) node.exact = true;
    return node;
  }

  // An expression that ends with `)` needs no separator before the next one: `(a)b` is `(a) b`.
  function closed(e) {
    if (e.type === "parentheses") return true;
    if (e.type === "not") return closed(e.value);
    if (e.type === "logical") return closed(e.value[e.value.length - 1]);
    return false;
  }

  function literal(value, format) {
    return format ? { type: "literal", format, value } : { type: "literal", value };
  }
}
