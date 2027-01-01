{
  function keyword(value, negative, exact) {
    const node = { type: "keyword", value };
    if (negative) node.negative = true;
    if (exact) node.exact = true;
    return node;
  }

  function closed(e) {
    if (e.type === "parentheses") return true;
    if (e.type === "not") return closed(e.value);
    if (e.type === "logical") return closed(e.value[e.value.length - 1]);
    return false;
  }
}
