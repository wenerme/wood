// Exact pinned Wode optimizer; TS types/imports removed, original dependencies injected.
export function createOptimizer(deepEqual,formatSearch,parse){



// NOT (a > 1) == a <= 1, ...; match and range have no complement operator and keep `negative`
const NEGATE = { eq: 'ne', ne: 'eq', gt: 'lte', lt: 'gte', gte: 'lt', lte: 'gt' }         ;

/**
 * Simplify a search without changing what it matches:
 *
 * - remove empty comments, comments used as AND / OR / NOT operands, and groups left empty;
 *   unwrap single-expression groups
 * - `NOT NOT a` → `a`; `NOT a` → `-a` for keywords and comparisons
 * - `-a:>1` → `a:<=1` (and the other ordered / equality operators)
 * - flatten nested `AND` / `OR` of the same operator
 *
 * The input is not modified.
 */
function optimizeSearchExpr(expr            )             {
	const endsWithGroup = (item      )          => {
		if (item.type === 'parentheses') return true;
		if (item.type === 'not') return endsWithGroup(item.value);
		if (item.type === 'logical') return item.value.length > 0 && endsWithGroup(item.value[item.value.length - 1] );
		return false;
	};
	const optimizeList = (items        )         => {
		const result         = [];
		for (let i = 0; i < items.length; i++) {
			const item = items[i] ;
			let nextIndex = i + 1;
			while (items[nextIndex]?.type === 'comment' && !items[nextIndex].value) nextIndex++;
			const next = items[nextIndex];
			const adjacentOperator = next?.type === 'keyword' && /^(AND|OR|NOT)$/.test(next.value);
			if (nextIndex > i + 1 && !adjacentOperator) {
				for (const optimized of optimize(item)) result.push(optimized);
				i = nextIndex - 1;
				continue;
			}
			if (adjacentOperator && nextIndex > i + 1) {
				result.push(item);
				for (let j = i + 1; j < nextIndex; j++) result.push(items[j] );
				i = nextIndex - 1;
				continue;
			}
			if (adjacentOperator && endsWithGroup(item)) {
				result.push(item);
				continue;
			}
			const optimized = optimize(item);
			// Without the group, `(a)OR b` becomes `a OR b`; preserve the group because
			// the original input treats OR as a keyword adjacent to the previous group.
			if (
				item.type === 'parentheses' &&
				item.value.length === 1 &&
				next?.type === 'keyword' &&
				/^(AND|OR|NOT)$/.test(next.value) &&
				optimized.length === 1
			) {
				result.push({ ...item, value: optimized });
			} else {
				result.push(...optimized);
			}
		}
		return result;
	};
	const optimize = (e      )         => {
		switch (e.type) {
			case 'comment':
				return e.value ? [e] : [];
			case 'parentheses': {
				const value = optimizeList(e.value);
				// Parentheses can protect operator-looking keywords, e.g. `a (OR) b`.
				if (value.length === 1 && value[0]?.type === 'keyword' && /^(AND|OR|NOT)$/.test(value[0].value)) {
					return [{ ...e, value }];
				}
				if (value.length < 2) return value;
				return [{ ...e, value }];
			}
			case 'logical': {
				// comments only make sense between list items, not as an operand
				const value = optimizeList(e.value)
					.filter((v) => v.type !== 'comment')
					.flatMap((v) => (v.type === 'logical' && v.operator === e.operator ? v.value : [v]));
				if (value.length < 2) return value;
				return [{ ...e, value }];
			}
			case 'not': {
				const inner = optimize(e.value).filter((v) => v.type !== 'comment');
				if (!inner.length) return [];
				// a group of several expressions stays grouped under NOT
				const value       = inner.length === 1 ? inner[0] : { type: 'parentheses', value: inner };
				switch (value.type) {
					case 'not':
						return [value.value];
					case 'keyword': {
						if (/^(AND|OR|NOT)$/.test(value.value)) break;
						// only when the toggled keyword can be written: `--a` (negated `-a`) or `a(b` can not
						const toggled = toggle(value);
						if (!value.exact) {
							try {
								if (!deepEqual(parse(formatSearch([toggled])), [toggled])) break;
							} catch {
								break;
							}
						}
						return optimize(toggled);
					}
					case 'compare':
						return optimize(toggle(value));
				}
				return [{ ...e, value }];
			}
			case 'compare': {
				const negated = e.negative && NEGATE[e.operator                       ];
				if (negated) {
					const { negative: _, ...rest } = e;
					return [{ ...rest, operator: negated }            ];
				}
				return [e];
			}
			case 'keyword':
				return [e];
		}
	};

	let last = expr;
	while (true) {
		const next = optimizeList(last);
		if (deepEqual(last, next)) return next;
		last = next;
	}
}

function toggle                                  (e   )    {
	const { negative, ...rest } = e;
	return (negative ? rest : { ...rest, negative: true })     ;
}

return optimizeSearchExpr;
}
