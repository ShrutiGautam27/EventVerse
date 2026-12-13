import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { hashPassword, isPasswordRecord, verifyPassword } from '../utils/password'
import { renderApp } from './helpers'

describe('password hashing', () => {
  it('stores a salted hash that checks the right password and rejects others', async () => {
    const record = await hashPassword('secret1', 1000)
    expect(isPasswordRecord(record)).toBe(true)
    expect(JSON.stringify(record)).not.toContain('secret1')
    expect(await verifyPassword('secret1', record)).toBe(true)
    expect(await verifyPassword('secret2', record)).toBe(false)
    expect(await verifyPassword('', record)).toBe(false)
  })

  it('gives the same password a different salt and hash each time', async () => {
    const a = await hashPassword('same-password', 1000)
    const b = await hashPassword('same-password', 1000)
    expect(a.salt).not.toBe(b.salt)
    expect(a.hash).not.toBe(b.hash)
  })

  it('rejects a damaged record instead of crashing', async () => {
    const record = await hashPassword('secret1', 1000)
    expect(await verifyPassword('secret1', { ...record, hash: 'abc' })).toBe(false)
    expect(await verifyPassword('secret1', null)).toBe(false)
  })

  it('upgrades an old plain-text account to a hash on the next login', async () => {
    localStorage.setItem('eventverseAccount', JSON.stringify({ name: 'Old User', email: 'old@example.com', password: 'secret1' }))
    const user = userEvent.setup()
    renderApp('/login')
    await user.type(screen.getByLabelText('Email'), 'OLD@example.com')
    await user.type(screen.getByLabelText('Password'), 'secret1')
    await user.click(document.querySelector('#loginForm .primary-btn'))
    await waitFor(() => expect(JSON.parse(localStorage.getItem('eventverseUser')).email).toBe('old@example.com'))
    const account = JSON.parse(localStorage.getItem('eventverseAccount'))
    expect(account.password).toBeUndefined()
    expect(await verifyPassword('secret1', account.passwordHash)).toBe(true)
  })
})
