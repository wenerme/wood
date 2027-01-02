// Optional developer-only reference. Production Blood does not depend on JS.
import { readFileSync, writeFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import * as fc from 'fast-check';

export const seed = 0x574f4f44;
const maximum = (1n << 64n) - 1n;
export const replayUrl = new URL('../../pkg/api/openai/responses/usage_details_properties_tests.blood', import.meta.url);

// Independently authored restricted wire contract. JS/Ajv corpus stays
// in safe integer range; full u64 and unknown lexical values use BigInt.
const ajv = new Ajv2020({ strict: false });
const safeSchema = {
  type: 'object',
  properties: {
    cached_tokens: { type: ['integer', 'null'], minimum: 0 },
    cache_write_tokens: { type: ['integer', 'null'], minimum: 0 },
    cache_write_tokens_details: { type: ['object', 'null'] },
  },
  additionalProperties: true,
};
const validate = ajv.compile(safeSchema);
type SafeCase = Record<string, unknown>;
const scalar = fc.oneof(
  fc.constant(null), fc.integer({ min: -10, max: 100 }),
  fc.constantFrom(0.5, false, true, '', '雪'), fc.array(fc.integer({ min: 0, max: 2 }), { maxLength: 3 }),
);
const detail = fc.oneof(scalar, fc.record({ future: scalar }));
const fields = fc.tuple(fc.boolean(), scalar, fc.boolean(), scalar, fc.boolean(), detail, scalar);
const caseArb = fields.map(([hasRead, read, hasWrite, write, hasDetails, details, vendor]): SafeCase => ({
  ...(hasRead ? { cached_tokens: read } : {}),
  ...(hasWrite ? { cache_write_tokens: write } : {}),
  ...(hasDetails ? { cache_write_tokens_details: details } : {}),
  future: vendor,
}));
function acceptedByContract(value: SafeCase): boolean {
  const numberField = (key: string) =>
    !(key in value) || value[key] === null ||
    (typeof value[key] === 'number' && Number.isInteger(value[key]) && value[key] >= 0);
  const d = value.cache_write_tokens_details;
  return numberField('cached_tokens') && numberField('cache_write_tokens') &&
    (!('cache_write_tokens_details' in value) || d === null || (typeof d === 'object' && !Array.isArray(d)));
}

// Actual fast-check property: failures shrink in JS with seed and path.
// The generated Native corpus is independently replayed by Blood.
export async function assertReferenceProperty() {
  await fc.assert(fc.property(caseArb, value => validate(value) === acceptedByContract(value)), {
    seed, numRuns: 256,
  });
}
export async function safeCases() {
  const anchors: SafeCase[] = [
    {}, { cached_tokens: null }, { cached_tokens: 0, cache_write_tokens: 0 },
    { cached_tokens: 1, cache_write_tokens_details: { future: false } },
    { cache_write_tokens_details: null }, { cache_write_tokens_details: [] },
    { cached_tokens: -1 }, { cached_tokens: 1.5 }, { cache_write_tokens: '0' },
    { cached_tokens: Number.MAX_SAFE_INTEGER, future: null },
  ];
  return [...anchors, ...await fc.sample(caseArb,{ seed, numRuns:64 })].map(value => ({
    raw: JSON.stringify(value), accepted: validate(value) === true,
  }));
}

export async function exactCases() {
  const anchors = [0n,1n,(1n<<53n)-1n,1n<<53n,(1n<<53n)+1n,maximum-1n,maximum];
  const samples = await fc.sample(fc.bigInt({min:0n,max:maximum}),{seed:seed+1,numRuns:24});
  return [...anchors,...samples].map((value,index) => {
    const n=value.toString(10);
    // Unknown lexical data has arbitrary precision and duplicate unknown
    // members. No JS parse/number conversion occurs.
    const opaque=`${n}.000e+2`;
    const suffix=`,"future":${opaque},"future":null`;
    const nullable=index%2===0 ? ',"cache_write_tokens":null' : '';
    return {
      count:n, clear:index%2===0,
      raw:`{"cached_tokens":${n}.00${nullable}${suffix}}`,
      canonical:`{"cached_tokens":${n}${nullable}${suffix}}`,
      modified:`{"cached_tokens":0${nullable}${suffix}}`,
    };
  });
}
const quote=(s:string) => JSON.stringify(s);
export async function renderUsageReplay(): Promise<string> {
  const safe=(await safeCases()).map(({raw,accepted})=>`        SafeUsageCase{raw:${quote(raw)},accepted:${accepted}},`).join('\n');
  const exact=(await exactCases()).map(({count,clear,raw,canonical,modified})=>
    `        ExactUsageCase{count:${count}u64,clear:${clear},raw:${quote(raw)},canonical:${quote(canonical)},modified:${quote(modified)}},`).join('\n');
  return `// Generated from tests/reference/usage-details-properties.ts.
// fast-check seed 0x574f4f44, Ajv safe-number oracle; BigInt lexical goldens.
// Regenerate: node tests/reference/usage-details-properties.ts
namespace wood.api.openai.responses

priv struct SafeUsageCase {
    raw:str
    accepted:bool
}
priv struct ExactUsageCase {
    count:u64
    clear:bool
    raw:str
    canonical:str
    modified:str
}

test "fast-check and Ajv safe integer InputTokensDetails property corpus" {
    let schema=wood.jsonschema.Schema.from_type<InputTokensDetails>()?
    for row in [
${safe}
    ] {
        let dto:Option<InputTokensDetails> = try InputTokensDetails.decode(row.raw)
        let parsed=wood.api.wire.parse_object(row.raw)?
        let validation:Result<(),wood.jsonschema.ValidationError> = try wood.jsonschema.validate(schema,parsed,8192u64)
        assert dto.is_some()==row.accepted
        assert (!validation.is_err())==row.accepted
    }
}

test "fast-check BigInt exact u64 optionality and unknown lexical modification corpus" {
    for row in [
${exact}
    ] {
        let dto=InputTokensDetails.decode(row.raw)?
        assert dto.cached_tokens==.Set{value:row.count}
        if row.clear {assert dto.cache_write_tokens is .Clear}
        else {assert dto.cache_write_tokens is .Unchanged}
        assert dto.encode()?==row.canonical
        dto.cached_tokens=.Set{value:0}
        assert dto.encode()?==row.modified
    }
}
`;
}
export async function verifyUsageReplay() {
  return readFileSync(replayUrl,'utf8')===await renderUsageReplay();
}
if (import.meta.main) {
  await assertReferenceProperty();
  writeFileSync(replayUrl,await renderUsageReplay());
}
