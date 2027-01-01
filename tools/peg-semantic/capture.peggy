start =
    'sum:' expression
  / 'word:' identifier
  / 'truth:' &{ return input.charAt(offset()) === "x"; } 'x'
expression = number ('+' number)* { return text().split("+").reduce((a,b)=>a+Number(b),0); }
number = $([0-9]|1..6|) { return Number(text()); }
identifier = !{ return input.slice(offset()) === "let"; } $([a-z]+)
nested = '(' nested ')' / 'x'
empty = &{ return offset() === input.length; }
fault = 'x' { return 0; }
fault_choice = fault / 'x'
fault_text = $fault
