# Frozen migration inputs

Copies of the i18n namespaces `import-content.mts` reads, taken at the point
each section moved into the CMS.

They are not the site's translations — the site retires a namespace as soon as
its section reads the CMS instead. They live here so that seeding a fresh
embedded database (`npm run db:reset`) still works after that. The live database
is never seeded from them: it is restored from a backup.

Editing them changes what a *fresh* import produces. It does not change the
site, and it does not change content already in the database.
