import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '../api/client'

export default function DoctorSearchPage() {
  const { date } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [doctors, setDoctors] = useState([])
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [availableSlots, setAvailableSlots] = useState([])
  const [dayOfWeek, setDayOfWeek] = useState('')
  const [formDate, setFormDate] = useState(date || '')

  useEffect(() => {
    if (date) {
      const d = new Date(date + 'T00:00:00')
      if (!isNaN(d.getTime())) setFormDate(date)
    }
  }, [date])

  const loadDoctors = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get('/doctors')
      setDoctors(response.data.items || [])
    } catch (err) {
      setError(err.message || 'Could not load doctors.')
    } finally {
      setLoading(false)
    }
  }

  const loadAvailability = async (doctorId) => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get(`/api/v1/doctors/${doctorId}/availability?date=${formDate}`)
      setAvailableSlots(response.data.availableSlots || [])
      setDayOfWeek(response.data.dayOfWeek || '')
    } catch (err) {
      setError(err.message || 'Could not load availability.')
    } finally {
      setLoading(false)
    }
  }

  const handleBookAppointment = async (event) => {
    event.preventDefault()
    if (!selectedDoctor || !formDate) {
      setError('Please select a doctor and date.')
      return
    }
    if (availableSlots.length === 0) {
      setError('No available slots for the selected date.')
      return
    }

    const booked = availableSlots[0]?.booked || []
    const startTime = availableSlots[0]?.start || ''
    if (booked.includes(startTime)) {
      setError(`This time slot (${startTime}) is already booked. Please pick another date.`)
      return
    }

    try {
      await api.post('/appointments', {
        doctorId: selectedDoctor.id,
        appointmentDate: formDate,
        appointmentTime: startTime,
        reason: 'Patient requested appointment',
      })
      navigate('/my-appointments', { replace: true })
    } catch (err) {
      setError(err.message || 'Could not book appointment.')
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="welcome-eyebrow">Doctor Search</p>
          <h1 className="page-heading">Find and Book an Appointment</h1>
          <p className="page-description">
            Search our team of doctors by specialty or name, then pick an available date and time.
          </p>
        </div>
      </div>

      {error && <p aria-live="polite" className="notice notice-error" role="alert">{error}</p>}

      {!loading && doctors.length > 0 && (
        <div className="panel table-panel">
          <div className="table-toolbar">
            <span className="table-title">Doctors</span>
            <span className="table-count">{doctors.length} doctors</span>
          </div>
          <div className="table-scroll">
            <table aria-label="Doctors records" className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Specialization</th>
                  <th>Fee</th>
                  <th className="actions-header">Action</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc.id} style={{ cursor: 'pointer' }} onClick={() => {
                    setSelectedDoctor(doc)
                    loadAvailability(doc.id)
                  }}>
                    <td>{doc.full_name}</td>
                    <td>{doc.department || '—'}</td>
                    <td>{doc.specialization || '—'}</td>
                    <td>{doc.consultation_fee != null ? doc.consultation_fee : 'N/A'}</td>
                    <td>Select</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedDoctor && (
        <div className="panel">
          <h2 className="panel-heading">
            {selectedDoctor.full_name} — {selectedDoctor.department || ''}
          </h2>

          <label className="field-label" style={{ display: 'block', marginBottom: 8 }}>
            Pick a date
            <input
              type="date"
              value={formDate}
              onChange={(e) => {
                const newDate = e.target.value
                setFormDate(newDate)
                loadAvailability(selectedDoctor.id)
              }}
              required
            />
          </label>

          {availableSlots.length > 0 && (
            <form onSubmit={handleBookAppointment} className="panel form-panel">
              <div className="form-grid">
                <label className="field-label">
                  <input
                    type="radio"
                    name="time-slot"
                    value={availableSlots[0]?.start}
                    defaultChecked={true}
                    disabled={availableSlots[0]?.booked?.includes(availableSlots[0]?.start)}
                  />
                  {availableSlots[0]?.start} - {availableSlots[0]?.end}
                  {availableSlots[0]?.booked?.length > 0 && <span className="muted"> (Booked)</span>}
                </label>
              </div>
              <div className="form-actions">
                <button className="button button-primary" disabled={!availableSlots[0] || !formDate}>
                  Book Appointment
                </button>
              </div>
            </form>
          )}

          {!availableSlots.length && <p className="muted">No availability data found for this doctor on {formDate}.</p>}
        </div>
      )}

      <div className="page-footer">
        <Link className="button" to="/my-appointments">View My Appointments</Link>
        <Link className="button" to="/dashboard">Back to Dashboard</Link>
      </div>
    </section>
  )
}