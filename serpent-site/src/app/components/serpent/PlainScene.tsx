"use client";

/*
  What lies behind the first three pages in a browser that can't draw the
  serpent's world: the same stars, clouds and mountains, undisturbed.
*/

import CloudBackground, { DARK_CLOUD_PALETTE, LIGHT_CLOUD_PALETTE } from "../CloudBackground";
import MountainBackground from "../MountainBackground";
import SerpentBackground, { DEFAULT_PALETTE, LIGHT_PALETTE } from "../SerpentBackground";

type PlainSceneProps = {
  page: number;
  frameMargin: number;
  isLight: boolean;
  paused: boolean;
};

/** without a frame of their own, which would drift off with them */
const STARS = { ...DEFAULT_PALETTE, border: "rgba(0, 0, 0, 0)" };
const STARS_LIGHT = { ...LIGHT_PALETTE, border: "rgba(0, 0, 0, 0)" };

export default function PlainScene({ page, frameMargin, isLight, paused }: PlainSceneProps) {
  if (page === 0) {
    return (
      <SerpentBackground
        palette={isLight ? STARS_LIGHT : STARS}
        frameMargin={frameMargin}
        starVisibility={1}
        backgroundOpacity={0}
        paused={paused}
      />
    );
  }
  if (page === 1) {
    return (
      <CloudBackground
        frameMargin={frameMargin}
        active
        palette={isLight ? LIGHT_CLOUD_PALETTE : DARK_CLOUD_PALETTE}
        skyOpacity={0}
        paused={paused}
      />
    );
  }
  return (
    <MountainBackground
      frameMargin={frameMargin}
      stroke={isLight ? "rgba(192, 42, 50, 0.72)" : "rgba(230, 225, 216, 0.55)"}
      mist={isLight ? "rgba(192, 42, 50, 0.24)" : "rgba(230, 225, 216, 0.22)"}
      mistBoost={isLight ? 1.5 : 1.6}
      strokeBoost={isLight ? 1.4 : 1.1}
      dashOpacityBoost={isLight ? 0.55 : 1}
      paused={paused}
    />
  );
}
