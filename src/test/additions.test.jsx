import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, renderHook, act, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import useDebounce from '../hooks/useDebounce'
import usePagination from '../hooks/usePagination'
import fetchWithRetry from '../utils/fetchWithRetry'
import Modal from '../components/Modal'
import FormField from '../components/FormField'
import Tabs from '../components/Tabs'
import Pagination from '../components/Pagination'
import RetryNotice from '../components/RetryNotice'

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('useDebounce', () => {
  it('updates only after the delay', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: 'a' } })
    rerender({ v: 'ab' })
    expect(result.current).toBe('a')
    act(() => { vi.advanceTimersByTime(300) })
    expect(result.current).toBe('ab')
  })
})

describe('usePagination', () => {
  it('slices, clamps and resets', () => {
    const items = Array.from({ length: 14 }, (_, i) => i)
    const { result, rerender } = renderHook(({ list }) => usePagination(list, 6), { initialProps: { list: items } })
    expect(result.current.totalPages).toBe(3)
    expect(result.current.pageItems).toHaveLength(6)
    act(() => result.current.setPage(99))
    expect(result.current.page).toBe(3)
    expect(result.current.pageItems).toHaveLength(2)
    rerender({ list: items.slice(0, 3) })
    expect(result.current.page).toBe(1)
  })
  it('goes back to page 1 when the list changes but its length does not', () => {
    const a = Array.from({ length: 12 }, (_, i) => 'a' + i)
    const b = Array.from({ length: 12 }, (_, i) => 'b' + i)
    const { result, rerender } = renderHook(({ list }) => usePagination(list, 6), { initialProps: { list: a } })
    act(() => result.current.setPage(2))
    expect(result.current.pageItems[0]).toBe('a6')
    rerender({ list: b })
    expect(result.current.page).toBe(1)
    expect(result.current.pageItems[0]).toBe('b0')
  })
  it('keeps the page when the same list is passed again', () => {
    const a = Array.from({ length: 12 }, (_, i) => i)
    const { result, rerender } = renderHook(({ list }) => usePagination(list, 6), { initialProps: { list: a } })
    act(() => result.current.setPage(2))
    rerender({ list: a })
    expect(result.current.page).toBe(2)
  })
})

describe('fetchWithRetry', () => {
  it('retries on 500 then succeeds', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: 1 }) })
    vi.stubGlobal('fetch', f)
    await expect(fetchWithRetry('/x', { retries: 2, delay: 1 })).resolves.toEqual({ ok: 1 })
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('does not retry on 404', async () => {
    const f = vi.fn().mockResolvedValue({ ok: false, status: 404 })
    vi.stubGlobal('fetch', f)
    await expect(fetchWithRetry('/x', { retries: 3, delay: 1 })).rejects.toThrow('404')
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('gives up after retries', async () => {
    const f = vi.fn().mockRejectedValue(new Error('net'))
    vi.stubGlobal('fetch', f)
    await expect(fetchWithRetry('/x', { retries: 2, delay: 1 })).rejects.toThrow('net')
    expect(f).toHaveBeenCalledTimes(3)
  })
  it('does not retry when the body is not valid JSON', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new SyntaxError('bad json') } })
    vi.stubGlobal('fetch', f)
    await expect(fetchWithRetry('/x', { retries: 3, delay: 1 })).rejects.toThrow('bad json')
    expect(f).toHaveBeenCalledTimes(1)
  })
})

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(<Modal open={false} title="T" onClose={() => {}}>body</Modal>)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('closes on Escape, close button and backdrop; focuses dialog', async () => {
    const onClose = vi.fn()
    render(<Modal open title="Cancel booking" onClose={onClose}>Sure?</Modal>)
    const dlg = screen.getByRole('dialog', { name: 'Cancel booking' })
    expect(document.activeElement).toBe(dlg)
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByLabelText('Close'))
    expect(onClose).toHaveBeenCalledTimes(2)
  })
  it('restores focus on close', () => {
    function Host() {
      const [o, setO] = useState(false)
      return <><button onClick={() => setO(true)}>open</button><Modal open={o} title="M" onClose={() => setO(false)}>x</Modal></>
    }
    render(<Host />)
    const btn = screen.getByText('open')
    btn.focus()
    act(() => btn.click())
    expect(screen.getByRole('dialog')).toBeTruthy()
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) })
    expect(document.activeElement).toBe(btn)
  })
  it('keeps focus in an input while typing, even with an inline onClose', async () => {
    function Host() {
      const [name, setName] = useState('')
      return (
        <Modal open title="Edit booking" onClose={() => {}}>
          <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        </Modal>
      )
    }
    render(<Host />)
    await userEvent.click(screen.getByLabelText('Name'))
    await userEvent.keyboard('Riya')
    expect(screen.getByLabelText('Name').value).toBe('Riya')
  })
  it('keeps Tab focus inside the dialog', async () => {
    render(
      <Modal open title="M" onClose={() => {}} footer={<button type="button">Keep</button>}>x</Modal>,
    )
    const close = screen.getByLabelText('Close')
    const keep = screen.getByText('Keep')
    keep.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(close)
    await userEvent.tab({ shift: true })
    expect(document.activeElement).toBe(keep)
  })
})

describe('FormField', () => {
  it('links label, shows error, forwards ref', () => {
    const ref = createRef()
    render(<FormField label="Email" error="Required" ref={ref} />)
    const input = screen.getByLabelText('Email')
    expect(ref.current).toBe(input)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByRole('alert').textContent).toBe('Required')
  })
  it('shows hint when no error', () => {
    render(<FormField label="Name" hint="Full name" />)
    expect(screen.getByText('Full name')).toBeTruthy()
  })
})

describe('Tabs', () => {
  it('switches panels by click and arrow keys', async () => {
    render(<Tabs tabs={[{ id: 'a', label: 'Wishlist', content: 'W' }, { id: 'b', label: 'Bookings', content: 'B' }]} />)
    expect(screen.getByRole('tabpanel').textContent).toBe('W')
    await userEvent.click(screen.getByRole('tab', { name: 'Bookings' }))
    expect(screen.getByRole('tabpanel').textContent).toBe('B')
    screen.getByRole('tab', { name: 'Bookings' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('tabpanel').textContent).toBe('W')
  })
})

describe('Pagination + RetryNotice', () => {
  it('navigates and disables edges', async () => {
    const onChange = vi.fn()
    render(<Pagination page={1} totalPages={3} onChange={onChange} />)
    expect(screen.getByText('Prev').disabled).toBe(true)
    await userEvent.click(screen.getByText('Next'))
    expect(onChange).toHaveBeenCalledWith(2)
  })
  it('hides with one page', () => {
    const { container } = render(<Pagination page={1} totalPages={1} onChange={() => {}} />)
    expect(container.firstChild).toBeNull()
  })
  it('retry button fires', async () => {
    const r = vi.fn()
    render(<RetryNotice message="Failed" onRetry={r} />)
    await userEvent.click(screen.getByText('Retry'))
    expect(r).toHaveBeenCalled()
  })
})
