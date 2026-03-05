import React, { useMemo, useState } from 'react'
import Head from 'next/head'
import { useRouter } from 'next/router'
import QuestionCard from '../components/QuestionCard'
import questionsData from '../data/questions.json'
import regionsData from '../data/regions.json'

/**
 * Main assessment page implemented in JavaScript.
 * - Four top dropdowns are required before starting.
 * - Five sections with six questions each (30 total sample questions).
 * - Even question ids: multi-select. Odd ids: single-select.
 * - Odd ids require a comment if the second option (index 1) is selected.
 */
export default function Home() {
  const router = useRouter()

  const currentYear = new Date().getFullYear()
  const years = useMemo(() => [currentYear, currentYear - 1, currentYear - 2, currentYear - 3], [currentYear])
  // Draft persistence keys
  const DRAFT_KEY = 'assessmentDraft'

  // Try to load draft metadata from sessionStorage (browser-only)
  const loadDraft = () => {
    if (typeof window === 'undefined') return null
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY)
      if (!raw) return null
      return JSON.parse(raw)
    } catch (err) {
      console.warn('Failed to parse draft', err)
      return null
    }
  }

  const [savedDraft, setSavedDraft] = useState(null)

  const [username, setUsername] = useState('')

  // Top dropdowns default to empty; we will restore answers only when
  // the user selects meta values that exactly match the saved draft.
  const [year, setYear] = useState('')
  const [quarter, setQuarter] = useState('')
  const [country, setCountry] = useState('')
  const [region, setRegion] = useState('')

  // Build a quick map of regions by country code from JSON file
  const regionsMap = useMemo(() => {
    const m = {}
    ;(regionsData.countries || []).forEach((c) => (m[c.code] = c.regions))
    return m
  }, [])

  // Load sections and questions from JSON file
  const sections = useMemo(() => questionsData.sections || [], [])

  const [answers, setAnswers] = useState({})
  const [comments, setComments] = useState({})
  const [started, setStarted] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [restoredForMeta, setRestoredForMeta] = useState(false)
  // For section 6 numeric inputs: map questionId -> [n1,n2,n3]
  const [numericInputs, setNumericInputs] = useState({})

  // Theme handling: light/dark using CSS class on document element
  const THEME_KEY = 'assessmentTheme'
  const [theme, setTheme] = useState(() => (typeof window !== 'undefined' ? (localStorage.getItem(THEME_KEY) || 'light') : 'light'))

  // Apply theme class to document root
  React.useEffect(() => {
    if (typeof document !== 'undefined') {
      if (theme === 'dark') document.documentElement.classList.add('theme-dark')
      else document.documentElement.classList.remove('theme-dark')
    }
    try { localStorage.setItem(THEME_KEY, theme) } catch (e) {}
  }, [theme])

  // When the user selects dropdowns that exactly match a saved draft's meta,
  // automatically restore the saved answers/comments (only once per meta).
  React.useEffect(() => {
    if (!savedDraft) return
    if (!year || !quarter || !country || !region) return
    if (restoredForMeta) return
    if (String(savedDraft.year) === String(year) && String(savedDraft.quarter) === String(quarter) && String(savedDraft.country) === String(country) && String(savedDraft.region) === String(region) && String(savedDraft.username) === String(username)) {
      setAnswers(savedDraft.answers || {})
      setComments(savedDraft.comments || {})
      setNumericInputs(savedDraft.numericInputs || {})
      setStarted(!!savedDraft.started)
      setSubmitted(!!savedDraft.submitted)
      setRestoredForMeta(true)
    }
  }, [year, quarter, country, region, savedDraft, restoredForMeta, username])

  // Fetch server-side username (Windows login) if available
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    fetch('/api/user')
      .then((r) => r.json())
      .then((j) => {
        const uname = j.username || ''
        setUsername(uname)
        const el = document.getElementById('logged-user')
        if (el) el.textContent = uname || '(unknown)'
        // Load draft only if it belongs to the same username
        try {
          const d = loadDraft()
          if (d && d.username && d.username === uname) setSavedDraft(d)
          else setSavedDraft(null)
        } catch (e) {
          setSavedDraft(null)
        }
      })
      .catch(() => {})
  }, [])

  // Export current assessment (or draft) to CSV and trigger download
  const exportCSV = () => {
    const payload = { meta: { year, quarter, country, region }, sections, answers, comments, numericInputs }
    // CSV columns: year,quarter,country,region,questionId,selectedIndices,comment,num1,num2,num3
    const rows = [['year','quarter','country','region','questionId','selectedIndices','comment','num1','num2','num3']]
    for (const sec of sections) {
      for (const q of sec.questions) {
        const sel = (answers && answers[q.id]) || []
        const comment = (comments && comments[q.id]) || ''
        const nums = (numericInputs && numericInputs[q.id]) || []
        rows.push([
          year, quarter, country, region, q.id, sel.join(';'), `"${(comment || '').replace(/"/g,'""')}"`, nums[0] || '', nums[1] || '', nums[2] || ''
        ])
      }
    }
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `assessment-${year || 'unknown'}-${quarter || 'unknown'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Import CSV and load values into the assessment. Match by questionId.
  const importCSV = (e) => {
    const f = e.target.files && e.target.files[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target.result
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l)
      if (lines.length < 2) return
      const header = lines[0].split(',')
      const data = {}
      const newAnswers = {}
      const newComments = {}
      const newNums = {}
      for (let i = 1; i < lines.length; i++) {
        // naive CSV parse: split by comma, respecting simple quoted field for comment
        const cols = lines[i].split(',')
        const qId = Number(cols[4])
        const sel = cols[5] ? cols[5].split(';').filter(s => s !== '') .map(s => Number(s)) : []
        const comment = cols[6] ? cols[6].replace(/^"|"$/g,'').replace(/""/g,'"') : ''
        const n1 = cols[7] || ''
        const n2 = cols[8] || ''
        const n3 = cols[9] || ''
        if (!isNaN(qId)) {
          if (sel.length) newAnswers[qId] = sel
          if (comment) newComments[qId] = comment
          if (n1 || n2 || n3) newNums[qId] = [n1, n2, n3]
        }
      }
      // Apply imported data into state
      setAnswers((prev) => { const merged = { ...prev, ...newAnswers }; saveDraft({ answers: merged }); return merged })
      setComments((prev) => { const merged = { ...prev, ...newComments }; saveDraft({ comments: merged }); return merged })
      setNumericInputs((prev) => { const merged = { ...prev, ...newNums }; saveDraft({ numericInputs: merged }); return merged })
      alert('Import complete. Please verify values and submit if needed.')
    }
    reader.readAsText(f)
    // clear input
    e.target.value = ''
  }

  const handleSelect = (qId, selected) => {
    setAnswers((prev) => {
      const next = { ...prev, [qId]: selected }
      saveDraft({ answers: next, comments, year, quarter, country, region, started, submitted })
      return next
    })
  }

  const handleComment = (qId, c) => {
    setComments((prev) => {
      const next = { ...prev, [qId]: c }
      saveDraft({ answers, comments: next, year, quarter, country, region, started, submitted })
      return next
    })
  }

  const handleNumericChange = (qId, idx, value) => {
    // allow only digits (we'll validate mandatory separately)
    const cleaned = value.replace(/[^0-9]/g, '')
    setNumericInputs((prev) => {
      const arr = prev[qId] ? [...prev[qId]] : ['', '', '']
      arr[idx] = cleaned
      const next = { ...prev, [qId]: arr }
      saveDraft({ answers, comments, numericInputs: next, year, quarter, country, region, started, submitted, username })
      return next
    })
  }

  // Save draft to sessionStorage for persistence between pages
  const saveDraft = (partial) => {
    const payload = {
      answers: partial.answers !== undefined ? partial.answers : answers,
      comments: partial.comments !== undefined ? partial.comments : comments,
      year: partial.year !== undefined ? partial.year : year,
      quarter: partial.quarter !== undefined ? partial.quarter : quarter,
      country: partial.country !== undefined ? partial.country : country,
      region: partial.region !== undefined ? partial.region : region,
      started: partial.started !== undefined ? partial.started : started,
      submitted: partial.submitted !== undefined ? partial.submitted : submitted,
      numericInputs: partial.numericInputs !== undefined ? partial.numericInputs : numericInputs,
      username: partial.username !== undefined ? partial.username : username
    }
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(payload)) } catch (e) { console.warn('Failed to save draft', e) }
  }

  const validate = () => {
    const errors = []
    for (const sec of sections) {
      for (const q of sec.questions) {
        // For Section 6 questions (no options) we require three numeric inputs
        if (!q.options || q.options.length === 0) {
          const nums = numericInputs[q.id] || []
          for (let i = 0; i < 3; i++) {
            if (!nums[i] || nums[i].toString().trim() === '') errors.push(`Question ${q.id} requires numeric input #${i + 1}.`)
          }
          continue
        }

        const sel = answers[q.id] || []
        if (sel.length === 0) errors.push(`Question ${q.id} is unanswered.`)
        if (q.id % 2 === 1 && sel.includes(1)) {
          const c = (comments[q.id] || '').trim()
          if (!c) errors.push(`Question ${q.id} requires a comment when Option 2 is selected.`)
        }
      }
    }
    return errors
  }

  const handleSubmit = (e) => {
    e && e.preventDefault()
    const errs = validate()
    if (errs.length > 0) {
      alert('Please fix the following before submitting:\n' + errs.join('\n'))
      return
    }

    const payload = { meta: { year, quarter, country, region }, sections, answers, comments }
    try {
      // include numeric inputs and username so results are tied to the saving user
      const full = { ...payload, numericInputs, username }
      sessionStorage.setItem('assessmentResult', JSON.stringify(full))
      // also keep the draft so coming back restores state
      setSubmitted(true)
      saveDraft({ answers, comments, numericInputs, year, quarter, country, region, started, submitted: true, username })
      router.push('/results')
    } catch (err) {
      alert('Failed to save results: ' + String(err))
    }
  }

  return (
    <div className="container">
      <Head>
        <title>Assessment</title>
      </Head>

      <main>
        <h1>Quality Assessment</h1>

        <div className="top-bar">
          <div className="top-left">
            <h3 style={{ margin: 0 }}>Quality Assessment</h3>
          </div>
          <div className="top-center">
            <button className="theme-toggle" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>Toggle Theme</button>
            <button style={{ marginLeft: 8 }} onClick={() => exportCSV()}>Export CSV</button>
            <input id="csvImport" type="file" accept="text/csv" style={{ marginLeft: 8 }} onChange={(e) => importCSV(e)} />
          </div>
          <div className="top-right">
            <div style={{ fontSize: 16 }}>Logged in user: <span id="logged-user">(loading...)</span></div>
          </div>
        </div>

        <section className="top-controls">
          <div className="control">
            <label>Year</label>
            <select value={String(year)} onChange={(e) => { setYear(e.target.value); saveDraft({ year: e.target.value }) }} disabled={submitted} style={{ width: '200px' }}>
              <option value="">Select year</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div className="control">
            <label>Quarter</label>
            <select value={quarter} onChange={(e) => { setQuarter(e.target.value); saveDraft({ quarter: e.target.value }) }} disabled={submitted} style={{ width: '200px' }}>
              <option value="">Select quarter</option>
              <option>Q1</option>
              <option>Q2</option>
              <option>Q3</option>
              <option>Q4</option>
            </select>
          </div>

          <div className="control">
            <label>Country</label>
            <select value={country} onChange={(e) => { const v = e.target.value; setCountry(v); setRegion(''); saveDraft({ country: v, region: '' }) }} disabled={submitted} style={{ width: '200px' }}>
              <option value="">Select country</option>
              {(regionsData.countries || []).map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="control">
            <label>State / Province</label>
            <select value={region} onChange={(e) => { setRegion(e.target.value); saveDraft({ region: e.target.value }) }} disabled={!country || submitted} style={{ width: '200px' }}>
              <option value="">Select region</option>
              {country && regionsMap[country].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </section>

        <div className="start">
          <button onClick={() => { setStarted(true); saveDraft({ started: true }) }} disabled={!year || !quarter || !country || !region || submitted}>Start Assessment</button>
          <button style={{ marginLeft: 8 }} onClick={() => saveDraft({})} disabled={submitted}>Save Now</button>
          {savedDraft && !started && <div style={{ marginTop: 8 }}>A saved draft exists for Year {savedDraft.year}, Quarter {savedDraft.quarter}, Country {savedDraft.country}, Region {savedDraft.region}.</div>}
        </div>

        {started && (
          <form onSubmit={handleSubmit}>
            {sections.map((sec, sIdx) => (
              <div key={sIdx} className="section">
                <h2>{sec.title}</h2>
                <div className="questions-grid">
                  {sec.questions.map((q) => {
                    // Section 6 questions have no options and expect three numeric inputs
                    if (!q.options || q.options.length === 0) {
                      const nums = numericInputs[q.id] || ['', '', '']
                      return (
                        <div key={q.id} className="question-card">
                          <div className="question-text">{q.id}. {q.text}</div>
                          <div className="numeric-inputs">
                            {[0,1,2].map((i) => (
                              <div key={i} className="numeric-row">
                                <label style={{ display:'block', fontSize:12, marginBottom:4 }}>Value {i+1}</label>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  value={nums[i] || ''}
                                  onChange={(e) => handleNumericChange(q.id, i, e.target.value)}
                                  placeholder={`Value ${i+1}`}
                                  disabled={submitted}
                                  style={{ padding:6, width:'180px' }}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    }
                    return (
                      <QuestionCard
                        key={q.id}
                        question={q}
                        value={answers[q.id] || []}
                        comment={comments[q.id] || ''}
                        onSelect={handleSelect}
                        onComment={handleComment}
                        readOnly={submitted}
                      />
                    )
                  })}
                </div>
              </div>
            ))}

            <div className="submit-row">
              {!submitted ? (
                <button type="submit">Submit Assessment</button>
              ) : (
                <div>
                  <span style={{ marginRight: 12, fontWeight: 600 }}>Assessment submitted (read-only)</span>
                  <button onClick={() => { setSubmitted(false); saveDraft({ submitted: false }) }}>Unsubmit</button>
                </div>
              )}
            </div>
          </form>
        )}
      </main>

      <style jsx>{`
        .top-bar { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px }
        .top-left { flex:0 0 auto }
        .top-center { flex:1 1 auto; display:flex; gap:8px; justify-content:center }
        .top-right { flex:0 0 auto }
        .top-controls { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:12px }
        .control { display:flex; flex-direction:column }
        .questions-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px }
        .question-card { border:1px solid #ddd; padding:8px; border-radius:6px }
        .option-label { display:flex; gap:8px; align-items:center }
        .comment textarea { width:100% }
        .submit-row { margin-top:16px }
        .numeric-inputs { display:flex; flex-direction:column; gap:8px; margin-top:8px }
        .numeric-row { display:flex; flex-direction:column }
      `}</style>
    </div>
  )
}
