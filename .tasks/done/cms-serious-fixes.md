# The CMS's serious bugs from the audit

**Status:** 2026-12-23, code only: no migration, nothing to publish.

**Changed.**
- **Sign-in:** the attempt limit counts one account however the email's letters are cased.
- **Copy all from EN:** Undo acts on the section, row or post the copy was made in. It goes with the screen, and after a reload over a conflict.
- **A conflict, then Reload:** what was typed stays on this device until it is brought back or let go, through a second refusal, another read of the page and leaving. It is kept on the version it was typed over, so restoring it meets the conflict check. The English profile no longer offers, or deletes, the Russian one's kept draft.
- **Leaving with recovery codes on screen** asks about the codes: nothing keeps those.
- **A restore stays on record** when single pages are published over it, so a publish of the whole site still asks first. A scheduled publish of pages stops at a restore, as one of the whole site did.
- **A renamed page published on its own** leaves its old address, and the live menu, cards and canonicals follow it, Russian links to a Lab page included. A redirect no longer starts where the publication has a page.
- **A schedule skips pages in the Trash** and says so. Before, it took them off the site.
- **`home` and `site`** can't be renamed or taken off the site, in Page settings, the API or by copying an old version into the drafts.
- **The media picker opens over TinyMCE's image dialog**, not behind it, and one Escape closes only the picker.

**Checked.** Each fix has a test that fails on the old behaviour. 794 CMS tests, typecheck and build; the site's checks. In a local CMS at 1440 and 375 px: the picker, both fixed pages' settings, a renamed page's publish, a page over a restore, a conflict with a reload, leaving and restoring. The recovery codes' dialog is covered by its test only.

**Left.**
- A rename doesn't move `work_index` cards (`items[].page`), so a renamed page's card disappears.
- While the "never reached the server" banner is unanswered, new typing in that same part isn't kept on the device.
- After single-page publishes bring the site level with the drafts, the restore stays on record until the next publish of the whole site.
- The audit's other findings: the site's own bugs, late scheduled publishes, and the smaller CMS ones.
