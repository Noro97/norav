'use client'

import { createContext, type ReactNode } from 'react'

export interface ConfirmOptions {
  title: string
  /** What happens if they say yes, in a sentence or two. */
  body?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** It deletes or discards something: the button is red and Cancel takes the focus. */
  danger?: boolean
}

export type Confirm = (options: ConfirmOptions) => Promise<boolean>

/** Kept apart from the provider so the Dialog it renders can read it too. */
export const ConfirmContext = createContext<Confirm | null>(null)
