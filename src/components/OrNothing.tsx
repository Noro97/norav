import { Component, type ReactNode } from 'react'

interface OrNothingProps {
  onFail?: () => void
  /** What it's drawn from. After a failure, it tries again when this changes. */
  resetKey?: unknown
  children: ReactNode
}

/**
 * What it holds, or nothing once that throws, so the page around it stands: without a
 * boundary React takes the whole site down. React has already reported the error by the
 * time this renders.
 *
 * Its state is set in a constructor because it's in the entry chunk: a class field would
 * bring the compiler's helper with it, 90 bytes of gzip.
 */
export class OrNothing extends Component<OrNothingProps, { failed: boolean }> {
  constructor(props: OrNothingProps) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFail?.()
  }

  componentDidUpdate(before: OrNothingProps) {
    if (this.state.failed && before.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
