/**
 * Combat mechanisms the platform applies on the server. Where a flag is `false` the weapon and
 * health-recharge methods return `false` or `null`. Check `invincible` and `autoRespawn`
 * before calling the corresponding methods.
 */
export interface IServerCombatCapabilities {
  /** `IPlayer.getWeaponAmmo` reports the owned weapon's total. */
  readonly weaponAmmo: boolean;
  /** `IPlayer.setWeaponClip` and `getWeaponClip` both work (on RAGE through the player's client). */
  readonly weaponClip: boolean;
  /** `IPlayer.setCurrentWeapon` puts an owned weapon in hand. */
  readonly currentWeapon: boolean;
  /** `IPlayer.giveWeaponComponent` / `removeWeaponComponent`; the owner and players streaming it see them. */
  readonly weaponComponents: boolean;
  /** `IPlayer.healthRecharge` / `setHealthRecharge`. */
  readonly healthRecharge: boolean;
  /** `IPlayer.setInvincible` blocks damage on the server, not only on the player's client. */
  readonly invincible: boolean;
  /** `IPlayer.autoRespawn` / `setAutoRespawn`. */
  readonly autoRespawn: boolean;
  /** `rm::playerDamageRequest` fires; without it the event never fires. */
  readonly damageRequest: boolean;
  /** `rm::playerWeaponShot` fires; without it the event never fires. */
  readonly weaponShot: boolean;
  /** `rm::playerWeaponShotCheck` fires; without it the event never fires. */
  readonly weaponShotCheck: boolean;
  /** `rm::playerWeaponClip` fires after each shot (on RAGE reported by the shooter's client); missing = no. */
  readonly weaponClipReport?: boolean;
}

/** Client-controlled peds. Where a flag is `false` the option is ignored and the methods are no-ops. */
export interface IServerPedCapabilities {
  /** `IPedCreateOptions.dynamic` creates a ped simulated by a controller client. */
  readonly dynamic: boolean;
  /** `IPed.controller` / `setController` work. */
  readonly controller: boolean;
  /** `rm::pedControllerChange` fires on the server; without it the event never fires. */
  readonly controllerChange: boolean;
}

/** Server freeze/collision policy of a player. Where a flag is `false` the methods throw. */
export interface IServerPlayerCapabilities {
  /** `IPlayer.frozen` / `freezePosition`. */
  readonly freeze: boolean;
  /** `IPlayer.collisionEnabled` / `setCollision`. */
  readonly collision: boolean;
  /** `IPlayer.collisionWithPlayers` / `setCollisionWithPlayers`. */
  readonly collisionWithPlayers: boolean;
  /** `IPlayer.invincible` / `setInvincible`; `combat.invincible` tells whether the server holds it. */
  readonly invincible: boolean;
}

/** Server vehicle state every streaming client holds. Where a flag is `false` the methods return `false`. */
export interface IServerVehicleCapabilities {
  /** `IVehicle.breakDoor`, `setTyreState`, `removeWheel`, `removeWindow`, `removeBumper`, `setEnvEffScale`. */
  readonly partDamage: boolean;
  /** `IVehicle.setFrozen`. */
  readonly freeze: boolean;
}

export interface IServerCapabilities {
  readonly peds: IServerPedCapabilities;
  readonly vehicles: IServerVehicleCapabilities;
  readonly players: IServerPlayerCapabilities;
  /**
   * `null` while not yet known: a VIMP server without `vimp.players.supports` shows its combat API
   * only on a player object, from the first `rm::playerConnected` on. Other platforms never return `null`.
   * Subscribing to combat events needs no flag: where an event does not exist it never fires.
   */
  readonly combat: IServerCombatCapabilities | null;
}
