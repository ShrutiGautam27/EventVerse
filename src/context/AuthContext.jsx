import { createContext, useContext } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { KEYS, readJSON, writeJSON } from '../utils/storage'
import { DEMO_ACCOUNT } from '../utils/demo'
import { hashPassword, verifyPassword } from '../utils/password'

/*
 * Front-end authentication.
 * The account is kept in localStorage with a salted PBKDF2 hash of the password
 * (see utils/password.js), never the password itself. Accounts saved by older
 * versions with a plain-text password are upgraded to a hash on the next login.
 * Without a server this is still a demo: a real app checks the hash on a backend.
 */
const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

const isUser = (v) => v && typeof v === 'object' && typeof v.name === 'string' && typeof v.email === 'string'
const sameEmail = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function AuthProvider({ children }) {
  const [user, setUser] = useLocalStorage(KEYS.user, null, isUser)

  const login = async (email, password) => {
    // The demo account always works and never touches the user's own saved account.
    if (sameEmail(email, DEMO_ACCOUNT.email) && password === DEMO_ACCOUNT.password) {
      const demo = { name: DEMO_ACCOUNT.name, email: DEMO_ACCOUNT.email }
      setUser(demo)
      return demo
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
    writeJSON(KEYS.account, { name, email, passwordHash: await hashPassword(password) })
    setUser({ name, email })
  }

  const logout = () => setUser(null)

  return <AuthContext.Provider value={{ user, login, signup, logout }}>{children}</AuthContext.Provider>
}
