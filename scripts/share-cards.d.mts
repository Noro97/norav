/** Types for the share-card renderer, which prerender.mjs and its tests import. */
export interface CardPalette {
  background: string
  ink: string
  accent: string
}

export interface Card {
  title: string
  description?: string
  name: string
  palette: CardPalette
  /** A post's drawn cover, as SVG: shown where the mark and description would be. */
  cover?: string
}

/** What og.png says. */
export interface ShellCard {
  name: string
  headline: string
  thesis: string
}

export declare const WIDTH: number
export declare const HEIGHT: number
export declare function paletteOf(tokens?: Record<string, string>): CardPalette
export declare function cardTree(card: Card): unknown
export declare function drawCard(card: Card): Promise<Buffer>
export declare function imageUri(bytes: Buffer): string
export declare function cropTree(options: { image: string; focus: string }): unknown
export declare function drawCrop(options: { image: Buffer; focus: string }): Promise<Buffer>
export declare const SHELL_CARD: ShellCard
export declare function shellCardTree(options: { palette: CardPalette; card?: ShellCard }): unknown
export declare function drawShellCard(options: { palette: CardPalette }): Promise<Buffer>
