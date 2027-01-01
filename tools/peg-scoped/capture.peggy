start =
    'add:' addition
  / 'guard:' guarded
  / 'neg:' negated
  / 'single:' single
addition = left:number '+' right:number { return left+right; }
guarded = left:number &{ return left % 2 === 0; } ':' right:number { return left*right; }
negated = left:number !{ return left === 0; } ':' right:number { return left-right; }
single = n:number { return n; }
number = [0-9]|1..3| { return Number(text()); }
fault = n:number { return n; }
fault_choice = fault / number
fault_text = $fault
