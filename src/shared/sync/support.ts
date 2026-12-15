/** Things rock-mod keeps in sync on its own. A new one needs a row in `SYNC_SUPPORT` or the build fails. */
export type SyncFeature = "attachments";

export type SyncPlatform = "RageMP" | "VIMP" | "RockSandbox" | "AltV" | "Mock";

export type SyncEntityKind = "player" | "ped" | "vehicle";

/** `native`: the platform syncs it; `fallback`: rock-mod net data plus its client applier; `none`: not shown. */
export type SyncMode = "native" | "fallback" | "none";

/** Where the entry was confirmed: seen in game, read in code only, or not checked. */
export type SyncVerified = "game" | "code" | "no";

export interface ISyncSupportEntry {
  readonly mode: SyncMode;
  readonly reason: string;
  readonly verified: SyncVerified;
}

export type SyncSupportTable = {
  readonly [F in SyncFeature]: {
    readonly [P in SyncPlatform]: { readonly [K in SyncEntityKind]: ISyncSupportEntry };
  };
};

const NO_PED_ATTACHMENTS: ISyncSupportEntry = {
  mode: "none",
  reason: "attachments are delivered for players and vehicles only",
  verified: "code",
};

const RAGE_FALLBACK: ISyncSupportEntry = {
  mode: "fallback",
  reason: "shared variable and the rock-mod client applier; RAGE has no server attach",
  verified: "code",
};

export const SYNC_SUPPORT: SyncSupportTable = {
  attachments: {
    VIMP: {
      player: {
        mode: "native",
        reason:
          "server objects on attachTo, destroyed when they drop off; stream meta and the client applier " +
          "without vimp.supportsEntityAttach, for several bone names or when the server refuses (object pool full)",
        verified: "code",
      },
      ped: NO_PED_ATTACHMENTS,
      vehicle: {
        mode: "native",
        reason:
          "server objects on attachTo, destroyed when they drop off; stream meta and the client applier " +
          "without vimp.supportsEntityAttach, for several bone names or when the server refuses",
        verified: "code",
      },
    },
    RageMP: {
      player: RAGE_FALLBACK,
      ped: NO_PED_ATTACHMENTS,
      vehicle: RAGE_FALLBACK,
    },
    RockSandbox: {
      player: {
        mode: "none",
        reason: "client objects cannot be attached to a ped; the platform uses player props instead",
        verified: "code",
      },
      ped: NO_PED_ATTACHMENTS,
      vehicle: { mode: "none", reason: "the platform has no attached objects", verified: "code" },
    },
    AltV: {
      player: { mode: "none", reason: "the alt:V client is not implemented", verified: "no" },
      ped: NO_PED_ATTACHMENTS,
      vehicle: { mode: "none", reason: "the alt:V client is not implemented", verified: "no" },
    },
    Mock: {
      player: { mode: "fallback", reason: "net data only, there is no client", verified: "code" },
      ped: NO_PED_ATTACHMENTS,
      vehicle: { mode: "fallback", reason: "net data only, there is no client", verified: "code" },
    },
  },
};

const SYNC_FEATURES = Object.keys(SYNC_SUPPORT) as SyncFeature[];

const SYNC_ENTITY_KINDS: readonly SyncEntityKind[] = ["player", "ped", "vehicle"];

export function getSyncSupport(feature: SyncFeature, platform: SyncPlatform, kind: SyncEntityKind): ISyncSupportEntry {
  return SYNC_SUPPORT[feature][platform][kind];
}

/** Lines for the start-up log: every feature that is not native on the platform. */
export function describeSyncSupport(platform: SyncPlatform): string[] {
  const lines: string[] = [];
  for (const feature of SYNC_FEATURES) {
    for (const kind of SYNC_ENTITY_KINDS) {
      const entry = getSyncSupport(feature, platform, kind);
      if (entry.mode === "native") continue;
      lines.push(`${feature} for ${kind}: ${entry.mode} (${entry.reason}; verified: ${entry.verified})`);
    }
  }
  return lines;
}

export function logSyncSupport(side: "client" | "server", platform: SyncPlatform): void {
  const lines = describeSyncSupport(platform);
  if (lines.length === 0) return;
  console.log(`[rock-mod:${side}] sync on ${platform}:\n  ${lines.join("\n  ")}`);
}

const warnedUnsupported = new Set<string>();

/** Warns once per feature and entity kind that a call was dropped because the platform does not show it. */
export function warnSyncUnsupported(
  side: "client" | "server",
  feature: SyncFeature,
  platform: SyncPlatform,
  kind: SyncEntityKind,
): void {
  const key = `${feature}:${kind}`;
  if (warnedUnsupported.has(key)) return;
  warnedUnsupported.add(key);
  const entry = getSyncSupport(feature, platform, kind);
  console.warn(`[rock-mod:${side}] ${feature} for ${kind} is not shown on ${platform}: ${entry.reason}`);
}
