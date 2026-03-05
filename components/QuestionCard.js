import React from 'react'

/**
 * QuestionCard renders one question with options and a comment box.
 * - Even question ids allow multiple selection using checkboxes.
 * - Odd question ids allow single selection using radio buttons.
 * - Parent component manages selected values and comments via callbacks.
 */
export default function QuestionCard({ question, value = [], comment = '', onSelect, onComment, readOnly = false }) {
  const isEven = question.id % 2 === 0

  // Select/deselect all toggle handler. For even (multi-select) we select all indices.
  // For odd (single-select) we emulate "select all" by selecting the first option,
  // and deselect by clearing selection. This preserves single-select behavior.
  const toggleSelectAll = () => {
    if (isEven) {
      const all = question.options.map((_, i) => i)
      const allSelected = all.every((i) => value.includes(i))
      onSelect(question.id, allSelected ? [] : all)
    } else {
      // For odd questions only allow single selection: toggle between none and first option
      const has = value.length > 0
      onSelect(question.id, has ? [] : [0])
    }
  }

  // Handle option change: toggle for checkbox, single-select for radio
  const handleOptionChange = (index) => {
    if (isEven) {
      const exists = value.includes(index)
      const next = exists ? value.filter((v) => v !== index) : [...value, index]
      onSelect(question.id, next)
    } else {
      onSelect(question.id, [index])
    }
  }

  return (
    <div className="question-card"><br/>
      <div className="question-text">{question.id}. {question.text}</div>
      <div align="right"  className="select-all-row">
        <button type="button" onClick={toggleSelectAll} className="select-all-btn" hidden={isEven ? false : true}>
          {isEven ? (question.options.every((_, i) => value.includes(i)) ? 'Deselect All' : 'Select All') : (value.length ? 'Clear' : 'Select')}
        </button>
      </div>

      <div className="options">
        {question.options.map((opt, idx) => (
          <label key={idx} className="option-label">
            <br/><br/>
            <input
              type={isEven ? 'checkbox' : 'radio'}
              name={`q-${question.id}`}
              checked={value.includes(idx)}
              onChange={() => handleOptionChange(idx)}
              disabled={readOnly}
            />
            <span>{opt}</span>
          </label>
        ))}
      </div>
      <br/>
      <div className="comment">
        <label>Comment (optional):</label><br/>
        <textarea
          rows={3}
          value={comment}
          onChange={(e) => onComment(question.id, e.target.value)}
          placeholder="Enter your comment for this question"
          style={{ width: '467px' }}
          readOnly={readOnly}
        />
      </div>
    </div>
  )
}
