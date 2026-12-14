'use client'

import { Dialog } from '../ui/Dialog'
import { modifierKey, shortcutList } from './shortcuts'

export function ShortcutsDialog({
  singleKeys,
  onSingleKeys,
  onClose,
}: {
  singleKeys: boolean
  onSingleKeys: (on: boolean) => void
  onClose: () => void
}) {
  const shortcuts = shortcutList(modifierKey())
  return (
    <Dialog
      title="Keyboard shortcuts"
      subtitle={
        singleKeys
          ? 'The single keys work when no field has the cursor.'
          : 'The single keys are off on this device. The rest still work.'
      }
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
      <div className="mt-4 grid gap-1.5">
        <label className="switch" htmlFor="single-keys">
          <input
            id="single-keys"
            type="checkbox"
            role="switch"
            checked={singleKeys}
            onChange={(event) => onSingleKeys(event.target.checked)}
          />
          Single-key shortcuts
        </label>
        <p className="field-help">J, K, A, P, Shift+P and ?. Turn them off if speech input or a screen reader sets them off by mistake.</p>
      </div>
    </Dialog>
  )
}
