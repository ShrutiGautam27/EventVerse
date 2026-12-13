import { Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { StoreProvider } from './context/StoreContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { UIProvider } from './context/UIContext'

import BackToTop from './components/BackToTop'
import ChatBot from './components/ChatBot'
import CommandPalette from './components/CommandPalette'
import ErrorBoundary from './components/ErrorBoundary'
import Footer from './components/Footer'
import MobileMenu from './components/MobileMenu'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import ScrollToTop from './components/ScrollToTop'
import Toast from './components/Toast'

import {
  About, Auth, Calendar, CheckIn, Dashboard, Discover, EventDetails, Home, MapPage, NotFound, Organizer, Register, TicketPage,
} from './pages/lazyPages'

function PageLoader() {
  return (
    <div className="ev-page-loader" role="status" aria-live="polite">
      <span className="ev-spinner" aria-hidden="true"></span>
      <span>Loading…</span>
    </div>
  )
}

function RouteBoundary({ children }) {
  const { pathname } = useLocation()
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>
}

// Router is provided by main.jsx (HashRouter) or by tests (MemoryRouter).
function EntryRoute() {
  const { user } = useAuth()
  // Do not expose the Home page as the first screen to logged-out visitors.
  return user ? <Home /> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <StoreProvider>
            <UIProvider>
              <ScrollToTop />
              <a className="ev-skip-link" href="#main-content" onClick={(e) => { e.preventDefault(); document.getElementById('main-content')?.focus() }}>
                Skip to content
              </a>
              <Navbar />
              <MobileMenu />

              <main id="main-content" tabIndex={-1}>
                <RouteBoundary>
                <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<EntryRoute />} />
                  <Route path="/events" element={<Discover />} />
                  <Route path="/events/:id" element={<EventDetails />} />
                  <Route path="/events/:id/register" element={<ProtectedRoute><Register /></ProtectedRoute>} />
                  <Route path="/ticket/:bookingId" element={<ProtectedRoute><TicketPage /></ProtectedRoute>} />
                  <Route path="/login" element={<Auth />} />
                  <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                  <Route path="/organizer" element={<ProtectedRoute><Organizer /></ProtectedRoute>} />
                  <Route path="/checkin" element={<ProtectedRoute><CheckIn /></ProtectedRoute>} />
                  <Route path="/calendar" element={<Calendar />} />
                  <Route path="/map" element={<MapPage />} />
                  <Route path="/about" element={<About />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
                </Suspense>
                </RouteBoundary>
              </main>

              <ChatBot />
              <CommandPalette />
              <BackToTop />
              <Toast />
              <Footer />
            </UIProvider>
          </StoreProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}
