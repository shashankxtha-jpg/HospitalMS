import { Link } from 'react-router-dom'
import DoctorDashboard from './DoctorDashboard'
import useAuth from '../hooks/useAuth'

const sections = [
  { title: 'Patients', to: '/patients', description: 'Patient profiles and contact details.' },
  { title: 'Doctors', to: '/doctors', description: 'Care teams, departments, and specialties.' },
  { title: 'Appointments', to: '/appointments', description: 'Scheduled visits and appointment status.' },
  { title: 'Admissions', to: '/admissions', description: 'Inpatient stays, wards, and bed assignments.' },
  { title: 'Laboratory', to: '/laboratory', description: 'Lab orders and recorded results.' },
  { title: 'Pharmacy', to: '/pharmacy', description: 'Medicines and available stock.' },
  { title: 'Billing', to: '/billing', description: 'Invoices and payment status.' },
]

const patientSections = [
  { title: 'My profile', to: '/my-profile', description: 'Review your personal and contact details.' },
  { title: 'My appointments', to: '/my-appointments', description: 'Check your scheduled and past visits.' },
]

export default function DashboardPage() {
  const { user } = useAuth()
  if (user.role === 'doctor') return <DoctorDashboard user={user} />

  const firstName = user.fullName.trim().split(/\s+/)[0]
  const isPatient = user.role === 'patient'
  const availableSections = isPatient ? patientSections : sections

  return (
    <section>
      <div className="welcome-block">
        <p className="welcome-eyebrow">{isPatient ? 'Patient portal' : 'Overview'}</p>
        <h1 className="page-heading">Welcome, {firstName}</h1>
        <p className="welcome-copy">
          {isPatient
            ? 'View your profile and keep track of your appointments.'
            : 'Choose a workspace to continue managing hospital records.'}
        </p>
      </div>

      <h2 className="section-label">{isPatient ? 'Your care' : 'Your workspace'}</h2>
      <div className="quick-links">
        {availableSections.map((section) => (
          <Link className="quick-link" key={section.to} to={section.to}>
            <div className="quick-link-title">{section.title}</div>
            <p className="quick-link-copy">{section.description}</p>
          </Link>
        ))}
        <Link className="quick-link" to="/doctor-search">
          <div className="quick-link-title">Book Appointment</div>
          <p className="quick-link-copy">Find doctors and available slots</p>
        </Link>
      </div>
    </section>
  )
}
