'use client'

/** How search engines treat a page: the address they count as its, and whether they list it. */
export interface SearchEngineSettings {
  canonical: string
  noindex: boolean
  inSitemap: boolean
}

export function SearchEngineFields({
  value,
  ownPath,
  busy,
  onChange,
}: {
  value: SearchEngineSettings
  /** The page's own address: a canonical left empty means this one. */
  ownPath: string
  busy: boolean
  onChange: (next: SearchEngineSettings) => void
}) {
  const set = (patch: Partial<SearchEngineSettings>) => onChange({ ...value, ...patch })

  return (
    <fieldset className="subgroup">
      <legend>Search engines</legend>
      <div className="field">
        <label className="field-label" htmlFor="page-canonical">
          Canonical address
        </label>
        <input
          id="page-canonical"
          className="input input-mono"
          value={value.canonical}
          placeholder={ownPath}
          spellCheck={false}
          autoCapitalize="none"
          maxLength={300}
          onChange={(event) => set({ canonical: event.target.value })}
          disabled={busy}
          aria-describedby="page-canonical-help"
        />
        <p className="field-help" id="page-canonical-help">
          Empty means this page’s own address. Name another page of the site (/work) or an https address when this page
          repeats one that search should list instead. It points there in every language, and claims no translations.
        </p>
      </div>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={value.noindex}
          onChange={(event) => set({ noindex: event.target.checked })}
          disabled={busy}
        />
        Ask search engines not to list it
      </label>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={value.inSitemap && !value.noindex && !value.canonical.trim()}
          onChange={(event) => set({ inSitemap: event.target.checked })}
          disabled={busy || value.noindex || Boolean(value.canonical.trim())}
        />
        Include in the sitemap
      </label>
      <p className="field-help">
        {value.noindex
          ? 'A page search engines are asked not to list stays out of the sitemap too.'
          : value.canonical.trim()
            ? 'A page that names another address as canonical stays out of the sitemap; that address is listed instead.'
            : 'The sitemap tells search engines which addresses the site has.'}
      </p>
    </fieldset>
  )
}
