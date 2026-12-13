/**
 * The site's own pipeline: Tailwind 4 reading `@norav/design-tokens/tokens.css`,
 * so the admin paints with the same roles, faces and type scale as the site.
 * Its own config, so Next stops here instead of finding the site's one level up.
 */
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
}
