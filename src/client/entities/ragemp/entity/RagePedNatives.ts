import { RageNativeCallerManager } from "../../../game/ragemp/native/RageNativeCallerManager";

// Same caller as `game.native`: whole-number float arguments are nudged so RageMP passes them as floats.
const natives = new RageNativeCallerManager();

function toNumber(value: unknown): number {
  return typeof value === "number" ? value : Number(value) || 0;
}

/** Ped natives that RageMP has no stable wrapper for; shared by peds and players. */
export const RagePedNatives = {
  setCoordsNoOffset(handle: number, x: number, y: number, z: number): void {
    if (!handle) return;
    natives.callNative("0x239A3351AC1DA385", handle, x, y, z, false, false, false);
  },
  setAsMissionEntity(handle: number): void {
    if (!handle) return;
    natives.callNative("0xAD738C3085FE7E11", handle, true, true);
  },
  setInvincible(handle: number, invincible: boolean): void {
    if (!handle) return;
    natives.callNative("0x3882114BDE571AD4", handle, invincible, false);
  },
  setVelocity(handle: number, x: number, y: number, z: number): void {
    if (!handle) return;
    natives.callNative("0x1C99BB7B6E96D16F", handle, x, y, z);
  },
  isInWater(handle: number): boolean {
    if (!handle) return false;
    return Boolean(natives.callNative("0xCFB0A0D8EDD145A3", handle));
  },
  setCanRagdoll(handle: number, canRagdoll: boolean): void {
    if (!handle) return;
    natives.callNative("0xB128377056A54E2A", handle, canRagdoll);
  },
  setConfigFlag(handle: number, flag: number, value: boolean): void {
    if (!handle) return;
    natives.callNative("0x1913FE4CBF41C463", handle, flag, value);
  },
  setFacialIdleAnim(handle: number, animName: string | null): void {
    if (!handle) return;
    if (animName === null) natives.callNative("0x726256CC1EEB182F", handle);
    else natives.callNative("0xFFC24B988B938B38", handle, animName, null);
  },
  setCanHeadIk(handle: number, canHeadIk: boolean): void {
    if (!handle) return;
    natives.callNative("0xC11C18092C5530DC", handle, canHeadIk);
  },
  setCanPlayAmbientAnims(handle: number, canPlay: boolean): void {
    if (!handle) return;
    natives.callNative("0x6373D1349925A70E", handle, canPlay);
  },
  clearLookAt(handle: number): void {
    if (!handle) return;
    natives.callNative("0x0F804F1DB19B9689", handle);
  },
  getComponentDrawable(handle: number, componentId: number): number {
    return toNumber(natives.callNative("0x67F3780DD425D4FC", handle, componentId));
  },
  getComponentTexture(handle: number, componentId: number): number {
    return toNumber(natives.callNative("0x04A355E041E004E6", handle, componentId));
  },
  getPropDrawable(handle: number, propId: number): number {
    return toNumber(natives.callNative("0x898CC20EA75BACD8", handle, propId, 0));
  },
  getPropTexture(handle: number, propId: number): number {
    return toNumber(natives.callNative("0xE131A28626F81AB2", handle, propId));
  },
  getNumberOfDrawableVariations(handle: number, componentId: number): number {
    return toNumber(natives.callNative("0x27561561732A7842", handle, componentId));
  },
};
