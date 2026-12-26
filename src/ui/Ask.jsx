import { useRef, useState } from 'react'
import { load, search } from '../lib/search.js'
import { Arrow } from './icons.jsx'
import { person, questions } from '../data/person.js'

// which stop to open when a fact lives inside another room
const STEP = { ios: 0, android: 1, web: 2, erp: 3, all: 0, switchlink: 0, biotradx: 1, medhly: 2, knorbay: 3 }

export default function Ask({ onHits, goTo }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null)
  const input = useRef(null)

  const run = async (text) => {
    const question = text.trim()
    if (!question) return input.current?.focus()
    setQ(question)
    await load()
    const r = search(question)
    setRes({ ...r, question })
    onHits(r.hits.map((h) => h.i))
  }
  const top = res?.sure ? res.hits[0].fact : null

  return (
    <div>
      <form className="ask mt-6 flex h-[3.75rem] items-center gap-2 pr-2 pl-6" onSubmit={(e) => { e.preventDefault(); run(q) }}>
        <label htmlFor="ask" className="sr-only">Ask about my work</label>
        <input ref={input} id="ask" value={q} onFocus={() => load()} onChange={(e) => setQ(e.target.value)} placeholder="Ask about my work" autoComplete="off" enterKeyHint="search" maxLength={140} className="h-full min-w-0 flex-1 bg-transparent text-[1.0625rem] font-semibold" />
        <button type="submit" aria-label="Ask" className="go grid size-11 shrink-0 place-items-center rounded-full transition-transform hover:scale-105 active:scale-95"><Arrow up /></button>
      </form>
      <ul className="chips mt-3 flex flex-wrap gap-2">
        {questions.map((s, i) => (
          <li key={s} className={i > 1 ? 'spare' : ''}>
            <button type="button" onClick={() => run(s)} className="min-h-11 rounded-full border-2 border-current px-4 font-bold transition-colors hover:bg-(--ink) hover:text-(--ground)">{s}</button>
          </li>
        ))}
      </ul>
      <div className="reply mt-5" aria-live="polite">
        {top && (
          <p key={top.id + res.question} className="in text-xl leading-snug font-bold">
            {top.t}{' '}
            {top.room !== 'mind' && top.room !== 'open' && (
              <button type="button" className="inline-flex min-h-6 items-center gap-1 underline decoration-2 underline-offset-4" onClick={() => goTo(top.room, STEP[top.id])}>Show me</button>
            )}
          </p>
        )}
        {res && !res.sure && (
          <p key={res.question} className="in text-xl leading-snug font-bold">
            I don’t have that one, and I won’t guess.{' '}
            <a className="underline decoration-2 underline-offset-4" href={`mailto:${person.email}?subject=${encodeURIComponent(res.question)}`}>Ask me by email</a>.
          </p>
        )}
      </div>
    </div>
  )
}
