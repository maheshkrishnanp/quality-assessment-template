import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/router'

// Results page: reads assessmentResult from sessionStorage and displays it
export default function Results() {
  const router = useRouter()
  const [payload, setPayload] = useState(null)

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('assessmentResult')
      if (!raw) {
        router.replace('/')
        return
      }
      const parsed = JSON.parse(raw)
      // verify the result belongs to the currently logged-in user
      fetch('/api/user').then(r => r.json()).then(u => {
        const uname = u.username || ''
        if (parsed.username && parsed.username !== uname) {
          alert('This assessment was saved by a different user and cannot be viewed here.')
          router.replace('/')
          return
        }
        setPayload(parsed)
      }).catch(() => setPayload(parsed))
    } catch (err) {
      console.error('Failed to read results', err)
      router.replace('/')
    }
  }, [router])

  if (!payload) return <div>Loading results...</div>

  return (
    <div className="container">
      <h1>Assessment Results</h1>

      <section className="meta">
        <div><strong>Year:</strong> {payload.meta.year}</div>
        <div><strong>Quarter:</strong> {payload.meta.quarter}</div>
        <div><strong>Country:</strong> {payload.meta.country}</div>
        <div><strong>Region:</strong> {payload.meta.region}</div>
      </section>

      {payload.sections.map((sec, sIdx) => (
        <div key={sIdx} className="section-summary">
          <h2>{sec.title}</h2>
          <div className="questions-summary">
            {sec.questions.map((q) => {
              const sel = (payload.answers && payload.answers[q.id]) || []
              const comment = (payload.comments && payload.comments[q.id]) || ''
              // numeric inputs for section 6
              const nums = (payload.numericInputs && payload.numericInputs[q.id]) || []
              return (
                <div key={q.id} className="q-row">
                  <div className="q-text">{q.id}. {q.text}</div>
                  {(!q.options || q.options.length === 0) ? (
                    <div className="q-nums">Values: {nums.length ? nums.join(', ') : '—'}</div>
                  ) : (
                    <div className="q-ans">Selected: {sel.length ? sel.map(i => q.options[i]).join(', ') : '—'}</div>
                  )}
                  <div className="q-comment">Comment: {comment ? comment : '—'}</div>
                </div>
              )
            })}
          </div>
        </div>
      ))}

      <div style={{ marginTop: 20 }}>
        <button onClick={() => {
          // Navigate back to assessment. We rely on a saved draft in sessionStorage to restore state.
          router.push('/')
        }}>Back to Assessment</button>
        <button style={{ marginLeft: 8 }} onClick={() => {
          // Mark draft as unsubmitted so user can edit again
          try {
            const raw = sessionStorage.getItem('assessmentDraft')
            if (raw) {
              const d = JSON.parse(raw)
              d.submitted = false
              sessionStorage.setItem('assessmentDraft', JSON.stringify(d))
            }
          } catch (e) { console.warn('Failed to unsubmit', e) }
          router.push('/')
        }}>Unsubmit</button>
      </div>

      <style jsx>{`
        .meta { display:flex; gap:20px; margin-bottom:12px }
        .q-row { border-bottom:1px solid #eee; padding:8px 0 }
        .q-text { font-weight:600 }
        .q-ans, .q-comment { margin-top:4px }
      `}</style>
    </div>
  )
}
