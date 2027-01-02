ident_part = [A-Za-z_0-9$\u0080-\uFFFF]
parameter_token
  = $('?' [0-9]*)
  / $([:@$] ('::')* ident_part+ (ident_part / '::')* ('(' [^) \t\n\v\f\r\0]* ')')?)
