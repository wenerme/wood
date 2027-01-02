_ = (white / line_comment / block_comment)*
__ = (white / line_comment / block_comment)+
white = [ \t\r\n\f\uFEFF]
line_comment = '--' [^\n\0]*
block_comment = '/*' &. (!'*/' [^\0])* ('*/' / !.)
