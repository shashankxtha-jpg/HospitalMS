import { useState } from 'react'
import api from '../api/client'
import AuthContext from './authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('nirog_user')
    return savedUser ? JSON.parse(savedUser) : null
  })

  async function login(email, password) {
    const response = await api.post('/auth/login', { email, password })
    saveSession(response.data)
    return response.data.user
  }

  async function registerPatient(details) {
    const response = await api.post('/auth/register', details)
    saveSession(response.data)
    return response.data.user
  }

  function saveSession(session) {
    localStorage.setItem('nirog_token', session.token)
    localStorage.setItem('nirog_user', JSON.stringify(session.user))
    setUser(session.user)
  }

  function logout() {
    localStorage.removeItem('nirog_token')
    localStorage.removeItem('nirog_user')
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, registerPatient, logout }}>{children}</AuthContext.Provider>
}
