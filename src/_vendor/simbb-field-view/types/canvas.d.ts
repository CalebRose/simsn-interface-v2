/**
 * The drawing surface, typed by what the renderer uses. The browser's
 * CanvasRenderingContext2D and the server's @napi-rs/canvas context both fit.
 * Nothing in the renderer touches a DOM, a file or a clock.
 */
export interface ImageLike {
    readonly width: number;
    readonly height: number;
}
export interface Ctx2D {
    fillStyle: unknown;
    strokeStyle: unknown;
    lineWidth: number;
    lineCap: unknown;
    lineJoin: unknown;
    font: string;
    textAlign: unknown;
    textBaseline: unknown;
    globalAlpha: number;
    fillRect(x: number, y: number, w: number, h: number): void;
    strokeRect(x: number, y: number, w: number, h: number): void;
    beginPath(): void;
    closePath(): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    arc(x: number, y: number, r: number, start: number, end: number, counterclockwise?: boolean): void;
    ellipse(x: number, y: number, rx: number, ry: number, rotation: number, start: number, end: number): void;
    fill(): void;
    stroke(): void;
    clip(): void;
    save(): void;
    restore(): void;
    translate(x: number, y: number): void;
    rotate(angle: number): void;
    scale(x: number, y: number): void;
    setLineDash(segments: number[]): void;
    drawImage(image: any, dx: number, dy: number, dw: number, dh: number): void;
    measureText(text: string): {
        width: number;
    };
    fillText(text: string, x: number, y: number, maxWidth?: number): void;
}
/** A rounded rectangle path (roundRect is not on every canvas the clips run on). */
export declare function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void;
