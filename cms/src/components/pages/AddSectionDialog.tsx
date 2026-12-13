'use client'

import { useMemo, useState } from 'react'
import type { SerializedBlockDefinition } from '@norav/content-schema'
import { Dialog } from '../ui/Dialog'
import { SearchIcon } from '../ui/icons'

/**
 * Every section the page can take, grouped and searchable. The kit takes the
 * list past eighty entries; a dropdown that long is one nobody reads to the end.
 */
export function AddSectionDialog({
  available,
  after,
  onAdd,
  onClose,
}: {
  available: SerializedBlockDefinition[]
  /** The section the new one goes after, by name; none puts it first. */
  after?: string
  onAdd: (type: string) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const shown = available.filter(
      (definition) =>
        !needle ||
        `${definition.label} ${definition.type} ${definition.description ?? ''} ${definition.group}`
          .toLowerCase()
          .includes(needle),
    )
    const byGroup = new Map<string, SerializedBlockDefinition[]>()
    for (const definition of shown) byGroup.set(definition.group, [...(byGroup.get(definition.group) ?? []), definition])
    return [...byGroup.entries()]
  }, [available, query])

  return (
    <Dialog
      title="Add a section"
      subtitle={after ? `It goes after “${after}”.` : 'It goes at the top of the page.'}
      wide
      onClose={onClose}
    >
      <div className="grid gap-5">
        <label className="relative block">
          <span className="sr-only">Search sections</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tertiary-muted" />
          <input
            className="input pl-9"
            type="search"
            placeholder={`Search ${available.length} sections`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>

        {groups.length === 0 ? (
          <p className="muted m-0">No section matches “{query.trim()}”.</p>
        ) : (
          groups.map(([group, definitions]) => (
            <section key={group} className="grid gap-2">
              <h3 className="label-mono m-0">{group}</h3>
              <ul className="m-0 grid list-none gap-1 p-0 sm:grid-cols-2">
                {definitions.map((definition) => (
                  <li key={definition.type}>
                    <button type="button" className="choice" onClick={() => onAdd(definition.type)}>
                      <span className="grid min-w-0 gap-0.5 text-left">
                        <span className="font-semibold text-tertiary-fg">{definition.label}</span>
                        {definition.description && (
                          <span className="muted line-clamp-2" style={{ fontSize: '0.8125rem' }}>
                            {definition.description}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </Dialog>
  )
}
