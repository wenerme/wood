start "delimited repetition fixture" =
        'text:' $('a'|1..3,','|)
      / 'exact:' 'a'|2,','|
      / 'range:' 'a'|1..3,','|
      / 'lower:' 'a'|2..,','|
      / 'upper:' 'a'|..2,','|
      / 'unbound:' 'a'|..,','|
      / 'zero:' 'a'|0..2,','|
      / 'rollback:' 'a'|..,','| ','
      / 'partial:' 'a'|..,(',' ':')| ','
      / 'minrollback:' ('a'|2..3,','| / 'a,')
      / 'maxstop:' 'a'|2,','| ',' 'a'
      / 'greedy:' 'a'|1..3,','| ',' 'a'
      / 'nullable-item:' ''|..,','|
      / 'nullable-delim:' 'a'|..,','?|
      / 'empty-delim:' 'a'|..,''|
      / 'finite-zero:' ''|3,''|
      / 'pred-delim:' 'a'|2..,&'a'|
      / 'pluck:' (@'a' 'b')|..,','|
      / 'complex:' ('a' 'b')|1..2,(',' ' '?)|
      / 'unicode:' [😀]|1..3,';'|
      / 'labels:' (x:'a')|2,x:','|
      / 'delim-pluck:' 'a'|2,(@',' ' '?)|
      / 'recursive:' nested
nested = '(' nested ')' / 'x'
empty = 'a'|..,','|
