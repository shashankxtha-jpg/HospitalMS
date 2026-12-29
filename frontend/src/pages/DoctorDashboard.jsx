import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'

const statuses = [
  ['scheduled', 'Scheduled'],
  ['checked_in', 'Checked in'],
  ['in_consultation', 'In consultation'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
  ['no_show', 'No show'],
]

function formatTime(time) {
  return time ? String(time).slice(0, 5) : 'Time not set'
}

export default function DoctorDashboard({ user }) {
  const [todayAppointments, setTodayAppointments] = useState([])
  const [upcomingCount, setUpcomingCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadAppointments = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [todayResponse, upcomingResponse] = await Promise.all([
        api.get('/appointments/my-appointments?filter=today'),
        api.get('/appointments/my-appointments?filter=upcoming'),
      ])
      setTodayAppointments(todayResponse.data.items || [])
      setUpcomingCount(upcomingResponse.data.items?.length || 0)
    } catch (requestError) {
      setError(requestError.message || 'Could not load your appointments.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(loadAppointments, 0)
    return () => clearTimeout(timer)
  }, [loadAppointments])

  async function updateStatus(appointment, status) {
    setError('')
    setNotice('')
    setUpdatingId(appointment.id)
    try {
      const response = await api.patch(`/appointments/${appointment.id}/status`, { status })
      setTodayAppointments((current) => current.map((item) => (
        item.id === appointment.id ? { ...item, ...response.data.appointment } : item
      )))
      setNotice(`Appointment for ${appointment.patient_name} updated.`)
    } catch (requestError) {
      setError(requestError.message || 'Could not update appointment status.')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <section className="doctor-dashboard">
      <div className="page-header doctor-welcome">
        <div>
          <p className="welcome-eyebrow">Doctor workspace</p>
          <h1 className="page-heading">Welcome, {user.fullName}</h1>
          <p className="page-description">Your appointments and patient care for today.</p>
        </div>
        <Link className="button" to="/appointments">All appointments</Link>
      </div>

      <div className="doctor-stat-grid">
        <article className="panel doctor-stat">
          <span className="doctor-stat-label">Today's appointments</span>
          <strong className="doctor-stat-value">{loading ? '...' : todayAppointments.length}</strong>
        </article>
        <article className="panel doctor-stat">
          <span className="doctor-stat-label">Upcoming appointments</span>
          <strong className="doctor-stat-value">{loading ? '...' : upcomingCount}</strong>
        </article>
      </div>

      {error && <p aria-live="polite" className="notice notice-error" role="alert">{error}</p>}
      {notice && <p aria-live="polite" className="notice" role="status">{notice}</p>}

      <section className="panel doctor-appointments">
        <div className="doctor-appointments-header">
          <div>
            <h2 className="panel-heading">Today's schedule</h2>
            <p className="doctor-appointments-subtitle">Appointments assigned to you</p>
          </div>
          <button className="button" disabled={loading} onClick={loadAppointments} type="button">
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {loading ? (
          <p className="doctor-empty">Loading appointments...</p>
        ) : todayAppointments.length === 0 ? (
          <p className="doctor-empty">You have no appointments today.</p>
        ) : (
          <div className="doctor-appointment-list">
            {todayAppointments.map((appointment) => (
              <article className="doctor-appointment-row" key={appointment.id}>
                <time className="doctor-appointment-time">{formatTime(appointment.appointment_time)}</time>
                <div className="doctor-appointment-patient">
                  <Link className="doctor-patient-link" to={`/doctor/patients/${appointment.patient_id}`}>
                    {appointment.patient_name}
                  </Link>
                  <span className="doctor-appointment-status">{appointment.status.replaceAll('_', ' ')}</span>
                </div>
                <div className="doctor-appointment-actions">
                  <select
                    aria-label={`Status for ${appointment.patient_name}`}
                    className="status-select"
                    disabled={updatingId === appointment.id}
                    onChange={(event) => updateStatus(appointment, event.target.value)}
                    value={appointment.status}
                  >
                    {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <Link className="table-action-link" to={`/doctor/appointments/${appointment.id}`}>Open appointment</Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}
