import { useState } from 'react'
import { apiRequest, saveAuthTokens } from './api.js'

function AuthDialog({ onClose, onSuccess }) {
  const [mode, setMode] = useState('login')
  const [values, setValues] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    phone_number: '',
    password: '',
    confirm_password: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const isRegister = mode === 'register'

  const update = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const path = isRegister ? '/auth/register/' : '/auth/login/'
      const payload = isRegister
        ? values
        : { username: values.username, password: values.password }
      const result = await apiRequest(path, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      saveAuthTokens(result)
      onSuccess(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const switchMode = () => {
    setMode(isRegister ? 'login' : 'register')
    setError('')
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="booking-modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button type="button" className="modal-close" aria-label="Close sign-in dialog" onClick={onClose}>×</button>
        <span className="results-kicker">{isRegister ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</span>
        <h2 id="auth-title">{isRegister ? 'Join Rail Yatra.' : 'Sign in to continue.'}</h2>
        <p className="modal-subtitle">{isRegister ? 'Save and manage your demo bookings.' : 'Your bookings are linked to your account.'}</p>
        <form className="auth-form" onSubmit={submit}>
          {isRegister && <div className="auth-name-fields">
            <label className="passenger-input">First name<input name="first_name" autoComplete="given-name" value={values.first_name} onChange={update} required /></label>
            <label className="passenger-input">Last name<input name="last_name" autoComplete="family-name" value={values.last_name} onChange={update} /></label>
          </div>}
          {isRegister && <label className="passenger-input">Email address<input name="email" type="email" autoComplete="email" value={values.email} onChange={update} required /></label>}
          <label className="passenger-input">{isRegister ? 'Username' : 'Username or email'}<input name="username" autoComplete="username" value={values.username} onChange={update} required /></label>
          {isRegister && <label className="passenger-input">Phone number <span className="optional-label">optional</span><input name="phone_number" type="tel" autoComplete="tel" value={values.phone_number} onChange={update} /></label>}
          <label className="passenger-input">Password<input name="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={values.password} onChange={update} minLength={isRegister ? 8 : undefined} required /></label>
          {isRegister && <label className="passenger-input">Confirm password<input name="confirm_password" type="password" autoComplete="new-password" value={values.confirm_password} onChange={update} minLength={8} required /></label>}
          {error && <p className="form-error auth-error" role="alert">{error}</p>}
          <button type="submit" className="search-button modal-submit" disabled={loading}>
            {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Rail Yatra?'} <button type="button" onClick={switchMode}>{isRegister ? 'Sign in' : 'Create an account'}</button></p>
        <p className="modal-disclaimer">Demo service only. No real tickets or payments are processed.</p>
      </section>
    </div>
  )
}

export default AuthDialog
