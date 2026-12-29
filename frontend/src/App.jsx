import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import AppLayout from './components/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import ResourcePage from './components/ResourcePage'
import { AuthProvider } from './context/AuthContext.jsx'
import DashboardPage from './pages/DashboardPage'
import DoctorAppointmentPage from './pages/DoctorAppointmentPage'
import DoctorPatientPage from './pages/DoctorPatientPage'
import DoctorSearchPage from './pages/DoctorSearchPage'
import LoginPage from './pages/LoginPage'
import useAuth from './hooks/useAuth'

const staffRoles = ['admin', 'doctor', 'receptionist', 'nurse', 'lab_technician', 'pharmacist']

const modules = {
  patients: {
    title: 'Patients', description: 'Search and register outpatient records.', endpoint: '/patients',
    columns: [['patient_code', 'Code'], ['full_name', 'Name'], ['gender', 'Gender'], ['phone', 'Phone'], ['blood_group', 'Blood group']],
    createRoles: ['admin', 'receptionist', 'nurse'],
    formFields: [
      { name: 'fullName', label: 'Full name' }, { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
      { name: 'gender', label: 'Gender (male, female, or other)' }, { name: 'phone', label: 'Phone', required: false },
      { name: 'email', label: 'Email', type: 'email', required: false }, { name: 'bloodGroup', label: 'Blood group', required: false },
    ],
  },
  doctors: {
    title: 'Doctors', description: 'View doctor profiles and specialties.', endpoint: '/doctors',
    columns: [['id', 'ID'], ['full_name', 'Name'], ['department', 'Department'], ['specialization', 'Specialization'], ['phone', 'Phone']],
    createRoles: ['admin'], formFields: [
      { name: 'fullName', label: 'Full name' }, { name: 'email', label: 'Email', type: 'email' },
      { name: 'password', label: 'Temporary password', type: 'password' }, { name: 'departmentId', label: 'Department ID', type: 'number', required: false },
      { name: 'specialization', label: 'Specialization', required: false }, { name: 'licenseNumber', label: 'Licence number', required: false },
      { name: 'phone', label: 'Phone', required: false }, { name: 'consultationFee', label: 'Consultation fee', type: 'number', required: false },
    ],
  },
  appointments: {
    title: 'Appointments', description: 'Schedule and review doctor appointments.', endpoint: '/appointments',
    statusEndpoint: '/appointments',
    columns: [['id', 'ID'], ['patient_name', 'Patient'], ['doctor_name', 'Doctor'], ['appointment_date', 'Date'], ['appointment_time', 'Time'], ['status', 'Status']],
    createRoles: ['admin', 'receptionist', 'doctor'], formFields: [
      { name: 'patientId', label: 'Patient ID', type: 'number' }, { name: 'doctorId', label: 'Doctor ID', type: 'number', roles: ['admin', 'receptionist'] },
      { name: 'appointmentDate', label: 'Date', type: 'date' }, { name: 'appointmentTime', label: 'Time (HH:MM)', type: 'time' },
      { name: 'reason', label: 'Reason', required: false }, { name: 'notes', label: 'Notes', required: false },
    ],
  },
  admissions: {
    title: 'Admissions / IPD', description: 'Track active and discharged in-patient admissions.', endpoint: '/admissions',
    columns: [['id', 'ID'], ['patient_name', 'Patient'], ['doctor_name', 'Doctor'], ['ward_name', 'Ward'], ['bed_number', 'Bed'], ['status', 'Status']],
    createRoles: ['admin', 'receptionist', 'nurse'], formFields: [
      { name: 'patientId', label: 'Patient ID', type: 'number' }, { name: 'doctorId', label: 'Doctor ID', type: 'number' },
      { name: 'bedId', label: 'Bed ID', type: 'number', required: false }, { name: 'diagnosis', label: 'Diagnosis', required: false },
    ],
  },
  laboratory: {
    title: 'Laboratory', description: 'View lab orders and their current status.', endpoint: '/laboratory/orders',
    columns: [['id', 'ID'], ['patient_name', 'Patient'], ['test_name', 'Test'], ['doctor_name', 'Doctor'], ['status', 'Status'], ['ordered_at', 'Ordered']],
    createRoles: ['admin', 'doctor', 'nurse'], formFields: [
      { name: 'patientId', label: 'Patient ID', type: 'number' }, { name: 'doctorId', label: 'Doctor ID', type: 'number', roles: ['admin', 'nurse'] },
      { name: 'labTestId', label: 'Lab test ID', type: 'number' }, { name: 'remarks', label: 'Remarks', required: false },
    ],
  },
  pharmacy: {
    title: 'Pharmacy', description: 'Manage medicine availability and stock levels.', endpoint: '/pharmacy/medicines',
    columns: [['id', 'ID'], ['name', 'Medicine'], ['generic_name', 'Generic name'], ['stock_quantity', 'In stock'], ['unit_price', 'Unit price'], ['expiry_date', 'Expiry']],
    createRoles: ['admin', 'pharmacist'], formFields: [
      { name: 'name', label: 'Medicine name' }, { name: 'genericName', label: 'Generic name', required: false },
      { name: 'category', label: 'Category', required: false }, { name: 'unitPrice', label: 'Unit price', type: 'number' },
      { name: 'stockQuantity', label: 'Stock quantity', type: 'number' }, { name: 'reorderLevel', label: 'Reorder level', type: 'number' },
      { name: 'expiryDate', label: 'Expiry date', type: 'date', required: false },
    ],
  },
  billing: {
    title: 'Billing', description: 'Review invoices and payment status.', endpoint: '/billing/invoices',
    columns: [['invoice_number', 'Invoice'], ['patient_name', 'Patient'], ['total_amount', 'Total'], ['discount', 'Discount'], ['paid_amount', 'Paid'], ['status', 'Status']],
  },
}

function ModulePage({ module }) {
  const { user } = useAuth()
  let rowAction = null
  if (module === 'patients' && user.role === 'doctor') {
    rowAction = { label: 'Open patient', hrefFor: (patient) => `/doctor/patients/${patient.id}` }
  } else if (module === 'appointments' && user.role === 'doctor') {
    rowAction = { label: 'Open appointment', hrefFor: (appointment) => `/doctor/appointments/${appointment.id}` }
  }
  return <ResourcePage {...modules[module]} rowAction={rowAction} />
}

function App() {
  return <AuthProvider><BrowserRouter><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route element={<ProtectedRoute roles={['patient']} />}>
        <Route path="/my-profile" element={<ResourcePage
          title="My profile"
          description="Your personal and contact details on file."
          endpoint="/patients"
          columns={[
            ['patient_code', 'Patient ID'], ['full_name', 'Name'], ['date_of_birth', 'Date of birth'],
            ['gender', 'Gender'], ['phone', 'Phone'], ['email', 'Email'], ['blood_group', 'Blood group'],
          ]}
        />} />
        <Route path="/my-appointments" element={<ResourcePage
          title="My appointments"
          description="Your scheduled and past hospital visits."
          endpoint="/appointments"
          columns={[
            ['appointment_date', 'Date'], ['appointment_time', 'Time'], ['doctor_name', 'Doctor'],
            ['reason', 'Reason'], ['status', 'Status'],
          ]}
        />} />
      </Route>
      <Route element={<ProtectedRoute roles={staffRoles} />}>
        <Route path="/patients" element={<ModulePage module="patients" />} />
        <Route path="/doctors" element={<ModulePage module="doctors" />} />
      <Route path="/doctor-search" element={<ProtectedRoute roles={['patient']}><DoctorSearchPage /></ProtectedRoute>} />
        <Route path="/appointments" element={<ModulePage module="appointments" />} />
        <Route path="/admissions" element={<ModulePage module="admissions" />} />
        <Route path="/laboratory" element={<ModulePage module="laboratory" />} />
        <Route path="/pharmacy" element={<ModulePage module="pharmacy" />} />
        <Route path="/billing" element={<ModulePage module="billing" />} />
        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><DashboardPage /></ProtectedRoute>} />
      </Route>
      <Route element={<ProtectedRoute roles={['doctor']} />}>
        <Route path="/doctor/appointments/:appointmentId" element={<DoctorAppointmentPage />} />
        <Route path="/doctor/patients/:patientId" element={<DoctorPatientPage />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes></BrowserRouter></AuthProvider>
}

export default App
