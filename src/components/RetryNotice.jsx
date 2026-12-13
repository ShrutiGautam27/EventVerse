/** Error message with a Retry button, for failed API calls. */
export default function RetryNotice({ message = 'Something went wrong.', onRetry }) {
  return (
    <div className="ev-retry" role="alert">
      <span>{message}</span>
      {onRetry && <button type="button" onClick={onRetry}>Retry</button>}
    </div>
  )
}
