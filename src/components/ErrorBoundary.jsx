import { Component } from 'react'

// Catches render errors in a page so one broken component cannot blank the whole app.
// `resetKey` (the current route) clears the error when the visitor navigates elsewhere.
export default class ErrorBoundary extends Component {
  state = { error: null, resetKey: this.props.resetKey }

  static getDerivedStateFromError(error) {
    return { error }
  }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.resetKey) return { error: null, resetKey: props.resetKey }
    return null
  }

  componentDidCatch(error, info) {
    console.error('EventVerse page crashed:', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="ev-crash" role="alert">
        <div className="ev-crash-emoji" aria-hidden="true">🛠️</div>
        <h2>Something went wrong on this page</h2>
        <p>Your saved events and passes are safe. Try again, or head back to the home page.</p>
        <div className="ev-crash-actions">
          <button type="button" className="primary-btn" onClick={() => this.setState({ error: null })}>Try again</button>
          <a className="secondary-btn" href="#/">Go home</a>
        </div>
      </div>
    )
  }
}
