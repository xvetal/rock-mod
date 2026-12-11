/** Combat mechanisms the platform applies on the client; where a flag is `false` the method returns `false`. */
export interface IClientCombatCapabilities {
  /** `game.weapon.setNoAutoReload(true)` can be applied (the game build may still refuse it). */
  readonly noAutoReload: boolean;
  /** `game.weapon.setNoAutoSwap(true)` can be applied (the game build may still refuse it). */
  readonly noAutoSwap: boolean;
  /** `rm::playerWeaponShot` fires for the local player. */
  readonly weaponShot: boolean;
  /**
   * `rm::outgoingDamage` and `rm::incomingDamage` fire. On VIMP they fire after the damage is applied, and outgoing
   * damage covers players and peds only.
   */
  readonly damageEvents: boolean;
  /** `cancel()` in a damage event prevents the damage; otherwise it is already applied. */
  readonly damageCancel: boolean;
}

/** Client-controlled peds, see the server `capabilities.peds`. */
export interface IClientPedCapabilities {
  /** `rm::pedControllerChange` fires; without it the event never fires. */
  readonly controllerChange: boolean;
}

export interface IClientPlayerCapabilities {
  /** The platform plays a player's server animation, at its current phase, for clients that stream the player in later. */
  readonly lateStreamAnimation: boolean;
}

export interface IClientInputCapabilities {
  /** `rm::click` fires for mouse clicks while the cursor is shown. */
  readonly click: boolean;
}

export interface IClientBrowserCapabilities {
  /** `rm::browserDomReady` fires when a browser page finishes loading. */
  readonly domReady: boolean;
}

export interface IClientNetCapabilities {
  /** `net.rpc.emitServer` reaches the server; otherwise it rejects and requests go over `net.events`. */
  readonly rpcToServer: boolean;
  /**
   * Where synced entity data is readable: `global` for every entity known to the client,
   * `stream` only while the entity is streamed in (data handlers fire again on stream-in).
   */
  readonly sharedDataScope: "global" | "stream";
}

/** What the entity overlay draws; an unsupported style field is ignored. */
export interface IClientEntityOverlayCapabilities {
  /** `contour` follows the silhouette; otherwise every shape is drawn as `box`. */
  readonly contour: boolean;
  /** `throughWalls` shows the overlay over hiding geometry. */
  readonly throughWalls: boolean;
  /** `width` and blur change the look. */
  readonly width: boolean;
  /** `fill` tints the entity. */
  readonly fill: boolean;
  /** `contour` also follows peds; otherwise peds get `box`. */
  readonly peds: boolean;
  /** `layer` orders batches; otherwise the order is the platform's. */
  readonly layer: boolean;
  /** `outerColor`/`outerWidth` draw a second line. */
  readonly outerLine: boolean;
  /** `progress` fills the contour. */
  readonly progress: boolean;
  /** `flash()` runs on the platform's clock. */
  readonly flash: boolean;
  /** `occluded` draws stripes over the part hidden by geometry. */
  readonly occludedPattern: boolean;
}

export interface IClientGraphicsCapabilities {
  readonly entityOverlay: IClientEntityOverlayCapabilities;
}

export interface IClientCapabilities {
  readonly combat: IClientCombatCapabilities;
  readonly peds: IClientPedCapabilities;
  readonly players: IClientPlayerCapabilities;
  readonly input: IClientInputCapabilities;
  readonly browser: IClientBrowserCapabilities;
  readonly net: IClientNetCapabilities;
  readonly graphics: IClientGraphicsCapabilities;
}
