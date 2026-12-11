import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router'
import type { ExperienceData } from '@norav/content-schema'
import { useCollection } from '@/content/ContentProvider'
import { useProfile } from '@/content/useProfile'
import { choosableTools, findTool } from '@/content/career'

export interface ChosenTool {
  /** The tools a reader can choose: named in a role's stack, and shown in the profile's. */
  tools: ReadonlySet<string>
  /** The tool `?tool=` names, once the page has hydrated. */
  tool: string | undefined
  /** Chooses a tool, or none, in place of the current history entry. */
  choose: (tool: string | undefined) => void
}

const neverChanges = () => () => {}

/**
 * The tool chosen on About, kept in the address so the view can be shared.
 *
 * The prerendered page is one file for every query, so it chooses nothing, and
 * so does the first render in the browser, which must match it. The choice
 * applies straight after hydration. Writing it replaces the history entry:
 * trying tools one after another isn't a trail the back button should walk.
 */
export function useChosenTool(): ChosenTool {
  const { skills } = useProfile()
  const roles = useCollection<Pick<ExperienceData, 'stack'>>('experience')
  const tools = useMemo(
    () => choosableTools(skills, roles.map((role) => role.data.stack.map((entry) => entry.name))),
    [skills, roles],
  )
  const [params, setParams] = useSearchParams()
  const hydrated = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  )

  const choose = useCallback(
    (tool: string | undefined) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (tool) next.set('tool', tool)
          else next.delete('tool')
          return next
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  )

  return { tools, tool: hydrated ? findTool(params.get('tool'), tools) : undefined, choose }
}
