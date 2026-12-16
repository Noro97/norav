/** Types for the prerender script, which only its tests import. */
export interface FilledRoute {
  path: string
  title?: string
  description?: string
  image?: string
  imageAlt?: string
  /** The path of the share card the build drew for this page. */
  card?: string
  /** What the drawn card says, when it isn't the title. */
  cardTitle?: string
  canonical?: string
  body: string
  theme?: Record<string, string>
  noindex?: boolean
  /** Stylesheets this page links beyond the shell's: the not-found page's map. */
  styles?: string[]
  locale?: string
  alternates?: { hreflang: string; href: string }[]
  /** What a Russian page preloads beside its copy: the code's strings in Russian. */
  language?: { strings: string }
  /** The copy a page preloads instead of English's shell: its language's shell, and its own chunk. */
  content?: ContentAssets
  /** A post's drawn cover: written at `src`, and shown on its share card. */
  cover?: { src: string; svg: string }
  /** A page's own share image, to be cut round its focal point and written at `path`. */
  crop?: { image: string; focus: string; path: string; url: string }
}

export type CardRoute = Omit<FilledRoute, 'body'>

export declare function fillShell(shell: string, route: FilledRoute): string
export interface RedirectStub {
  from?: string
  to: string
  permanent?: boolean
  locale?: string
}

export declare function redirectStub(redirect: RedirectStub): string
export declare function writeRedirects(dist: string, redirects: (RedirectStub & { from: string })[]): number
export declare function fileFor(dist: string, path: string): string
export declare function chunkStylesheets(dist: string, chunk: string): string[]
export declare function languageAssets(dist: string): { strings: string } | undefined
export interface ContentAssets {
  shell: string
  page?: string
}
export type ContentChunks = Record<string, { shell: string; pages: Record<string, string> }>
export declare function readContentChunks(root: string): ContentChunks
export declare function contentAssets(chunks: ContentChunks, route: { locale?: string; page?: string }): ContentAssets | undefined
export declare function writeCovers(dist: string, routes: { path: string; cover?: { src: string; svg: string } }[]): void
export declare function drawCrops<R extends CardRoute>(
  dist: string,
  routes: R[],
  options?: { fetchImage?: (url: string) => Promise<Buffer> },
): Promise<R[]>
export declare function drawCards<R extends CardRoute>(
  dist: string,
  routes: R[],
  options: { name: string; tokens: Record<string, string> },
): Promise<R[]>
