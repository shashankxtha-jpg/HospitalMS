import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import useAuth from '../hooks/useAuth'

const appointmentStatuses = [
  ['scheduled', 'Scheduled'],
  ['checked_in', 'Checked in'],
  ['in_consultation', 'In consultation'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
  ['no_show', 'No show'],
]

function displayValue(value) {
  if (value === null || value === undefined || value === '') return 'Not provided'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

export default function ResourcePage({ title, description, endpoint, columns, formFields, createRoles, rowAction, statusEndpoint }) {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState({})
  const [statusUpdatingId, setStatusUpdatingId] = useState(null)
  const canCreate = formFields && createRoles?.includes(user.role)
  const canUpdateStatus = statusEndpoint && ['admin', 'receptionist', 'doctor', 'nurse'].includes(user.role)

  const loadItems = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get(endpoint)
      setItems(response.data.items || [])
    } catch (requestError) {
      setError(requestError.message || 'Could not load records.')
    } finally {
      setLoading(false)
    }
  }, [endpoint])

  useEffect(() => {
    const timer = setTimeout(loadItems, 0)
    return () => clearTimeout(timer)
  }, [loadItems])

  async function submit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const response = await api.post(endpoint, form)
      setNotice(response.message || 'Record saved.')
      setForm({})
      await loadItems()
    } catch (requestError) {
      setError(requestError.message || 'Could not save record.')
    } finally {
      setSaving(false)
    }
  }

  async function updateStatus(item, status) {
    setError('')
    setNotice('')
    setStatusUpdatingId(item.id)
    try {
      const response = await api.patch(`${statusEndpoint}/${item.id}/status`, { status })
      const appointment = response.data.appointment
      setItems((current) => current.map((record) => record.id === item.id ? { ...record, ...appointment } : record))
      setNotice('Appointment status updated.')
    } catch (requestError) {
      setError(requestError.message || 'Could not update appointment status.')
    } finally {
      setStatusUpdatingId(null)
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-heading">{title}</h1>
          <p className="page-description">{description}</p>
        </div>
        <button className="button" disabled={loading} onClick={loadItems} type="button">
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && <p aria-live="polite" className="notice notice-error" role="alert">{error}</p>}
      {notice && <p aria-live="polite" className="notice" role="status">{notice}</p>}

      {canCreate && (
        <form className="panel form-panel" onSubmit={submit}>
          <h2 className="panel-heading">Add record</h2>
          <div className="form-grid">
            {formFields.filter((field) => !field.roles || field.roles.includes(user.role)).map((field) => (
              <label className="field-label" htmlFor={`field-${field.name}`} key={field.name}>
                {field.label}
                <input
                  autoComplete="off"
                  className="field-input"
                  id={`field-${field.name}`}
                  onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                  required={field.required !== false}
                  type={field.type || 'text'}
                  value={form[field.name] || ''}
                />
              </label>
            ))}
          </div>
          <div className="form-actions">
            <button className="button button-primary" disabled={saving} type="submit">
              {saving ? 'Saving...' : 'Save record'}
            </button>
          </div>
        </form>
      )}

      <div className="panel table-panel">
        <div className="table-toolbar">
          <span className="table-title">Records</span>
          <span className="table-count">{loading ? 'Loading...' : `${items.length} records`}</span>
        </div>
        <div className="table-scroll">
          <table aria-label={`${title} records`} className="data-table">
            <thead>
              <tr>
                {columns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
                {rowAction && <th scope="col">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="table-empty" colSpan={columns.length + (rowAction ? 1 : 0)}>Loading records...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="table-empty" colSpan={columns.length + (rowAction ? 1 : 0)}>No records to show yet.</td></tr>
              ) : items.map((item) => (
                <tr key={item.id}>
                  {columns.map(([key]) => (
                    <td key={key}>
                      {key === 'status' && canUpdateStatus ? (
                        <select
                          aria-label={`Status for appointment ${item.id}`}
                          className="status-select"
                          disabled={statusUpdatingId === item.id}
                          onChange={(event) => updateStatus(item, event.target.value)}
                          value={item.status}
                        >
                          {appointmentStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      ) : displayValue(item[key])}
                    </td>
                  ))}
                  {rowAction && <td><Link className="table-action-link" to={rowAction.hrefFor(item)}>{rowAction.label}</Link></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
