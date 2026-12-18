import { FC, useEffect, useRef } from "react";
import { display } from "facesjs";
import { FaceDataResponse } from "../../models/footballModels";
import { getPlayerFace } from "../../_utility/usePlayerFaces";
import { dressForHeadwear, HeadwearFace, placeHeadwear } from "./faceHeadwear";
import { sportTeamColors } from "./sportTheme";

/** A team's colours as plain strings, whatever shape the sport's team has. */
export interface SportFaceColors {
  one?: string | null;
  two?: string | null;
  three?: string | null;
}

interface SportPlayerFaceProps {
  /** A facesjs face in the shared flat shape; nothing is drawn without one. */
  face?: FaceDataResponse | null;
  /** The jersey's colours and the avatar's ring; neutral when not known. */
  colors?: SportFaceColors | null;
  /** Tailwind size classes for the box. */
  classes?: string;
  /**
   * portrait: the whole face in a box (cards, the player window). avatar: a
   * round crop of the head, for a name in a row.
   */
  variant?: "portrait" | "avatar";
  /**
   * Artwork worn on the head of a portrait (the champions' crown). An avatar
   * is too small to show it and goes without.
   */
  headwearUrl?: string | null;
}

/** A player's face, drawn the same way for every sport that has faces. */
export const SportPlayerFace: FC<SportPlayerFaceProps> = ({
  face,
  colors,
  classes = "h-28 w-28",
  variant = "portrait",
  headwearUrl,
}) => {
  const faceRef = useRef<HTMLDivElement>(null);
  const avatar = variant === "avatar";
  const one = colors?.one ?? undefined;
  const two = colors?.two ?? undefined;
  const three = colors?.three ?? undefined;
  const hasColors = Boolean(colors);
  const headwear = avatar ? null : (headwearUrl ?? null);
  useEffect(() => {
    const container = faceRef.current;
    if (!container) return;
    container.innerHTML = "";
    if (!face) return;
    try {
      const team = hasColors
        ? { ColorOne: one, ColorTwo: two, ColorThree: three }
        : null;
      // getPlayerFace returns a plain object in facesjs's shape.
      const drawing = getPlayerFace(face, null, team) as HeadwearFace;
      if (headwear) dressForHeadwear(drawing);
      // facesjs takes a partial face.
      display(container, drawing as Parameters<typeof display>[1]);
      const svg = container.querySelector("svg");
      svg?.setAttribute("preserveAspectRatio", "xMidYMid meet");
      // A round avatar: a square around the whole head, hair to chin, in
      // the face's 400 by 600 drawing, centred on it. Chosen by drawing a
      // dozen real faces at 24 and 88 pixels.
      if (avatar) svg?.setAttribute("viewBox", "-50 15 500 500");
      if (svg && headwear) placeHeadwear(svg, drawing, headwear);
    } catch {
      // A face the library cannot draw leaves the plain backdrop.
      container.innerHTML = "";
    }
  }, [face, avatar, headwear, hasColors, one, two, three]);
  // The ring is the player's team colour, so a row says where they play at
  // a glance; neutral when the team is not known.
  const ring = hasColors ? sportTeamColors(one, two).color : null;
  return (
    <div
      ref={faceRef}
      aria-hidden={avatar || undefined}
      style={avatar && ring ? { borderColor: ring } : undefined}
      className={`${classes} shrink-0 overflow-hidden [&_svg]:h-full [&_svg]:w-full ${
        avatar
          ? // A light neutral backdrop in every theme, as a photo has: dark
            // hair and light hair both stand out from it.
            "rounded-full border-2 border-(--border-primary) bg-[#d3d9e0]"
          : "rounded border border-(--border-primary) bg-white"
      }`}
    />
  );
};
