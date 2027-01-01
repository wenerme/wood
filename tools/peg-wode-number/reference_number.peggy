{
  function literal(value, format) {
    return format ? { type: "literal", format, value } : { type: "literal", value };
  }
}

number = "-"? ([0-9]+ ("." [0-9]+)? / "." [0-9]+) ([eE] [+-]? [0-9]+)? {
  const raw = text();
  const value = Number(raw);
  return literal(Number.isFinite(value) ? value : raw);
}
