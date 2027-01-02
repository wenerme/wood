# Anthropic native shared provider error workflow

Pinned official anthropics/anthropic-sdk-python d95e7cfb36b3e0096bb969283ec6e069e849c8b1, actual observed shared type source:
- error_response.py a3ee673e39cfed94a00ad2561a4efd61ac816cd2
- error_object.py 68699bcdd147665f9ee9abb5a2f3cc2417964ad1
- invalid_request_error_object.py 7b2c274a13663185ff38ef744a6159f2de1a1979
- authentication_error_object.py 3d5efe61ea0bdad632a2e88e40bc21d200ae33c0
- billing_error_object.py 0fd0540afa02452f7243d27852bf5f8a44b1991a
- permission_error_object.py 8620b190344efb934715b5c112a0ee9767ab56e7
- not_found_error_object.py 348899288a384353d47fab97bb930fe55e2af83d
- rate_limit_error_object.py 28c657b0d67d1a623c208749e13b8c1923537a71
- gateway_timeout_error_object.py 23f4af09b9df7de3ff8b25573f73792cd73bf4f6
- api_error_object.py ec1bf0476b36a04b08d3d014be40b94a6c16843e
- overloaded_error_object.py 5c5105b3c74925b3ac18e33734577cf5cc2cdd89

All nine known error object variants share required message and unique type; model typed open ApiErrorKind, ApiError and ErrorResponse under wood.api.anthropic. Timeout wire literal is timeout_error, not gateway_timeout_error. This is a provider-native data contract, not a retry/status classifier or executor. Unknown categories and nested/root extension fields retained, exact numeric unknowns, request_id missing/null/empty distinct. Existing legacy MessagesError retains raw wire while adding typed/from_typed conversion and delegates validation. Existing MessagesStreamError string kind public API remains; canonical ErrorResponse codec shared via typed/from_typed adapters. Collector fault preserves typed classification through same envelope. No provider calls or retry decisions.

Direct typed construction and independent canonical golden for all nine categories plus envelope, legacy/stream interoperability and collector fault, extension collision/malformed known fields. External importer probe. Actual repository target_ids/evidence_exists checked using canonical wire_name, 48 changes in conditional proposal expected (46 new and 2 upgrades from partial); 3 prior implemented envelope sites untouched. No compiler/root edits.
