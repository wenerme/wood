// A small action-free configuration language. Ordered entries preserve
// repeated keys. Quoted values may contain spaces, delimiters and Unicode.
document = _ @entry|1.., separator| _ (('\r\n' / '\n') _)* !.
entry = @key _ '=' _ @value
key = $([a-zA-Z_] [a-zA-Z0-9_.-]*)
value = quoted / bare
quoted = '"' @$[^"\r\n]* '"'
bare = $[a-zA-Z0-9_.-]+
separator = _ (';' / '\r\n' / '\n') _
_ = [ \t]*
