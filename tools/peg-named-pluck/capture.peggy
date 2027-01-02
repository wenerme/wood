start = single / multiple / repeated / choice
single = '(' @value:item ')'
multiple = '[' @left:item ',' @'x' ',' @right:item ']'
repeated = '{' @values:(@part:item ';')* '}'
choice = '<' (@left:item 'x' / @right:item 'y') '>'
item = [ab] { return text(); }
