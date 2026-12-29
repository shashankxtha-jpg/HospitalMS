import { Link, NavLink, Outlet } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

const links = [
  ['Dashboard', '/dashboard'],
  ['Patients', '/patients'],
  ['Doctors', '/doctors'],
  ['Appointments', '/appointments'],
  ['Admissions', '/admissions'],
  ['Laboratory', '/laboratory'],
  ['Pharmacy', '/pharmacy'],
  ['Billing', '/billing'],
]

const patientLinks = [
  ['Dashboard', '/dashboard'],
  ['My profile', '/my-profile'],
  ['My appointments', '/my-appointments'],
]

function roleLabel(role) {
  return role.replaceAll('_', ' ')
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigation = user.role === 'patient' ? patientLinks : links

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Link aria-label="Nirog home" className="brand" to="/dashboard">
          <span aria-hidden="true" className="brand-mark">N</span>
          <span>
            <span className="brand-name">NIROG</span>
            <span className="brand-caption">Hospital workspace</span>
          </span>
        </Link>

        <p className="nav-heading">Workspace</p>
        <nav aria-label="Main navigation" className="app-nav">
          {navigation.map(([label, to]) => (
            <NavLink
              className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
              key={to}
              to={to}
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="account-card">
          <span aria-hidden="true" className="account-avatar">{initials(user.fullName)}</span>
          <div className="account-details">
            <div className="account-name" title={user.fullName}>{user.fullName}</div>
            <div className="account-role">{roleLabel(user.role)}</div>
          </div>
          <button className="signout-button" onClick={logout} type="button">Sign out</button>
        </div>
      </aside>

      <div className="app-content">
        <header className="topbar">
          <span className="topbar-label">Hospital management</span>
          <span className="topbar-role">{roleLabel(user.role)}</span>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
