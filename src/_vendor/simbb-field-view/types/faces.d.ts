/**
 * Player faces: the API's face data (services/face_generator.py, the
 * interface's FaceDataResponse) turned into a facesjs face, coloured by the
 * team. The mapping is the interface's own `getPlayerFace`, so a replay draws
 * the face the site draws.
 */
import type { FaceConfig } from 'facesjs';
export interface FaceData {
    Accessories: string;
    Body: string;
    Ear: string;
    Eye: string;
    EyeLine: string;
    Eyebrow: string;
    FacialHair: string;
    Glasses: string;
    Hair: string;
    HairBG: string;
    HairFlip: boolean;
    Head: string;
    Jersey: string;
    MiscLine: string;
    Mouth: string;
    MouthFlip: boolean;
    Nose: string;
    NoseFlip: boolean;
    SmileLine: string;
    BodySize: number;
    EarSize: number;
    EyeAngle: number;
    EyeBrowAngle: number;
    FaceSize: number;
    FacialHairShave: string;
    NoseSize: number;
    SmileLineSize: number;
    SkinColor: string;
    HairColor: string;
}
export type FaceTeamColors = readonly [string | null | undefined, string | null | undefined, (string | null | undefined)?];
/** Source crop in the faces.js 400x600 box: the hair's top to the shoulders, so the jersey shows. */
export declare const FACE_CROP: {
    readonly x: -60;
    readonly y: 40;
    readonly size: 520;
};
export declare function faceConfig(d: FaceData, team?: FaceTeamColors): FaceConfig;
