import { svgs } from "facesjs";

// Headwear (the champions' crown) worn on a facesjs face: sized to the
// player's own head and seated on it, the way a hat is.

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/**
 * Where the band sits on the artwork's square canvas, as shares of its
 * side: the band's left and right ends and its lower edge, and the top of
 * the piece. Measured from the champions' crown; each season's version is
 * drawn on the same canvas, so they hold for all of them.
 */
const ARTWORK = { bandLeft: 130 / 512, bandRight: 386 / 512, bandBottom: 420 / 512, top: 46 / 512 };

// The band covers this share of the head's width, and its lower edge is
// this far down the head: at the hairline, clear of the eyebrows. Chosen by
// drawing a dozen real faces at several fits.
const BAND_WIDTH_SHARE = 0.88;
const BAND_DROP_SHARE = 0.27;
// Room above the artwork's top, in the drawing's units.
const TOP_MARGIN = 8;

// facesjs's own rule for hats: tall hair is cut short so the hat sits on
// the head rather than on the hair.
const HAIR_TO_SHORT = [
  "afro", "afro2", "curly", "curly2", "curly3", "faux-hawk", "hair", "high", "juice",
  "messy-short", "messy", "middle-part", "parted", "shaggy1", "shaggy2", "short3",
  "spike", "spike2", "spike3", "spike4",
];
const HAIR_TO_SHORT_FADE = [
  "blowoutFade", "curlyFade1", "curlyFade2", "dreads", "fauxhawk-fade", "tall-fade",
];
const HATS = ["hat", "hat2", "hat3"];

/** The parts of a facesjs face this reads and changes. */
export interface HeadwearFace {
  hair?: { id?: string };
  hairBg?: { id?: string };
  accessories?: { id?: string };
  body?: { id?: string };
  jersey?: { id?: string };
  ear?: { id?: string };
  head?: { id?: string };
}

const drawn = (part: Record<string, string>, id: string | undefined): boolean =>
  Boolean(id && part[id]);

/** Cuts tall hair short and takes off a cap, so headwear sits on the head. */
export const dressForHeadwear = (face: HeadwearFace): void => {
  const hair = face.hair?.id;
  if (face.hair && hair) {
    if (HAIR_TO_SHORT.includes(hair)) face.hair.id = "short";
    else if (HAIR_TO_SHORT_FADE.includes(hair)) face.hair.id = "short-fade";
  }
  if (face.accessories?.id && HATS.includes(face.accessories.id)) face.accessories.id = "none";
};

/**
 * The head's group in a drawn face. facesjs draws, in order, the hair
 * behind the head, the body, the jersey, two ears and then the head,
 * leaving out any part it has no drawing for. Null when the face's parts
 * are not ones facesjs knows, so the count cannot be trusted.
 */
const headGroup = (svg: SVGSVGElement, face: HeadwearFace): SVGGraphicsElement | null => {
  const known =
    drawn(svgs.body, face.body?.id) &&
    drawn(svgs.jersey, face.jersey?.id) &&
    drawn(svgs.ear, face.ear?.id) &&
    drawn(svgs.head, face.head?.id);
  if (!known) return null;
  const index = (drawn(svgs.hairBg, face.hairBg?.id) ? 1 : 0) + 4;
  const group = svg.children[index];
  return group instanceof SVGGraphicsElement ? group : null;
};

/**
 * Puts the artwork on the drawn face's head and widens the view upward so
 * the whole of it shows. Does nothing when the head cannot be found.
 */
export const placeHeadwear = (svg: SVGSVGElement, face: HeadwearFace, url: string): void => {
  const group = headGroup(svg, face);
  if (!group) return;
  const head = group.getBBox();
  if (!head.width || !head.height) return;
  const size = (head.width * BAND_WIDTH_SHARE) / (ARTWORK.bandRight - ARTWORK.bandLeft);
  const centre = head.x + head.width / 2;
  const x = centre - (size * (ARTWORK.bandLeft + ARTWORK.bandRight)) / 2;
  const y = head.y + head.height * BAND_DROP_SHARE - size * ARTWORK.bandBottom;
  const image = document.createElementNS(SVG_NAMESPACE, "image");
  image.setAttribute("href", url);
  image.setAttribute("x", String(x));
  image.setAttribute("y", String(y));
  image.setAttribute("width", String(size));
  image.setAttribute("height", String(size));
  svg.appendChild(image);
  // The face is drawn on 400 by 600; the view grows upward to the top of
  // the artwork, so it is never cut off.
  const top = Math.min(0, y + size * ARTWORK.top - TOP_MARGIN);
  svg.setAttribute("viewBox", `0 ${top} 400 ${600 - top}`);
};
