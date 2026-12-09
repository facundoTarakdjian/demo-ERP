'use client'

import { useState, useEffect } from 'react'

const STORAGE_KEY = 'cognis-auth'
const DEMO_CODE = process.env.NEXT_PUBLIC_DEMO_CODE ?? ''

export default function DemoGate({ children }: { children: React.ReactNode }) {
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [input, setInput] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!DEMO_CODE) {
      setAuthed(true)
      return
    }
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY)
      setAuthed(stored === DEMO_CODE)
    } catch {
      setAuthed(false)
    }
  }, [])

  // No gate configured — render immediately (SSR-safe: show nothing until hydrated)
  if (!DEMO_CODE) {
    return <>{children}</>
  }

  // Still hydrating
  if (authed === null) {
    return null
  }

  if (authed) {
    return <>{children}</>
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (input === DEMO_CODE) {
      try {
        sessionStorage.setItem(STORAGE_KEY, DEMO_CODE)
      } catch {}
      setAuthed(true)
    } else {
      setError('Código incorrecto')
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f5f7f9',
        fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
      }}
    >
      <div
        style={{
          background: 'white',
          borderRadius: '12px',
          padding: '48px 40px',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
          width: '100%',
          maxWidth: '380px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '24px',
        }}
      >
        {/* Logo mark */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 40 40"
            width="40"
            height="40"
          >
            <path
              d="M13 7H7v26h6"
              fill="none"
              stroke="#2F6178"
              strokeWidth="3.2"
              strokeLinecap="square"
            />
            <path
              d="M27 7h6v26h-6"
              fill="none"
              stroke="#2F6178"
              strokeWidth="3.2"
              strokeLinecap="square"
            />
            <circle cx="20" cy="20" r="5" fill="#C26E55" />
          </svg>
          <span
            style={{
              fontSize: '20px',
              fontWeight: '700',
              color: '#1a2634',
              letterSpacing: '-0.3px',
            }}
          >
            Cognis Analytics
          </span>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <input
            type="password"
            placeholder="Código de acceso"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setError('')
            }}
            autoFocus
            style={{
              width: '100%',
              padding: '12px 14px',
              fontSize: '16px',
              border: '1.5px solid #d0dde4',
              borderRadius: '8px',
              outline: 'none',
              color: '#1a2634',
              background: '#f5f7f9',
              boxSizing: 'border-box',
            }}
          />
          {error && (
            <p
              style={{
                margin: 0,
                fontSize: '14px',
                color: '#c0392b',
                textAlign: 'center',
              }}
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '12px',
              fontSize: '16px',
              fontWeight: '600',
              color: 'white',
              background: '#2F6178',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            Entrar
          </button>
        </form>
      </div>
    </div>
  )
}
