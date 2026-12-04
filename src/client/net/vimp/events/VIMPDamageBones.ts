import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";

/** Ped bone tags (`SKEL_*`) to the ragdoll component numbers RAGE reports as `boneIndex`. */
const COMPONENT_BY_BONE_TAG: ReadonlyMap<number, number> = new Map([
  [0, 0], // SKEL_ROOT
  [11816, 0], // SKEL_Pelvis
  [58271, 1], // SKEL_L_Thigh
  [63931, 2], // SKEL_L_Calf
  [14201, 3], // SKEL_L_Foot
  [2108, 3], // SKEL_L_Toe0
  [51826, 4], // SKEL_R_Thigh
  [36864, 5], // SKEL_R_Calf
  [20781, 6], // SKEL_R_Foot
  [38353, 6], // SKEL_R_Toe0
  [57597, 7], // SKEL_Spine_Root
  [23553, 7], // SKEL_Spine0
  [24816, 8], // SKEL_Spine1
  [24817, 9], // SKEL_Spine2
  [24818, 10], // SKEL_Spine3
  [64729, 11], // SKEL_L_Clavicle
  [45509, 12], // SKEL_L_UpperArm
  [61163, 13], // SKEL_L_Forearm
  [18905, 14], // SKEL_L_Hand
  [10706, 15], // SKEL_R_Clavicle
  [40269, 16], // SKEL_R_UpperArm
  [28252, 17], // SKEL_R_Forearm
  [57005, 18], // SKEL_R_Hand
  [39317, 19], // SKEL_Neck_1
  [31086, 20], // SKEL_Head
  [12844, 20], // IK_Head
]);

/** Ragdoll component of a bone tag, `-1` when unknown. */
export function boneComponent(tag: number | null | undefined): number {
  return COMPONENT_BY_BONE_TAG.get(Number(tag)) ?? -1;
}

/** `cancel()` of a VIMP damage event: the damage is already applied. */
export function reportDamageCancel(direction: "incoming" | "outgoing"): void {
  reportUnsupportedOnce(
    `damage:cancel:${direction}`,
    `rm::${direction}Damage cancel() has no effect on VIMP: the damage is already applied ` +
      "(capabilities.combat.damageCancel=false). Decide player damage on the server.",
  );
}
