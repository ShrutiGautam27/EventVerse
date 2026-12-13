import { displayName } from '../utils/format'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useStore } from '../context/StoreContext'
import { DEMO_ACCOUNT, buildDemoData } from '../utils/demo'
import { events as demoEvents } from '../data/events'
import { getUpcomingEvents } from '../utils/eventDates'
import { cloudEnabled } from '../services/cloud'

export default function Auth() {
  const navigate = useNavigate()
  const { login, signup } = useAuth()
  const { showToast } = useToast()
  const { seedDemo } = useStore()
  const [mode, setMode] = useState('login')
  const [showPassword, setShowPassword] = useState(false)
  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [signupForm, setSignupForm] = useState({ name: '', email: '', password: '', confirm: '' })

  const [busy, setBusy] = useState(false)

  const onLogin = async (e) => {
    e.preventDefault()
    if (busy) return
    const email = loginForm.email.trim()
    setBusy(true)
    const loggedIn = await login(email, loginForm.password)
    setBusy(false)
    if (!loggedIn) return showToast('Invalid login details.')
    if (loggedIn.needsConfirmation) return showToast('Please confirm your e-mail first: open the link we sent you, then log in.')
    if (loggedIn.email === DEMO_ACCOUNT.email) return enterDemo()
    showToast(`Welcome back, ${displayName(loggedIn)}!`)
    navigate('/')
  }

  // Demo account: log in and add its sample passes, hosted event and guests (only once).
  const enterDemo = async () => {
    await login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password)
    seedDemo(buildDemoData(getUpcomingEvents(demoEvents)))
    showToast('Logged in to the demo account 🎟️')
    navigate('/dashboard')
  }

  const onSignup = async (e) => {
    e.preventDefault()
    if (busy) return
    const { name, email, password, confirm } = signupForm
    if (!name.trim() || name.includes('@')) return showToast('Please enter your name (not your email).')
    if (password !== confirm) return showToast('Passwords do not match.')
    if (password.length < 6) return showToast('Password must contain at least 6 characters.')
    setBusy(true)
    const result = await signup({ name: name.trim(), email: email.trim(), password })
    setBusy(false)
    if (result.error) return showToast(result.error)
    if (result.needsConfirmation) {
      setMode('login')
      return showToast('Account created! Check your e-mail and click the link, then log in.')
    }
    showToast('Account created successfully!')
    navigate('/')
  }

  const setL = (f) => (e) => setLoginForm({ ...loginForm, [f]: e.target.value })
  const setS = (f) => (e) => setSignupForm({ ...signupForm, [f]: e.target.value })

  return (
    <section id="loginPage" className="page active">
      <div className="auth-container">
        <div className="auth-visual">
          <div className="auth-logo">
            <i className="fa-solid fa-ticket"></i>
          </div>
          <span className="eyebrow">EVENTVERSE</span>
          <h1>Your events. Your memories.</h1>
          <p>Login to manage your event passes, saved events and bookings.</p>
        </div>

        <div className="auth-card">
          <div className="auth-tabs">
            <button className={`auth-tab ${mode === 'login' ? 'active' : ''}`} id="loginTab" onClick={() => setMode('login')}>
              Login
            </button>
            <button className={`auth-tab ${mode === 'signup' ? 'active' : ''}`} id="signupTab" onClick={() => setMode('signup')}>
              Create account
            </button>
          </div>

          {mode === 'login' ? (
            <form id="loginForm" onSubmit={onLogin}>
              <div className="form-group">
                <label htmlFor="loginEmail">Email</label>
                <input type="email" id="loginEmail" required placeholder="you@example.com" value={loginForm.email} onChange={setL('email')} />
              </div>
              <div className="form-group">
                <label htmlFor="loginPassword">Password</label>
                <div className="password-input">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="loginPassword"
                    required
                    placeholder="Enter password"
                    value={loginForm.password}
                    onChange={setL('password')}
                  />
                  <button type="button" onClick={() => setShowPassword((s) => !s)} aria-label="Show or hide password">
                    <i className={showPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'}></i>
                  </button>
                </div>
              </div>
              <button className="primary-btn full-btn" disabled={busy} aria-busy={busy}>
                Login <i className="fa-solid fa-arrow-right"></i>
              </button>
            </form>
          ) : (
            <form id="signupForm" onSubmit={onSignup}>
              <div className="form-group">
                <label htmlFor="signupName">Full Name</label>
                <input type="text" id="signupName" required placeholder="Your name" value={signupForm.name} onChange={setS('name')} />
              </div>
              <div className="form-group">
                <label htmlFor="signupEmail">Email</label>
                <input type="email" id="signupEmail" required placeholder="you@example.com" value={signupForm.email} onChange={setS('email')} />
              </div>
              <div className="form-group">
                <label htmlFor="signupPassword">Password</label>
                <input type="password" id="signupPassword" minLength={6} required placeholder="Minimum 6 characters" value={signupForm.password} onChange={setS('password')} />
              </div>
              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm Password</label>
                <input type="password" id="confirmPassword" required placeholder="Repeat password" value={signupForm.confirm} onChange={setS('confirm')} />
              </div>
              <button className="primary-btn full-btn" disabled={busy} aria-busy={busy}>
                Create Account <i className="fa-solid fa-user-plus"></i>
              </button>
            </form>
          )}

          {mode === 'login' && (
            <div className="ev-demo-card">
              <div>
                <strong>Just looking around?</strong>
                <p>
                  Use the demo account: <code>{DEMO_ACCOUNT.email}</code> / <code>{DEMO_ACCOUNT.password}</code>.
                  It comes with passes, a hosted event and a guest list.
                </p>
              </div>
              <button type="button" className="secondary-btn" onClick={enterDemo}>
                <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Try the demo
              </button>
            </div>
          )}

          <p className="demo-note">
            {cloudEnabled
              ? 'Your account and passes are saved securely in the EventVerse database.'
              : 'Demo mode: account details are stored in your browser.'}
          </p>
        </div>
      </div>
    </section>
  )
}
