/**
 * Types for the image measurer, which is plain JavaScript so node can run it with
 * nothing compiled. The site reads only the JSON it writes; this lets the
 * typechecker read its test.
 */

export interface PixelSize {
  width: number
  height: number
}

export declare const SIZED_FOLDER: string

export declare function imageSize(bytes: Uint8Array): PixelSize | null

export declare function measureFolder(publicDir: string, folder: string): Record<string, PixelSize>
