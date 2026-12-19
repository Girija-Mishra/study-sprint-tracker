import { useState } from 'react'

function isEmailValid(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

function getValidationErrors(mode, values) {
  const errors = {}
  if (mode === 'signup' && !values.name.trim()) {
    errors.name = 'Enter your name.'
  } else if (mode === 'signup' && values.name.trim().length > 100) {
    errors.name = 'Name must be 100 characters or fewer.'
  }

  if (
    mode === 'signup' &&
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,29}$/.test(values.username.trim())
  ) {
    errors.username = 'Use 3–30 letters, numbers, dots, underscores, or hyphens.'
  }

  if (!isEmailValid(values.email)) {
    errors.email = 'Enter a valid email address.'
  } else if (values.email.trim().length > 254) {
    errors.email = 'Email must be 254 characters or fewer.'
  }

  if (mode === 'signup') {
    if (values.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.'
    } else if (new TextEncoder().encode(values.password).length > 72) {
      errors.password = 'Password must be no more than 72 UTF-8 bytes.'
    }

    if (values.confirmPassword !== values.password) {
      errors.confirmPassword = 'Passwords do not match.'
    }
  } else if (!values.password) {
    errors.password = 'Enter your password.'
  } else if (new TextEncoder().encode(values.password).length > 72) {
    errors.password = 'Password must be no more than 72 UTF-8 bytes.'
  }

  return errors
}

function AuthForm({ mode, onSubmit, onSwitch }) {
  const isSignup = mode === 'signup'
  const [values, setValues] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    setFormError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const validationErrors = getValidationErrors(mode, values)
    setErrors(validationErrors)
    setFormError('')

    if (Object.keys(validationErrors).length > 0) return

    setIsSubmitting(true)
    try {
      const credentials = {
        email: values.email.trim(),
        password: values.password,
      }
      if (isSignup) {
        credentials.name = values.name.trim()
        credentials.username = values.username.trim().toLowerCase()
      }
      await onSubmit(credentials)
    } catch (error) {
      const serverErrors = error.details
      if (Array.isArray(serverErrors) && serverErrors.length > 0) {
        setFormError(serverErrors.join(' '))
      } else {
        setFormError(error.message || 'We could not complete your request.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section aria-labelledby="auth-title" className="auth-card">
        <a aria-label="Study Sprint Tracker" className="auth-brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            <svg fill="none" viewBox="0 0 24 24">
              <path
                d="M13.2 2.8 5.6 13h5.1l-.7 8.2L18.4 11h-5.1l-.1-8.2Z"
                fill="currentColor"
              />
            </svg>
          </span>
          <span>
            <strong>Study Sprint</strong>
            <small>TRACKER</small>
          </span>
        </a>

        <p className="section-eyebrow">{isSignup ? 'Start your journey' : 'Your focus space'}</p>
        <h1 id="auth-title">{isSignup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-description">
          {isSignup
            ? 'Build a steady study rhythm, one focused session at a time.'
            : 'Sign in to pick up where your progress left off.'}
        </p>

        {formError && (
          <p aria-live="polite" className="auth-error" role="alert">
            {formError}
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {isSignup && (
            <AuthField
              autoComplete="name"
              error={errors.name}
              label="Your name"
              name="name"
              onChange={handleChange}
              value={values.name}
            />
          )}
          {isSignup && (
            <AuthField
              autoComplete="username"
              error={errors.username}
              label="Username"
              name="username"
              onChange={handleChange}
              value={values.username}
            />
          )}
          <AuthField
            autoComplete="email"
            error={errors.email}
            label="Email address"
            name="email"
            onChange={handleChange}
            type="email"
            value={values.email}
          />
          <AuthField
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            error={errors.password}
            label="Password"
            name="password"
            onChange={handleChange}
            type="password"
            value={values.password}
          />
          {isSignup && (
            <AuthField
              autoComplete="new-password"
              error={errors.confirmPassword}
              label="Confirm password"
              name="confirmPassword"
              onChange={handleChange}
              type="password"
              value={values.confirmPassword}
            />
          )}
          <button
            className="auth-submit"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting
              ? isSignup
                ? 'Creating account…'
                : 'Signing in…'
              : isSignup
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {isSignup ? 'Already have an account?' : 'New to Study Sprint?'}
          <button onClick={onSwitch} type="button">
            {isSignup ? 'Sign in' : 'Create an account'}
          </button>
        </p>
        <p className="auth-privacy">
          Your sign-in is protected with a secure HttpOnly cookie.
        </p>
      </section>
      <aside aria-hidden="true" className="auth-aside">
        <div className="auth-aside-orbit auth-aside-orbit-one" />
        <div className="auth-aside-orbit auth-aside-orbit-two" />
        <div className="auth-aside-content">
          <span className="auth-aside-spark">✦</span>
          <p className="section-eyebrow">Make progress feel simple</p>
          <h2>Small sprints.<br />Big momentum.</h2>
          <p>Give your goals a little time and a lot of consistency.</p>
        </div>
      </aside>
    </main>
  )
}

function AuthField({
  autoComplete,
  error,
  label,
  name,
  onChange,
  type = 'text',
  value,
}) {
  const errorId = `${name}-error`
  return (
    <div className="auth-field">
      <label htmlFor={name}>{label}</label>
      <input
        aria-describedby={error ? errorId : undefined}
        aria-invalid={Boolean(error)}
        autoComplete={autoComplete}
        id={name}
        name={name}
        onChange={onChange}
        type={type}
        value={value}
      />
      {error && <span className="auth-field-error" id={errorId}>{error}</span>}
    </div>
  )
}

export default AuthForm
