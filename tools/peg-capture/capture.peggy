start "capture fixture" =
        'seq:' 'a' 'b'
      / 'choice:' ('a' / 'b')
      / 'text:' $('a' 'b'?)
      / 'optional:' 'a'?
      / 'star:' 'a'*
      / 'repeat:' 'a'|1..3|
      / 'look:' &'a' !'b' 'a'
      / 'plk1:' @'a' 'b'
      / 'plk2:' @first:'a' @second:'b'
      / 'labels:' first:'a' second:'b'
      / 'nest:' ('a' ('b' 'c'))
      / 'utf:' . .
      / 'utftext:' $(. .)
      / 'recursive:' nested
      / 'rollback:' ('ab' 'x' / 'ab' 'y')
      / 'finite:' ''|2|
      / 'undef:' @!'a'
      / 'scoped:' (key:'a' / key:'b') key:'c'
nested = '(' nested ')' / 'x'
empty = !'a'
