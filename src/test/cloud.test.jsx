import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from './helpers'

// Cloud mode with a fake Supabase: checks what the app sends to the database and how it
// reacts, without a network. (The real database rules are in supabase/schema.sql.)
const cloud = vi.hoisted(() => ({
  user: { id: 'user-1', name: 'Asha Verma', email: 'asha@example.com' },
  cloudBook: null,
  cloudSignIn: null,
  cloudSetWishlist: null,
}))

vi.mock('../services/cloud', () => {
  cloud.cloudBook = vi.fn()
  cloud.cloudSignIn = vi.fn(async (email, password) => (password === 'secret1' ? { user: cloud.user } : { error: 'Invalid login credentials' }))
  cloud.cloudSetWishlist = vi.fn(async () => {})
  return {
    cloudEnabled: true,
    // A saved Supabase session: whoever is in localStorage is still signed in.
    cloudCurrentUser: vi.fn(async () => JSON.parse(localStorage.getItem('eventverseUser'))),
    onCloudAuthChange: vi.fn(async () => () => {}),
    cloudSignIn: cloud.cloudSignIn,
    cloudSignUp: vi.fn(async () => ({ needsConfirmation: true })),
    cloudSignOut: vi.fn(async () => {}),
    loadPublic: vi.fn(async () => ({ myEvents: [], takenSeats: { 1: [5, 6] } })),
    loadPrivate: vi.fn(async () => ({ bookings: [], checkIns: {}, wishlist: [] })),
    cloudBook: cloud.cloudBook,
    cloudUpdateBooking: vi.fn(async () => {}),
    cloudCancelBooking: vi.fn(async () => {}),
    cloudCheckIn: vi.fn(async () => {}),
    cloudSaveEvent: vi.fn(async () => {}),
    cloudDeleteEvent: vi.fn(async () => {}),
    cloudSetWishlist: cloud.cloudSetWishlist,
  }
})

const seat = (n) => screen.getByRole('button', { name: String(n) })

async function logIn(user) {
  renderApp('/login')
  await user.type(screen.getByLabelText('Email'), 'asha@example.com')
  await user.type(screen.getByLabelText('Password'), 'secret1')
  await user.click(document.querySelector('#loginForm .primary-btn'))
  await waitFor(() => expect(JSON.parse(localStorage.getItem('eventverseUser'))?.id).toBe('user-1'))
}

async function bookSeats(user, seats) {
  for (const n of seats) await user.click(await screen.findByRole('button', { name: String(n) }))
  await user.click(screen.getByRole('button', { name: /Continue/ }))
  await user.type(screen.getByLabelText('Full Name'), 'Asha Verma')
  await user.type(screen.getByLabelText('Email Address'), 'asha@example.com')
  await user.type(screen.getByLabelText('Phone Number'), '9876543210')
  await user.type(screen.getByLabelText('City'), 'Mohali')
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /Confirm Registration/ }))
}

describe('cloud database mode', () => {
  it('logs in through Supabase and keeps no password or account in the browser', async () => {
    const user = userEvent.setup()
    await logIn(user)
    expect(cloud.cloudSignIn).toHaveBeenCalledWith('asha@example.com', 'secret1')
    expect(localStorage.getItem('eventverseAccount')).toBeNull()
    expect(localStorage.getItem('eventverseUser')).not.toContain('secret1')
  })

  it('shows seats sold to other people as taken', async () => {
    localStorage.setItem('eventverseUser', JSON.stringify(cloud.user))
    renderApp('/events/1')
    await waitFor(() => expect(seat(5).disabled).toBe(true))
    expect(seat(6).disabled).toBe(true)
    expect(seat(8).disabled).toBe(false)
  })

  it('saves a booking in the database and shows the pass', async () => {
    cloud.cloudBook.mockResolvedValueOnce(undefined)
    localStorage.setItem('eventverseUser', JSON.stringify(cloud.user))
    const user = userEvent.setup()
    renderApp('/events/1')
    await bookSeats(user, [1, 2])
    expect(await screen.findByText("You're going!")).toBeTruthy()
    expect(cloud.cloudBook).toHaveBeenCalledWith(expect.objectContaining({ eventId: 1, seats: [1, 2], ownerEmail: 'asha@example.com' }))
  })

  it('sends the guest back to pick again when the database says a seat was just taken', async () => {
    cloud.cloudBook.mockRejectedValueOnce(Object.assign(new Error('SEAT_TAKEN'), { code: 'SEAT_TAKEN' }))
    localStorage.setItem('eventverseUser', JSON.stringify(cloud.user))
    const user = userEvent.setup()
    renderApp('/events/1')
    await bookSeats(user, [4])
    expect(await screen.findByText(/just booked by someone else/)).toBeTruthy()
    expect(await screen.findByText('Select your seats')).toBeTruthy()
    expect(screen.queryByText("You're going!")).toBeNull()
  })

  it('saves the wishlist in the database', async () => {
    localStorage.setItem('eventverseUser', JSON.stringify(cloud.user))
    const user = userEvent.setup()
    renderApp('/events')
    await user.click((await screen.findAllByLabelText('Save event'))[0])
    expect(cloud.cloudSetWishlist).toHaveBeenCalledWith(expect.anything(), true)
  })
})
