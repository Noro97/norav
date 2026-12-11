/**
 * Types for the demo recorder's arithmetic, which is plain JavaScript so node
 * can run it with nothing compiled. This lets the typechecker read its test.
 */

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Frame {
  file: string
  /** When Chrome painted it, in seconds. */
  at: number
}

export declare const CLIP: { width: number; height: number; fps: number; seconds: number; maxBytes: number }

/** `top` is the height of a fixed header the frame stays below. */
export declare function frameBox(rect: Box, viewport: { width: number; height: number; top?: number }): Box

export declare function concatList(frames: Frame[], end: number): string

export declare function encodeArgs(options: { list: string; box: Box; out: string; format: 'mp4' | 'webm'; crf: number }): string[]

export declare function posterArgs(video: string, out: string): string[]
