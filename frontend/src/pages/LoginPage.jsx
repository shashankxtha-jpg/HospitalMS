import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

export default function LoginPage() {
  const { user, login, registerPatient } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState('')
  const [phone, setPhone] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/dashboard" replace />

  function changeMode(nextMode) {
    setMode(nextMode)
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (mode === 'register') {
        await registerPatient({ fullName, email, password, dateOfBirth, gender, phone, bloodGroup })
        navigate('/dashboard', { replace: true })
      } else {
        await login(email, password)
        navigate(location.state?.from?.pathname || '/dashboard', { replace: true })
      }
    } catch (requestError) {
      setError(requestError.message || (mode === 'register' ? 'Could not create your account.' : 'Could not sign in. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  const isRegistering = mode === 'register'

  return (
    <main className="login-page">
      <div className="login-wrap">
        <div className="brand login-brand">
          <span aria-hidden="true" className="brand-mark">N</span>
          <span>
            <span className="brand-name">NIROG</span>
            <span className="brand-caption">Hospital workspace</span>
          </span>
        </div>

        <form className="login-card" onSubmit={submit}>
          <h1 className="login-title">{isRegistering ? 'Patient registration' : 'Sign in'}</h1>
          <p className="login-copy">
            {isRegistering ? 'Create an account to access your patient portal.' : 'Sign in with your hospital or patient account.'}
          </p>

          {error && <p aria-live="polite" className="notice notice-error" role="alert">{error}</p>}

          <div className="login-fields">
            {isRegistering && (
              <label className="field-label" htmlFor="fullName">
                Full name
                <input
                  autoComplete="name"
                  className="field-input"
                  id="fullName"
                  onChange={(event) => setFullName(event.target.value)}
                  required
                  value={fullName}
                />
              </label>
            )}

            <label className="field-label" htmlFor="email">
              Email address
              <input
                autoComplete="username"
                className="field-input"
                id="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>

            <label className="field-label" htmlFor="password">
              Password
              <input
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                className="field-input"
                id="password"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>

            {isRegistering && (
              <>
                <label className="field-label" htmlFor="dateOfBirth">
                  Date of birth
                  <input
                    className="field-input"
                    id="dateOfBirth"
                    onChange={(event) => setDateOfBirth(event.target.value)}
                    required
                    type="date"
                    value={dateOfBirth}
                  />
                </label>
                <label className="field-label" htmlFor="gender">
                  Gender
                  <select
                    className="field-input"
                    id="gender"
                    onChange={(event) => setGender(event.target.value)}
                    required
                    value={gender}
                  >
                    <option disabled value="">Select gender</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="field-label" htmlFor="phone">
                  Phone (optional)
                  <input
                    autoComplete="tel"
                    className="field-input"
                    id="phone"
                    onChange={(event) => setPhone(event.target.value)}
                    type="tel"
                    value={phone}
                  />
                </label>
                <label className="field-label" htmlFor="bloodGroup">
                  Blood group (optional)
                  <select
                    className="field-input"
                    id="bloodGroup"
                    onChange={(event) => setBloodGroup(event.target.value)}
                    value={bloodGroup}
                  >
                    <option value="">Not specified</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((group) => (
                      <option key={group} value={group}>{group}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </div>

          <button className="button button-primary login-submit" disabled={loading} type="submit">
            {loading ? (isRegistering ? 'Creating account...' : 'Signing in...') : (isRegistering ? 'Create account' : 'Sign in')}
          </button>
        </form>

        <p className="login-switch">
          {isRegistering ? 'Already have an account?' : 'New patient?'}{' '}
          <button onClick={() => changeMode(isRegistering ? 'login' : 'register')} type="button">
            {isRegistering ? 'Sign in' : 'Create a patient account'}
          </button>
        </p>
        <p className="login-footer">Nirog Hospital Management System</p>
      </div>
    </main>
  )
}
