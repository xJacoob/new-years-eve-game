import { Component, type ReactNode } from 'react'

/** Gdy coś w środku się wysypie, pokazuje zapas. React pozwala łapać błędy tylko klasom. */
export class WhenBroken extends Component<{ show: ReactNode; children: ReactNode }> {
  override state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  override render() {
    return this.state.broken ? this.props.show : this.props.children
  }
}
