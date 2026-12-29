import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api/client'

export default function DoctorPatientPage() {
  const { patientId } = useParams()
  const [patient, setPatient] = useState(null)
  const [labTests, setLabTests] = useState([])
  const [labTestId, setLabTestId] = useState('')
  const [labRemarks, setLabRemarks] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [bedId, setBedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get(`/patients/${patientId}`),
      api.get('/laboratory/tests'),
    ])
      .then(([patientResponse, testsResponse]) => {
        if (!active) return
        setPatient(patientResponse.data.patient)
        setLabTests(testsResponse.data.items || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Could not load patient details.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [patientId])

  async function createLabOrder(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving('lab')
    try {
      const response = await api.post('/laboratory/orders', {
        patientId: Number(patientId),
        labTestId: Number(labTestId),
        remarks: labRemarks,
      })
      setNotice(response.message || 'Laboratory order created.')
      setLabRemarks('')
    } catch (requestError) {
      setError(requestError.message || 'Could not create laboratory order.')
    } finally {
      setSaving('')
    }
  }

  async function createAdmission(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving('admission')
    try {
      const response = await api.post('/admissions', {
        patientId: Number(patientId),
        bedId: bedId ? Number(bedId) : undefined,
        diagnosis,
      })
      setNotice(response.message || 'Inpatient admission created.')
      setDiagnosis('')
      setBedId('')
    } catch (requestError) {
      setError(requestError.message || 'Could not create inpatient admission.')
    } finally {
      setSaving('')
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="welcome-eyebrow">Patient record</p>
          <h1 className="page-heading">Patient details</h1>
          <p className="page-description">Review the patient record and start a care workflow.</p>
        </div>
        <Link className="button" to="/patients">Back to patients</Link>
      </div>

      {error && <p aria-live="polite" className="notice notice-error" role="alert">{error}</p>}
      {notice && <p aria-live="polite" className="notice" role="status">{notice}</p>}

      {loading ? <div className="panel doctor-detail-panel">Loading patient details...</div> : patient && (
        <>
          <section className="panel doctor-detail-panel">
            <div className="doctor-detail-heading">
              <div>
                <h2 className="panel-heading">{patient.full_name}</h2>
                <p className="doctor-appointments-subtitle">{patient.patient_code}</p>
              </div>
              <Link className="table-action-link" to="/appointments">View appointments</Link>
            </div>
            <dl className="appointment-details-grid">
              <div><dt>Date of birth</dt><dd>{patient.date_of_birth || 'Not provided'}</dd></div>
              <div><dt>Gender</dt><dd>{patient.gender || 'Not provided'}</dd></div>
              <div><dt>Phone</dt><dd>{patient.phone || 'Not provided'}</dd></div>
              <div><dt>Email</dt><dd>{patient.email || 'Not provided'}</dd></div>
              <div><dt>Blood group</dt><dd>{patient.blood_group || 'Not provided'}</dd></div>
            </dl>
          </section>

          <div className="doctor-action-grid">
            <form className="panel doctor-action-panel" onSubmit={createLabOrder}>
              <h2 className="panel-heading">Create laboratory order</h2>
              <p className="doctor-appointments-subtitle">Order a test for this patient.</p>
              <div className="doctor-action-fields">
                <label className="field-label" htmlFor="lab-test">Laboratory test
                  <select className="field-input" id="lab-test" onChange={(event) => setLabTestId(event.target.value)} required value={labTestId}>
                    <option disabled value="">Choose a test</option>
                    {labTests.map((test) => <option key={test.id} value={test.id}>{test.name}</option>)}
                  </select>
                </label>
                <label className="field-label" htmlFor="lab-remarks">Remarks (optional)
                  <textarea className="field-input doctor-textarea" id="lab-remarks" onChange={(event) => setLabRemarks(event.target.value)} value={labRemarks} />
                </label>
              </div>
              {labTests.length === 0 && <p className="doctor-form-hint">No laboratory tests are configured.</p>}
              <button className="button button-primary" disabled={!labTests.length || saving !== ''} type="submit">
                {saving === 'lab' ? 'Creating order...' : 'Create order'}
              </button>
            </form>

            <form className="panel doctor-action-panel" onSubmit={createAdmission}>
              <h2 className="panel-heading">Create inpatient admission</h2>
              <p className="doctor-appointments-subtitle">Admit this patient under your care.</p>
              <div className="doctor-action-fields">
                <label className="field-label" htmlFor="diagnosis">Diagnosis
                  <textarea className="field-input doctor-textarea" id="diagnosis" onChange={(event) => setDiagnosis(event.target.value)} value={diagnosis} />
                </label>
                <label className="field-label" htmlFor="bed-id">Bed ID (optional)
                  <input className="field-input" id="bed-id" min="1" onChange={(event) => setBedId(event.target.value)} type="number" value={bedId} />
                </label>
              </div>
              <button className="button button-primary" disabled={saving !== ''} type="submit">
                {saving === 'admission' ? 'Creating admission...' : 'Create admission'}
              </button>
            </form>
          </div>
        </>
      )}
    </section>
  )
}
