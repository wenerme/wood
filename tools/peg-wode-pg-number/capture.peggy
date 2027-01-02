ident_start = [A-Za-z_] / [^\x00-\x7f]u
ident_tag_part = ident_start / [0-9]
ident_part = ident_tag_part / "$"
digits = [0-9]+
integer_token = @$digits !ident_part
numeric_token = @$((digits ("." !"." [0-9]*)? / "." digits) ([eE] [+-]? digits)?) !ident_part
dollar_tag = $("$" (ident_start ident_tag_part*)? "$")
