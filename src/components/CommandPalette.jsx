import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useUI } from '../context/UIContext'
import { useEventFeed } from '../services/eventFeed'
import { searchPalette } from '../utils/palette'

// Ctrl/⌘ + K quick navigation: jump to any page or event with the keyboard.
export default function CommandPalette() {
  const { paletteOpen, openPalette, closePalette } = useUI()
  const { events } = useEventFeed()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (paletteOpen) closePalette()
        else openPalette()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [paletteOpen, openPalette, closePalette])

  // Focus the input when opening; give focus back to whatever opened the palette when it closes.
  useEffect(() => {
    if (!paletteOpen) return undefined
    const opener = document.activeElement
    inputRef.current?.focus()
    return () => { if (opener && document.contains(opener)) opener.focus?.() }
  }, [paletteOpen])

  const results = useMemo(() => searchPalette(query, events), [query, events])

  if (!paletteOpen) return null

  const go = (item) => {
    closePalette()
    setQuery('')
    setActive(0)
    navigate(item.to)
  }

  const onInputKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter' && results[active]) { e.preventDefault(); go(results[active]) }
    else if (e.key === 'Escape') { e.preventDefault(); closePalette() }
  }

  return createPortal(
    <div className="ev-palette-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) closePalette() }}>
      <div className="ev-palette" role="dialog" aria-modal="true" aria-label="Quick search">
        <div className="ev-palette-input">
          <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }}
            onKeyDown={onInputKey}
            placeholder="Jump to an event or page…"
            role="combobox"
            aria-expanded="true"
            aria-controls="ev-palette-list"
            aria-activedescendant={results[active] ? `opt-${results[active].id}` : undefined}
            aria-label="Search events and pages"
          />
          <kbd>Esc</kbd>
        </div>
        <ul id="ev-palette-list" role="listbox">
          {results.length === 0 && <li className="ev-palette-empty">No matches for “{query}”</li>}
          {results.map((item, i) => (
            <li
              key={item.id}
              id={`opt-${item.id}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : ''}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(item)}
            >
              <i className={`fa-solid ${item.icon}`} aria-hidden="true"></i>
              <span className="ev-palette-label">{item.label}</span>
              <small>{item.hint}</small>
            </li>
          ))}
        </ul>
        <div className="ev-palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> open</span></div>
      </div>
    </div>,
    document.body,
  )
}
