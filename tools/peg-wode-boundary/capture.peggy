// Fixture-only wrappers preserve the unconsumed tail.
Main = head:ItemBoundary rest:$.* { return [head, rest]; }
GroupMain = head:GroupItemBoundary rest:$.* { return [head, rest]; }
NegMain = head:NegBoundary rest:$.* { return [head, rest]; }
Fallback = ItemBoundary / $.*

// Exact Wode Item alternative RHS follows.
ItemBoundary = e:Expr (__ / &"/*" / &")" / !. / &{ return closed(e); }) { return e; }

// Exact Wode GroupItem alternative RHS follows.
GroupItemBoundary = e:Expr (__ / &"/*" / &")" / !. / &{ return closed(e); }) { return e; }

// Fixture-only negative/positive alternative rollback proof.
NegBoundary = e:Expr ("!" !{ return closed(e); } "k" / "!" &{ return closed(e); } "p") { return e; }

// Fixture-only reduced Expr: keyword and parentheses variants only.
Expr = raw:$("(" [a-z]+ ")") { return {type:"parentheses",value:raw}; } / raw:$([a-z]+) { return {type:"keyword",value:raw}; }

__ "whitespace" = white+ { return " "; }

white = [ \t\n\r]
