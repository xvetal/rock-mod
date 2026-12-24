import {
  RockMod,
  type IRockModClothingVariation,
  type IRockModHeadBlend,
  type IRockModHeadOverlay,
  type IRockModPlayer,
  type IRockModPlayerAppearance,
  type IRockModPlayerAppearanceInput,
  type IRockModPlayerCustomization,
} from "rock-mod";

declare const customization: IRockModPlayerCustomization;
const blend: IRockModHeadBlend = {
  shape: [1, 21, 0],
  skin: [1, 21, 0],
  shapeMix: 0.3,
  skinMix: 0.6,
  thirdMix: 0,
};
const clothes = Array<IRockModClothingVariation | null>(12).fill(null);
clothes[2] = { drawable: 2, texture: 1 };
const overlays = Array<IRockModHeadOverlay | null>(13).fill(null);
overlays[1] = { index: 4, opacity: 0.5, ramp: "hair", colors: [1, 2] };
const input: IRockModPlayerAppearanceInput = { model: "mp_f_freemode_01", headBlend: blend, clothes, overlays };

function customize(player: IRockModPlayer) {
  player.setCustomization(customization);
  player.setAppearance(input);
  player.setHeadBlendData(blend);
  player.setFaceFeature(0, -0.5);
  player.setHeadOverlay(1, 0, 0.5, 1, 2);
  player.setHeadOverlayColor(1, 1, 2, 3);
  player.setEyeColor(31);
  player.setHairColor(1, 3);
  // @ts-expect-error check the native capability first
  player.clearHairColor();
  if (player.clearHairColor) {
    player.clearHairColor();
    // @ts-expect-error clearing the tint takes no palette index
    player.clearHairColor(0);
  }
  player.setClothes(2, 1, 0, 0);
  player.setProp(1, 2, 0);
  player.clearProp(1);
  player.setDecoration("collection", "overlay");
  player.removeDecoration("collection", "overlay");
  player.clearDecorations();
  const saved: IRockModPlayerAppearance = player.getAppearance();
  player.resetAppearance();
  player.setAppearance(saved);
  // @ts-expect-error the SDK model hash is not a registered model name
  player.setAppearance({ model: player.model });
  // @ts-expect-error nested native snapshots are readonly
  saved.hairColor!.highlight = 9;
  // @ts-expect-error a partial edit is not a full replacement
  player.setAppearance({ eyeColor: 1 });
}

RockMod.create({ multiplayer: "RockSandbox" }).then((rock) => {
  customize(rock.players.getByID(1));
  rock.net.events.onInternal({ "rm::playerConnected": customize });
});
