import {
  type IWeaponDamageProfile,
  type IWeaponState,
  type IPlayer,
  type ISafeMove,
  type ICustomization,
  type LineOfSightResult,
} from "../../common/player/IPlayer";
import {
  type IHeadBlend,
  type IPlayerAppearance,
  type IPlayerAppearanceCommands,
  type IPlayerAppearanceInput,
} from "../../common/player/IPlayerAppearance";
import { type IVehicle } from "../../common/vehicle/IVehicle";
import { type IVector3D } from "../../../../shared/common/utils/math/Vectors";
import { type IServerToClientEvents } from "../../../../shared";
import { type IClientRPCList } from "../../../../shared/net/common/rpc/types";
import { wrapVehicle } from "../vehicle/RockSandboxVehicle";
import { RockSandboxEntity } from "../entity/RockSandboxEntity";
import { isSecureTransport, verifiedSubject } from "../../../internal/rockSandboxSecurity";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";
import { type RockSandboxPlayer as NativePlayer, type RockSandboxVector3 } from "@rock-sandbox/types/server";
import { BaseObjectType } from "../../../../shared";
import { Vector3D } from "../../../../shared/common/utils/math/Vectors";

/** Weapon names RockSandbox supports, with their short forms. */
const SANDBOX_WEAPONS: readonly string[] = [
  "weapon_pistol",
  "weapon_smg",
  "weapon_pumpshotgun",
  "pistol",
  "mp5",
  "shotgun",
];

export function nativePlayerPosition(position: RockSandboxVector3): RockSandboxVector3 {
  // Leave invalid values to native validation, including a non-number that unary minus would coerce.
  if (!position) return position;
  const { x, y, z } = position;
  return { x, y: z, z: typeof y === "number" ? -y : y };
}

function sdkPlayerPosition({ x, y, z }: RockSandboxVector3): IVector3D {
  return new Vector3D(x, -z, y);
}

function placementResult(point: RockSandboxVector3 | null): IVector3D | null {
  return point === null ? null : sdkPlayerPosition(point);
}

// Earlier supported releases of @rock-sandbox/types lack some physics methods.
type PlayerWithPhysicsQueries = NativePlayer & {
  readonly restoreDeadSafe?: (
    position: RockSandboxVector3,
    dimension: number,
    radius: number,
  ) => Promise<RockSandboxVector3 | null>;
  readonly checkLineOfSight?: (target: NativePlayer, maxDistance: number) => Promise<LineOfSightResult>;
  readonly moveSafe?: (anchorId: number, radius: number) => Promise<ISafeMove<RockSandboxVector3> | null>;
};

export class RockSandboxPlayer extends RockSandboxEntity implements IPlayer {
  public override get model(): number {
    return this._nativePlayer.modelHash;
  }

  public override setModel(value: string): void {
    this._nativePlayer.setModel(value);
  }

  public override getNetData(name: string): unknown {
    return this._nativePlayer.getNetData(name);
  }

  public override setNetData(name: string, value: unknown): void {
    this._nativePlayer.setNetData(name, value);
  }

  private readonly _nativePlayer: NativePlayer;

  public readonly clearHairColor?: NativePlayer["clearHairColor"];

  public readonly spawnSafe?: NonNullable<IPlayer["spawnSafe"]>;

  public readonly restoreDeadSafe?: NonNullable<IPlayer["restoreDeadSafe"]>;

  public readonly checkLineOfSight?: NonNullable<IPlayer["checkLineOfSight"]>;

  public readonly moveSafe?: NonNullable<IPlayer["moveSafe"]>;

  public constructor(player: NativePlayer) {
    super();
    this._nativePlayer = player;
    if (typeof player.clearHairColor === "function") {
      this.clearHairColor = player.clearHairColor.bind(player);
    }
    if (typeof player.spawnSafe === "function") {
      const spawn = player.spawnSafe.bind(player);
      this.spawnSafe = (position, dimension, radius): Promise<IVector3D | null> =>
        spawn(position === null ? null : nativePlayerPosition(position), dimension, radius).then(placementResult);
    }
    const host: PlayerWithPhysicsQueries = player;
    if (typeof host.restoreDeadSafe === "function") {
      const restore = host.restoreDeadSafe.bind(host);
      this.restoreDeadSafe = (position, dimension, radius): Promise<IVector3D | null> =>
        restore(nativePlayerPosition(position), dimension, radius).then(placementResult);
    }
    if (typeof host.checkLineOfSight === "function") {
      const check = host.checkLineOfSight.bind(host);
      this.checkLineOfSight = (target, maxDistance): Promise<LineOfSightResult> => {
        if (!(target instanceof RockSandboxPlayer)) {
          throw new TypeError("checkLineOfSight requires a RockSandbox server player");
        }
        return check(target._nativePlayer, maxDistance);
      };
    }
    if (typeof host.moveSafe === "function") {
      const move = host.moveSafe.bind(host);
      this.moveSafe = (anchorId, radius): Promise<ISafeMove | null> =>
        move(anchorId, radius).then((receipt) =>
          receipt === null
            ? null
            : Object.freeze({
                position: sdkPlayerPosition(receipt.position),
                isCurrent: (): boolean => receipt.isCurrent(),
                returnSafe: (): Promise<IVector3D | null> => receipt.returnSafe().then(placementResult),
              }),
        );
    }
  }

  public override get id(): number {
    return this._nativePlayer.id;
  }

  public override get type(): BaseObjectType {
    return BaseObjectType.Player;
  }

  public override get isExists(): boolean {
    return this._nativePlayer.isExists;
  }

  public override get position(): IVector3D {
    return sdkPlayerPosition(this._nativePlayer.position);
  }

  public override setPosition(value: IVector3D): void {
    this._nativePlayer.setPosition(nativePlayerPosition(value));
  }

  public override get dimension(): number {
    return this._nativePlayer.dimension;
  }

  public override setDimension(value: number): void {
    this._nativePlayer.setDimension(value);
  }

  public get name(): string {
    return this._nativePlayer.name;
  }

  public get socialClub(): string {
    return this._nativePlayer.profileId;
  }

  public get isSecure(): boolean {
    return isSecureTransport(this._nativePlayer);
  }

  public get verifiedId(): string | null {
    return verifiedSubject(this._nativePlayer);
  }

  public get heading(): number {
    return this._nativePlayer.heading;
  }

  public get health(): number {
    return this._nativePlayer.health;
  }

  public get armour(): number {
    return this._nativePlayer.armour;
  }

  public get autoRespawn(): boolean {
    return this._nativePlayer.autoRespawn;
  }

  public get clientTransformEnabled(): boolean {
    return this._nativePlayer.clientTransformEnabled;
  }

  public setClientTransformEnabled(enabled: boolean): void {
    this._nativePlayer.setClientTransformEnabled(enabled);
  }

  public get collisionEnabled(): boolean {
    return this._nativePlayer.collisionEnabled;
  }

  public setCollision(enabled: boolean, keepPhysics: boolean): void {
    this._nativePlayer.setCollision(enabled, keepPhysics);
  }

  public get frozen(): boolean {
    return this._nativePlayer.frozen;
  }

  public freezePosition(frozen: boolean): void {
    this._nativePlayer.freezePosition(frozen);
  }

  public get passiveMode(): boolean {
    return this._nativePlayer.passiveMode;
  }

  public setPassiveMode(enabled: boolean): void {
    this._nativePlayer.setPassiveMode(enabled);
  }

  public get invincible(): boolean {
    return this._nativePlayer.invincible;
  }

  public setInvincible(enabled: boolean): void {
    this._nativePlayer.setInvincible(enabled);
  }

  public get healthRecharge(): number | null {
    return null;
  }

  public setHealthRecharge(_multiplier: number): boolean {
    return false;
  }

  public get collisionWithPlayers(): boolean {
    return this._nativePlayer.collisionWithPlayers;
  }

  public setCollisionWithPlayers(enabled: boolean): void {
    this._nativePlayer.setCollisionWithPlayers(enabled);
  }

  public get isDead(): boolean {
    return this._nativePlayer.isDead;
  }

  public get ip(): string {
    // Hosts before ABI 52 do not expose the peer address.
    return this._nativePlayer.ip ?? "";
  }

  public get serial(): string {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.serial");
  }

  public get vehicle(): IVehicle | null {
    const vehicle = this._nativePlayer.vehicle;
    return vehicle === null ? null : wrapVehicle(vehicle);
  }

  public get seat(): number {
    return this._nativePlayer.seat;
  }

  public get weapon(): number {
    return this._nativePlayer.weapon;
  }

  public get weaponAmmo(): number {
    return this._nativePlayer.weaponAmmo;
  }

  public get eyeColor(): number {
    // The common getter is numeric; 255 restores the model's original eyes.
    return this.getAppearance().eyeColor ?? 255;
  }

  public get streamedPlayers(): IPlayer[] {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.streamedPlayers");
  }

  public emitEvent<K extends keyof IServerToClientEvents>(
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): void {
    this._nativePlayer.emitEvent<string>(eventName, ...args);
  }

  public emitRPC<K extends keyof IClientRPCList>(
    _rpcName: K,
    ..._args: Parameters<IClientRPCList[K]>
  ): Promise<ReturnType<IClientRPCList[K]>> {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.emitRPC");
  }

  public spawn(position: IVector3D): void {
    this._nativePlayer.spawn({ x: position.x, y: position.z, z: -position.y });
  }

  public setName(name: string): void {
    this._nativePlayer.setName(name);
  }

  public setHeading(value: number): void {
    this._nativePlayer.setHeading(value);
  }

  public setAutoRespawn(enabled: boolean): void {
    this._nativePlayer.setAutoRespawn(enabled);
  }

  public setHealth(value: number): void {
    this._nativePlayer.setHealth(value);
  }

  public setArmour(value: number): void {
    this._nativePlayer.setArmour(value);
  }

  public setWeaponAmmo(weapon: string, ammo: number): void {
    this._nativePlayer.setWeaponAmmo(weapon, ammo);
  }

  public equipWeapon(weapon: string, ammo: number, damage?: IWeaponDamageProfile): bigint {
    return this._nativePlayer.equipWeapon(weapon, ammo, damage);
  }

  public addWeaponAmmo(weapon: string, ammo: number, revision: bigint): void {
    this._nativePlayer.addWeaponAmmo(weapon, ammo, revision);
  }

  public getWeaponState(weapon: string): IWeaponState {
    return this._nativePlayer.getWeaponState(weapon);
  }

  public giveWeapon(weapon: string, ammo: number): void {
    this._nativePlayer.giveWeapon(weapon, ammo);
  }

  public removeWeapon(weapon: string): void {
    this._nativePlayer.removeWeapon(weapon);
  }

  public getWeaponAmmo(weapon: string | number): number | null {
    const state = this._findWeaponState(weapon);
    return state && state.owned ? state.ammo : null;
  }

  /** Reads the clip; RockSandbox cannot set it. */
  public getWeaponClip(weapon: string | number): number | null {
    const state = this._findWeaponState(weapon);
    return state && state.owned ? state.ammoInClip : null;
  }

  public setWeaponClip(_weapon: string | number, _clip: number): boolean {
    return false;
  }

  public setCurrentWeapon(_weapon: string | number): boolean {
    return false;
  }

  public giveWeaponComponent(_weapon: string | number, _component: string | number): boolean {
    return false;
  }

  public removeWeaponComponent(_weapon: string | number, _component: string | number): boolean {
    return false;
  }

  public enableVoiceTo(_player: IPlayer): void {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.enableVoiceTo");
  }

  public disableVoiceTo(_player: IPlayer): void {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.disableVoiceTo");
  }

  public putIntoVehicle(_vehicle: IVehicle, _seat?: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.putIntoVehicle");
  }

  public ejectFromVehicle(): void {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.ejectFromVehicle");
  }

  public getAppearance(): IPlayerAppearance {
    return this._appearance.getAppearance();
  }

  public setAppearance(value: IPlayerAppearanceInput): void {
    this._appearance.setAppearance(value);
  }

  public resetAppearance(): void {
    this._appearance.resetAppearance();
  }

  public setCustomization(data: ICustomization): void {
    this._appearance.setCustomization(data);
  }

  public setHeadBlendData(blend: IHeadBlend): void {
    this._appearance.setHeadBlendData(blend);
  }

  public setFaceFeature(index: number, value: number): void {
    this._appearance.setFaceFeature(index, value);
  }

  public setHeadOverlay(
    overlayID: number,
    index: number,
    opacity: number,
    firstColor: number,
    secondColor: number,
  ): void {
    this._appearance.setHeadOverlay(overlayID, index, opacity, firstColor, secondColor);
  }

  public setHeadOverlayColor(overlayID: number, ramp: number, firstColor: number, secondColor: number): void {
    this._appearance.setHeadOverlayColor(overlayID, ramp, firstColor, secondColor);
  }

  public setEyeColor(colorID: number): void {
    this._appearance.setEyeColor(colorID);
  }

  public setProp(propID: number, drawableID: number, textureID: number): void {
    this._appearance.setProp(propID, drawableID, textureID);
  }

  public clearProp(propID: number): void {
    this._appearance.clearProp(propID);
  }

  public setClothes(componentID: number, drawableID: number, textureID: number, paletteID: number): void {
    this._appearance.setClothes(componentID, drawableID, textureID, paletteID);
  }

  public setHairColor(colorID: number, highlightColorID: number): void {
    this._appearance.setHairColor(colorID, highlightColorID);
  }

  public setDecoration(collection: string, overlay: string): void {
    this._appearance.setDecoration(collection, overlay);
  }

  public removeDecoration(collection: string, overlay: string): void {
    this._appearance.removeDecoration(collection, overlay);
  }

  public clearDecorations(): void {
    this._appearance.clearDecorations();
  }

  private get _appearance(): IPlayerAppearanceCommands {
    const player = this._nativePlayer;
    if (typeof player.getAppearance !== "function") {
      return rockSandboxNotImplemented("server", "RockSandboxPlayer.getAppearance");
    }
    return player;
  }

  public kick(reason?: string): void {
    this._nativePlayer.kick(reason);
  }

  public playAnimation(_dictionary: string, _name: string, _speed: number, _flag: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.playAnimation");
  }

  public stopAnimation(): void {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.stopAnimation");
  }

  public removeFromVehicle(): void {
    return rockSandboxNotImplemented("server", "RockSandboxPlayer.removeFromVehicle");
  }

  /** RockSandbox addresses weapons by name; a hash is matched against the weapons it supports. */
  private _findWeaponState(weapon: string | number): IWeaponState | null {
    if (typeof weapon === "string") {
      return SANDBOX_WEAPONS.includes(weapon.toLowerCase()) ? this._nativePlayer.getWeaponState(weapon) : null;
    }
    const hash = weapon >>> 0;
    for (const name of SANDBOX_WEAPONS) {
      const state = this._nativePlayer.getWeaponState(name);
      if (state.weapon >>> 0 === hash) return state;
    }
    return null;
  }
}

const wrappers = new WeakMap<NativePlayer, RockSandboxPlayer>();

export function wrapPlayer(player: NativePlayer): RockSandboxPlayer {
  const existing = wrappers.get(player);
  if (existing) return existing;
  const wrapper = new RockSandboxPlayer(player);
  wrappers.set(player, wrapper);
  return wrapper;
}
