/**
 * The portrait `/about` shows, which the hero shows too until another is chosen (D14).
 *
 * A module of its own, with no zod, so the site's entry can read it: a hero published before
 * the field existed has no `photo`, and the site doesn't validate the snapshot again.
 */
export const HERO_PHOTO_DEFAULT = '/assets/img/norayr-avetisyan.webp'
