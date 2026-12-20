export function inlineStylesheet(html: string, href: string, css: string): string
export function linkStylesheet(html: string): string
export function rulesFor(css: string, classes: ReadonlySet<string>): string
export function trimStylesheet(html: string): string
export function isDisabled(tag: string): boolean
export function leadsWithPicture(markup: string): boolean
export function carriesStylesheet(html: string): boolean
export function suitsFirstPaint(html: string): boolean
