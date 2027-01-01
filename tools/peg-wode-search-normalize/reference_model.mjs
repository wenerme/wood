// Exact Wode search.test.ts evaluator slice, not a production evaluator.
export function createModel(){
	// SQL-like three-valued logic: juxtaposition and groups are AND, an incomparable comparison is unknown
	// (null), only `true` matches. Comments, and groups left with only comments, add no condition.


	const not3 = (v   )    => (v === undefined ? undefined : v === null ? null : !v);
	const all = (vs     , or         )    => {
		const known = vs.filter((v) => v !== undefined);
		if (!known.length) return undefined;
		if (known.includes(or)) return or;
		return known.includes(null) ? null : !or;
	};
	const evaluate = (e      , d     )    => {
		switch (e.type) {
			case 'comment':
				return undefined;
			case 'keyword':
				return d.words.has(e.value) !== !!e.negative;
			case 'parentheses':
				return all(
					e.value.map((v) => evaluate(v, d)),
					false,
				);
			case 'not':
				return not3(evaluate(e.value, d));
			case 'logical':
				return all(
					e.value.map((v) => evaluate(v, d)),
					e.operator === 'or',
				);
			case 'compare': {
				const v = e.value.type === 'literal' ? e.value.value : undefined;
				const actual = e.field === 'x' ? d.x : d.y;
				let r    = null;
				if (e.operator === 'eq' || e.operator === 'match') r = actual === v;
				else if (e.operator === 'ne') r = actual !== v;
				else if (e.operator !== 'range' && typeof actual === typeof v) {
					r = { gt: actual > v , gte: actual >= v , lt: actual < v , lte: actual <= v  }[e.operator];
				}
				return e.negative ? not3(r) : r;
			}
		}
	};
	const matches = (es            , d     ) => {
		const r = all(
			es.map((e) => evaluate(e, d)),
			false,
		);
		return r === undefined || r === true;
	};

return {evaluate,matches,all,not3};
}
