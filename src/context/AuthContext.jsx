import { createContext, useContext, useEffect } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { KEYS, readJSON, writeJSON } from '../utils/storage'
import { DEMO_ACCOUNT } from '../utils/demo'
import { hashPassword, verifyPassword } from '../utils/password'
import { cloudCurrentUser, cloudEnabled, cloudSignIn, cloudSignOut, cloudSignUp, onCloudAuthChange } from '../services/cloud'

/*
 * Authentication.
 *
 * Cloud mode (Supabase configured, see services/cloud.js): accounts live in Supabase
 * Auth, which hashes passwords with bcrypt on the server and keeps a session.
 *
 * Browser mode (no Supabase): one account per browser in localStorage, stored with a
 * salted PBKDF2 hash of the password (see utils/password.js), never the password itself.
 * Accounts saved by older versions with a plain-text password are upgraded on the next login.
 *
 * The demo account works in both modes and only ever uses this browser's storage.
 *
 * login() and signup() resolve to the user, or to { needsConfirmation } / { error } / null.
 */
const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

const isUser = (v) => v && typeof v === 'object' && typeof v.name === 'string' && typeof v.email === 'string'
const sameEmail = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()
const isDemo = (u) => !!u && sameEmail(u.email, DEMO_ACCOUNT.email)

export function AuthProvider({ children }) {
  const [user, setUser] = useLocalStorage(KEYS.user, null, isUser)

  // Cloud mode: follow the Supabase session (restored on reload, ended on logout elsewhere).
  useEffect(() => {
    if (!cloudEnabled) return undefined
    let stop = () => {}
    let alive = true
    cloudCurrentUser().then((cloudUser) => {
      if (!alive) return
      setUser((current) => (isDemo(current) ? current : cloudUser))
    })
    onCloudAuthChange((cloudUser) => {
      setUser((current) => (isDemo(current) && !cloudUser ? current : cloudUser))
    }).then((unsubscribe) => { if (alive) stop = unsubscribe; else unsubscribe() })
    return () => { alive = false; stop() }
  }, [setUser])

  const login = async (email, password) => {
    // The demo account always works and never touches the user's own saved account.
    if (sameEmail(email, DEMO_ACCOUNT.email) && password === DEMO_ACCOUNT.password) {
      const demo = { name: DEMO_ACCOUNT.name, email: DEMO_ACCOUNT.email }
      setUser(demo)
      return demo
    }

    if (cloudEnabled) {
      const result = await cloudSignIn(email.trim(), password)
      if (result.user) { setUser(result.user); return result.user }
      return result.needsConfirmation ? result : null
    }

    const stored = readJSON(KEYS.account, null, isUser)
    if (!stored || !sameEmail(stored.email, email)) return null

    let ok = false
    if (stored.passwordHash) ok = await verifyPassword(password, stored.passwordHash)
    else if (typeof stored.password === 'string') {
      // Older plain-text account: check it once, then replace it with a hash.
      ok = stored.password === password
      if (ok) writeJSON(KEYS.account, { name: stored.name, email: stored.email, passwordHash: await hashPassword(password) })
    }
    if (!ok) return null

    const next = { name: stored.name, email: stored.email }
    setUser(next)
    return next
  }

  const signup = async ({ name, email, password }) => {
    if (cloudEnabled) {
      const result = await cloudSignUp({ name, email, password })
      if (result.user) setUser(result.user)
      return result.user || result
    }
    writeJSON(KEYS.account, { name, email, passwordHash: await hashPassword(password) })
    const next = { name, email }
    setUser(next)
    return next
  }

  const logout = () => {
    if (cloudEnabled && !isDemo(user)) cloudSignOut()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, signup, logout }}>{children}</AuthContext.Provider>
}
