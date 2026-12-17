import { createElement, lazy, useState, type ComponentType } from 'react'

export type Preloadable<P extends object> = ComponentType<P> & {
  /** Fetches the chunk ahead of the first render. */
  preload: () => Promise<{ default: ComponentType<P> }>
}

/**
 * A lazy component whose chunk can be fetched ahead of its first render: the
 * sections of a page the reader points at, or the not-found page before the
 * browser draws it.
 *
 * Once the chunk is here, a new instance renders it directly. A `lazy` still
 * suspends once on a module that has already arrived, and outside a React
 * transition that commits its fallback: a skeleton for a frame, or an empty
 * not-found page. An instance keeps the form it started with, so a section
 * hydrated through `lazy` isn't remounted when its parent renders again. A
 * failed `preload` is forgotten, so the next one asks again; an instance that
 * already rendered through `lazy` keeps that failure, as `lazy` does.
 */
export function preloadable<P extends object>(factory: () => Promise<{ default: ComponentType<P> }>): Preloadable<P> {
  let loading: Promise<{ default: ComponentType<P> }> | undefined
  let loaded: ComponentType<P> | undefined
  const load = () =>
    (loading ??= factory().then(
      (module) => {
        loaded = module.default
        return module
      },
      (error: unknown) => {
        loading = undefined
        throw error
      },
    ))
  const Lazy = lazy(load)

  function Preloaded(props: P) {
    const [Component] = useState<ComponentType<P>>(() => loaded ?? Lazy)
    return createElement(Component, props)
  }
  return Object.assign(Preloaded, { preload: load })
}
