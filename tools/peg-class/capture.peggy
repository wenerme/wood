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
      / 'class:' [a-c0-2]
      / 'inverted:' [^a-c]
      / 'ascii-fold:' [a-z]i
      / 'unicode-fold:' [a-z]iu
      / 'single-astral:' [😀]
      / 'astral-range:' [\u{1F600}-\u{1F64F}]
      / 'unit:' [\uD800-\uDFFF]
      / 'codepoint:' [\uD800-\uDFFF]u
      / 'any-unit:' [^]
      / 'any-scalar:' [^]u
      / 'mixed-range:' [\u0000-\u{10FFFF}]u
      / 'negative-fold:' [^a-z]iu
      / 'empty-class:' []
      / 'utf-capture:' $([😀] [a-c]i)
      / 'paired-unit:' [\uD800-\uDFFF] [\uD800-\uDFFF]
      / 'class-escape:' [\]\\\-\^\x00]
nested = '(' nested ')' / 'x'
empty = !'a'
