/**
 * fetch + JSON with retry and exponential backoff.
 * Retries on network errors and 5xx/429. 4xx (except 429) fail immediately.
 */
export default async function fetchWithRetry(url, { retries = 2, delay = 500, ...options } = {}) {
  let lastError
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, options)
      if (res.ok) {
        // A bad JSON body will not fix itself on retry, so fail straight away.
        try { return await res.json() } catch (parseErr) { throw Object.assign(parseErr, { fatal: true }) }
      }
      const err = new Error(`Request failed (${res.status})`)
      err.status = res.status
      if (res.status < 500 && res.status !== 429) throw Object.assign(err, { fatal: true })
      lastError = err
    } catch (err) {
      if (err.fatal) throw err
      lastError = err
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, delay * 2 ** attempt))
  }
  throw lastError
}
