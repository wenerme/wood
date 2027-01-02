# Stored Chat Completions native schema slice

Pinned actual official openai-python 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- chat/chat_completion_deleted.py blob 66c23e2d6e3a9c941a9fb80cc321d1cb2e1d4fb9
- chat/completion_list_params.py 09dd27809a018a8af782997f43d7038aa33db9cd
- chat/completion_update_params.py 52b983ae21c0030be4cf8a85ee79be7bded1656c
- chat/completions/message_list_params.py b3c3ebf0d67530264246ff2ff2526e3bf51ba1a2
- chat/chat_completion_store_message.py 66eea9db1c554078e7a34c755c35f2a31aab6553
- chat/chat_completion_message.py a3064da854e1cddc0ddc25e16fc2a2d0ae7d1dcc
- chat/chat_completion_content_part_text.py 679b3579b0b2586a2d0498578363c38cbec8d7bf
- chat/chat_completion_content_part_image.py bc543b3de4c94b148ef8fb9b82529b1b307c6ea1
- pagination.py db32a2438126e158b69abc12997c96b7ba24149b
- resources/chat/completions/messages.py ce8b8f0dad40320aaa29f81f9a6f3e4c8a13a69a

Official HTTP references checked 2027-01-02:
- https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/list/
- https://developers.openai.com/api/reference/resources/chat/subresources/completions/subresources/messages/methods/list

SDK generic cursor page declares data plus optional has_more; current HTTP list schemas also document constant list object and nullable first_id/last_id. Preserve SDK-sparse envelope while typing documented HTTP fields. HTTP stored-message docs enumerate all six roles and optional name, nullable string content and text/image/audio/file parts, while the pinned SDK inherits assistant-only role and only text/image content parts. Native stored DTO follows HTTP semantics, retaining inherited optional assistant metadata via existing codecs and distinguishing stored read from outbound message contracts. Each recognized part preserves absent/null payload and nested unknowns; no audio/image or file processing. Known malformed nested payload is rejected. Future roles/parts remain open. Separate metadata string map preserves order, rejects duplicate map keys; nullable-required metadata update distinguishes explicit null and empty map from missing. List query DTOs are data declarations, not GET bodies; no default inventing, no actual network binding or requests. Existing typed Response serves retrieval and update responses. CompletionDeleted is an observed receipt only, not a delete action. Explicit cursor helper returns a provided nonempty last_id only when has_more is true; no inference, automatic paging, or claim of completion from None.

Offline construction and independent canonical fixtures cover query/list/message pagination, updates, deletion receipts, stored content and unknown/malformed fields. External importer probe. Actual inventory script target_ids and evidence_exists verified all 28 candidate sites (7 declarations,14 fields,7 variants) and canonical wire names. Existing create/response metadata call sites untouched, no claim of full schema conversion. Official wire pagination/extra HTTP fields lack pinned SDK site targets; no inflated coverage. No compiler/root edits.
