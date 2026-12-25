#!/bin/sh
set -e
webu_request() {
  curl --fail-with-body --silent --show-error 'https://webs.creative-int.com/mcp' \
    --header 'Accept: application/json, text/event-stream' \
    --header 'Content-Type: application/json' \
    --header "Authorization: Bearer ${WEBS_API_TOKEN:?is not set. Create a token in Webu under Connect}" \
    --data "$1" && echo
}
webu_request '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'
webu_request '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"readiness","arguments":{}}}'
