# Native shared Responses conversation reference

Pinned SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- response_create_params.py c5beae110eebae3b17a177dcab07b8677a8c22e8
- input_token_count_params.py 19668d8f447ad76e07ca542ad88be64f893a1aa1
- response_conversation_param_param.py ba43d8d7c808d77959e98212a8946d36c9d49eb2
- response.py e8855f143d4fc356b5e09e25486174bb35511041
Sources: https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/ plus filenames.

Promotes same wire types from route-specific CountConversation/Reference
to canonical ConversationInput/ConversationReference, avoiding duplicate
representations. Intentional source naming migration; old count fields
retain exact values/wire codec, and one existing direct constructor test
is updated. Create request and count support ID string or object reference,
response uses object reference only. Unknown object members and duplicate
extension members preserve order and number lexemes. Known malformed id
types/duplicates fail structural decode; field absence/null and empty string
remain distinct. No conversation loading, retrieval, session, network, or
provider action.

This overlay's canonical CreateRequest template **depends on verified request
controls overlay**, preserving the previous background_options and
context_management promotion. Deterministic targeted generator check passes.
Actual Blood compiler not yet run. Existing 3 count coverage sites have old
markers pointing to renamed declarations; proposal includes 6 exact marker
migrations, not additional coverage. New conditional coverage is limited
to tested count/create/response native declarations/fields/union sites.
