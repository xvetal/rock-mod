import { type RockSandboxConnection, type RockSandboxPlayer } from "@rock-sandbox/types/server";

type NativeSession = RockSandboxConnection | RockSandboxPlayer;

// ABI 57 fields are absent on older hosts and in @rock-sandbox/types 0.7.0.
export function isSecureTransport(session: NativeSession): boolean {
  return "isSecure" in session && session.isSecure === true;
}

export function verifiedSubject(session: NativeSession): string | null {
  if (!isSecureTransport(session) || !("verifiedId" in session)) return null;
  const id = session.verifiedId;
  return typeof id === "string" && id.length > 0 ? id : null;
}
