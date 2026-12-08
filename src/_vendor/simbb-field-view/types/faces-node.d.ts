import { type FaceData, type FaceTeamColors } from './faces.js';
/** The face as SVG (400x600 box), exactly as facesjs `display` draws it. */
export declare function faceSvg(d: FaceData, team?: FaceTeamColors): string;
