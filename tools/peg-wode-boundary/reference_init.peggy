{
  function closed(e) {
    if (e.type === "parentheses") return true;
    if (e.type === "not") return closed(e.value);
    if (e.type === "logical") return closed(e.value[e.value.length - 1]);
    return false;
  }
}
