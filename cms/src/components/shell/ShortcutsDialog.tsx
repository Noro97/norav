'use client'

import { Dialog } from '../ui/Dialog'
import { modifierKey, shortcutList } from './shortcuts'

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const shortcuts = shortcutList(modifierKey())
  return (
    <Dialog
      title="Keyboard shortcuts"
      subtitle="The single letters work when no field has the cursor."
      onClose={onClose}
    >
      <dl className="shortcut-list">
        {shortcuts.map((shortcut) => (
          <div key={shortcut.label} className="shortcut-row">
            <dt>
              {shortcut.keys.map((key) => (
                <kbd key={key} className="kbd">
                  {key}
                </kbd>
              ))}
            </dt>
            <dd>{shortcut.label}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  )
}
