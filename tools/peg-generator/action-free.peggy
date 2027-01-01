start = 'ordered:' ('a' / 'ab') 'c'
      / 'rollback:' ('ab' 'x' / 'ab' 'c')
      / 'repeat:' 'x'|2..4| 'y'? !.
      / 'look:' &'ab' !'ac' 'ab' .
      / 'rec:' nested
      / 'utf:' '😀' .
      / 'finite:' ''|2|
      / 'star:' 'z'* 'q'+
nested = '(' nested ')' / 'x'
