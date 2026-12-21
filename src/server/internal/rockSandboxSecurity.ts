import { type RockSandboxConnectionSecurity } from "@rock-sandbox/types/server";

// Hosts before ABI 57 omit both fields. Only trust an explicit true.
export function isSecureTransport(session: RockSandboxConnectionSecurity): boolean {
  return session.isSecure === true;
}

export function verifiedSubject(session: RockSandboxConnectionSecurity): string | null {
  if (!isSecureTransport(session)) return null;
  const id = session.verifiedId;
  return typeof id === "string" && id.length > 0 ? id : null;
}
