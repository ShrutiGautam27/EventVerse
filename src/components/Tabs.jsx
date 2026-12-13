import { useState } from 'react'

/** tabs = [{ id, label, content }]. Supports arrow-key navigation. */
export default function Tabs({ tabs, initial }) {
  const [active, setActive] = useState(initial ?? tabs[0]?.id)
  const move = (e, i) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    setActive(tabs[next].id)
    e.currentTarget.parentElement.children[next]?.focus()
  }
  const current = tabs.find((t) => t.id === active) ?? tabs[0]
  return (
    <div className="ev-tabs">
      <div role="tablist" className="ev-tablist">
        {tabs.map((t, i) => (
          <button
            key={t.id} role="tab" type="button" id={`tab-${t.id}`}
            aria-selected={t.id === current.id} aria-controls={`panel-${t.id}`}
            tabIndex={t.id === current.id ? 0 : -1}
            className={t.id === current.id ? 'active' : ''}
            onClick={() => setActive(t.id)} onKeyDown={(e) => move(e, i)}
          >{t.label}</button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${current.id}`} aria-labelledby={`tab-${current.id}`}>{current.content}</div>
    </div>
  )
}
