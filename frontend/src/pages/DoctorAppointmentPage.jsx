import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api/client'

const statuses = [
  ['scheduled', 'Scheduled'],
  ['checked_in', 'Checked in'],
  ['in_consultation', 'In consultation'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
  ['no_show', 'No show'],
]

export default function DoctorAppointmentPage() {
  const { appointmentId } = useParams()
  const [appointment, setAppointment] = useState(null)
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    api.get(`/appointments/${appointmentId}`)
      .then((response) => {
        if (!active) return
        setAppointment(response.data.appointment)
        setStatus(response.data.appointment.status)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Could not load appointment.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [appointmentId])

  async function saveStatus(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const response = await api.patch(`/appointments/${appointmentId}/status`, { status })
      setAppointment((current) => ({ ...current, ...response.data.appointment }))
      setNotice('Appointment status updated.')
    } catch (requestError) {
      setError(requestError.message || 'Could not update appointment status.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="welcome-eyebrow">Doctor workspace</p>
          <h1 className="page-heading">Appointment details</h1>
          <p className="page-description">Review the visit and update its status.</p>
        </div>
        <Link className="button" to="/dashboard">Back to dashboard</Link>
      </div>

      {error && <p aria-live="polite" className="notice notice-error" role="alert">{error}</p>}
      {notice && <p aria-live="polite" className="notice" role="status">{notice}</p>}
      {loading ? <div className="panel doctor-detail-panel">Loading appointment...</div> : appointment && (
        <div className="panel doctor-detail-panel">
          <div className="doctor-detail-heading">
            <div>
              <h2 className="panel-heading">{appointment.patient_name}</h2>
              <p className="doctor-appointments-subtitle">Patient {appointment.patient_code}</p>
            </div>
            <Link className="table-action-link" to={`/doctor/patients/${appointment.patient_id}`}>Open patient details</Link>
          </div>

          <dl className="appointment-details-grid">
            <div><dt>Date</dt><dd>{appointment.appointment_date}</dd></div>
            <div><dt>Time</dt><dd>{String(appointment.appointment_time || '').slice(0, 5)}</dd></div>
            <div><dt>Reason</dt><dd>{appointment.reason || 'Not provided'}</dd></div>
            <div><dt>Current status</dt><dd>{appointment.status.replaceAll('_', ' ')}</dd></div>
          </dl>

          <form className="appointment-status-form" onSubmit={saveStatus}>
            <label className="field-label" htmlFor="appointment-status">Update status
              <select className="field-input" id="appointment-status" onChange={(event) => setStatus(event.target.value)} value={status}>
                {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <button className="button button-primary" disabled={saving || status === appointment.status} type="submit">
              {saving ? 'Saving...' : 'Save status'}
            </button>
          </form>
        </div>
      )}
    </section>
  )
}
