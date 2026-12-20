import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { runBlindBoolean } from '../api'
import ModeToggle from '../components/ModeToggle'
import HitsDisplay from '../components/HitsDisplay'
import HintPanel from '../components/HintPanel'
import ExamplesPanel from '../components/ExamplesPanel'
import { CHALLENGE_DETAILS } from '../data/challengeData'

export default function BlindBoolean({ mode, setMode }) {
  const challenge = CHALLENGE_DETAILS['blind-boolean']
  const [email, setEmail] = useState('MARY.SMITH@sakilacustomer.org')
  const [lastName, setLastName] = useState('SMITH')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [lastSubmittedPayload, setLastSubmittedPayload] = useState('MARY.SMITH@sakilacustomer.org / SMITH')

  async function handleSubmit(e, overrideEmail, overrideLastName) {
    if (e) e.preventDefault()
    const emailToRun = overrideEmail !== undefined ? overrideEmail : email
    const lastNameToRun = overrideLastName !== undefined ? overrideLastName : lastName
    setLoading(true)
    setLastSubmittedPayload(`${emailToRun} / ${lastNameToRun}`)
    try {
      const data = await runBlindBoolean(mode, emailToRun, lastNameToRun)
      setResult(data)
    } catch (err) {
      setResult({
        mode,
        query: `SELECT customer_id FROM customer WHERE email='${emailToRun}' AND last_name='${lastNameToRun}'`,
        error: err.message,
        success: false,
        message: 'No matching customer'
      })
    } finally {
      setLoading(false)
    }
  }

  function handleSelectExample(payload) {
    if (payload.email !== undefined && payload.lastName !== undefined) {
      setEmail(payload.email)
      setLastName(payload.lastName)
      handleSubmit(null, payload.email, payload.lastName)
    }
  }

  return (
    <div className="challenge-container">
      {/* Breadcrumb Navigation */}
      <nav className="breadcrumb-nav">
        <Link to="/" className="breadcrumb-link">Overview</Link>
        <span className="breadcrumb-separator">/</span>
        <span className="breadcrumb-current">Challenge {challenge.number}: {challenge.title}</span>
      </nav>

      {/* Hero Header */}
      <div className="challenge-hero">
        <div className="hero-top-row">
          <span className="challenge-id-badge">LAB {challenge.number}</span>
          <span className="challenge-category-pill">{challenge.badge}</span>
          <span className="challenge-target-pill">Target: <code>{challenge.target}</code></span>
        </div>
        <h1 className="challenge-main-title">{challenge.title}</h1>
        <p className="challenge-lead-desc">{challenge.scenarioDescription}</p>
      </div>

      {/* Two-Column Grid */}
      <div className="challenge-grid-layout">
        {/* Left Column */}
        <div className="challenge-controls-col">
          <ModeToggle
            mode={mode}
            setMode={setMode}
            onModeChange={() => setResult(null)}
          />

          {/* Customer Record Verification Interface */}
          <div className="simulated-app-card">
            <div className="app-card-header">
              <span className="terminal-dot red"></span>
              <span className="terminal-dot yellow"></span>
              <span className="terminal-dot green"></span>
              <span className="app-card-title">Sakila Customer Verification</span>
            </div>

            <form onSubmit={(e) => handleSubmit(e)} className="target-form">
              <div className="form-group">
                <label htmlFor="emailInput" className="form-label">
                  Customer Email (<code>customer.email</code>)
                </label>
                <input
                  id="emailInput"
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Customer email or SQL payload..."
                  className="form-input code-font"
                />
              </div>

              <div className="form-group">
                <label htmlFor="lastNameInput" className="form-label">
                  Last Name (<code>customer.last_name</code>)
                </label>
                <input
                  id="lastNameInput"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Surname or SQL payload..."
                  className="form-input code-font"
                />
                <span className="field-hint">
                  {mode === 'vulnerable'
                    ? "Both fields are interpolated into: SELECT customer_id FROM customer WHERE email='...' AND last_name='...'"
                    : 'Parameterized: safe placeholders %s for email and last name.'}
                </span>
              </div>

              <div className="form-actions-row">
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-submit-payload"
                >
                  {loading ? (
                    <>
                      <span className="spinner"></span> Checking Customer...
                    </>
                  ) : (
                    <>
                      <span>Verify Customer</span>
                      <span className="btn-arrow">→</span>
                    </>
                  )}
                </button>

                <div className="quick-fill-chips">
                  <span className="quick-fill-label">Quick test:</span>
                  <button type="button" onClick={() => {
                    setEmail("' OR '1'='1-- -")
                    setLastName('x')
                    handleSubmit(null, "' OR '1'='1-- -", 'x')
                  }}>
                    ' OR '1'='1-- -
                  </button>
                  <button type="button" onClick={() => {
                    setEmail('not-a-customer@example.test')
                    setLastName("' OR '1'='1")
                    handleSubmit(null, 'not-a-customer@example.test', "' OR '1'='1")
                  }}>
                    ' OR '1'='1
                  </button>
                </div>
              </div>
            </form>
          </div>

          <HintPanel hints={challenge.hints} />

          <ExamplesPanel
            examples={challenge.examples}
            onSelectExample={handleSelectExample}
            currentPayload={`${email} / ${lastName}`}
          />
        </div>

        {/* Right Column: Hits & Visualizer */}
        <div className="challenge-results-col">
          {result ? (
            <div className="results-wrapper">
              <HitsDisplay
                result={result}
                mode={mode}
                payloadText={lastSubmittedPayload}
                challengeType="blind-boolean"
                baseTemplate={challenge.baseQueryTemplate}
              />
            </div>
          ) : (
            <div className="empty-state-card">
              <div className="empty-state-icon">🔐</div>
              <h3>Customer Verification Awaiting Input</h3>
              <p>
                Verify a customer record above or select a scenario from the
                <strong> Interactive Injection Playbook</strong> to test boolean conditions, inline comments, and character-by-character inference from Sakila customer data.
              </p>
              <div className="empty-state-suggestions">
                <span className="suggestion-pill">1. Test a known Sakila customer</span>
                <span className="suggestion-pill">2. Try a boolean tautology</span>
                <span className="suggestion-pill">3. Infer customer data with SUBSTRING</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
