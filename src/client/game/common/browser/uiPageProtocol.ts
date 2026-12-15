/**
 * Wire protocol between the game client and a CEF page (RAGE:MP and VIMP).
 * The page half lives in `src/ui/UiBridge.ts` (`UiBridgeChannel`, page globals); both halves must match,
 * `test/ui-bridge.test.cjs` checks it.
 */
export const UI_PAGE_CHANNEL = {
  /** Page → client: `{ eventName, args }` JSON envelope of a client event. */
  ClientEvent: "api:client:event:emit",
  /** Page → client: `{ eventName, args }` JSON envelope of an event for the server. */
  ServerEvent: "api:server:event:emit",
  /** Page RPC to the client: envelope event `(requestId, method, ...params)`. */
  ClientRpcCall: "api:client:rpc:call",
  /** Page RPC to the server: envelope event `(requestId, method, ...params)`. */
  ServerRpcCall: "api:server:rpc:call",
  /** Game RPC to the page: client event `({ from, requestId, method, params })`. */
  RpcRequest: "rpc:request",
  /** Page answer to a game RPC: envelope event `(requestId, { result } | { error })`. */
  RpcResponse: "rpc:response",
} as const;

/** Page globals the client calls through browser `execute`. */
export const UI_PAGE_GLOBAL = {
  ClientEvent: "__receive_client_event",
  ServerEvent: "__receive_server_event",
  RpcAnswer: "__proceed_rpc",
} as const;
