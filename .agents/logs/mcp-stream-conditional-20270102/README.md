# Responses MCP notifications
Source-only overlay based on the verified custom input dispatcher. Actual official source read pinned openai-python 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- response_mcp_call_arguments_delta_event.py blob 54386165d04b17dd5a95b8f68576199d6a3d7e84
- response_mcp_call_arguments_done_event.py blob a70d0b84bf218277be369c97e8485aa6b8116507
- response_mcp_call_completed_event.py blob 29719b8e46f9a354ef64db8b420089a3dbe4b610
- response_mcp_call_failed_event.py blob 7241d6f60bec64c2a4afdc5ce9a1ed6f5b61af93
- response_mcp_call_in_progress_event.py blob 73a3b452c222e2380e89e94c41254ad5a5722f3c
- response_mcp_list_tools_completed_event.py blob a77549452a5e67caa4248fd4008f5d34047654c2
- response_mcp_list_tools_failed_event.py blob 86928cdbcb61f3f42c2dfc8790db6c142e83dbdd
- response_mcp_list_tools_in_progress_event.py blob 4ef204e6ed6fe944c0d5a6491443b3707ed7c22d

All 8 share exact item/output/sequence coordinates. Six status-only variants have no documented result, error, list or argument fields; any such extension stays opaque. Two argument events use distinct inert string keys, delta and arguments, without parsing or execution. Done is full snapshot, not another fragment. Independent direct typed construction, wire fixtures, strict known malformed, opposite-direction extension and unknown future cases. Native dispatcher typed 54/59, remaining 5 shell notification tags untouched opaque. Function collector stays narrow. Candidate 58 site changes (8 declarations,34 fields,8 literals,8 aggregate variants) conditional until testing; no aggregate completeness or execution claim. No compiler or root writes.
