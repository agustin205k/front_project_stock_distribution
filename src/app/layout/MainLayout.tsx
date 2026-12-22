import { useState, type MouseEvent } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth'
import { NavDropdown, type NavItem } from './NavDropdown'

type NavEntry = NavItem | { label: string; items: NavItem[] }

const adminNav: NavEntry[] = [
  { to: '/dashboard', label: 'Dashboard' },
  {
    label: 'Comercial',
    items: [
      { to: '/pedidos', label: 'Pedidos' },
      { to: '/clientes', label: 'Clientes' },
    ],
  },
  {
    label: 'Inventario',
    items: [
      { to: '/productos', label: 'Productos' },
      { to: '/stock', label: 'Stock' },
      { to: '/produccion', label: 'Producción' },
      { to: '/compras', label: 'Compras' },
      { to: '/proveedores', label: 'Proveedores' },
    ],
  },
  {
    label: 'Reparto',
    items: [
      { to: '/reparto', label: 'Repartos' },
      { to: '/reparto/planificar', label: 'Planificar' },
      { to: '/reparto/seguimiento', label: 'Seguimiento' },
    ],
  },
  {
    label: 'Finanzas',
    items: [
      { to: '/caja', label: 'Caja' },
      { to: '/caja/gastos', label: 'Gastos y resultado' },
      { to: '/cuentas', label: 'Cuentas' },
      { to: '/informes', label: 'Informes' },
    ],
  },
  { to: '/configuracion', label: 'Configuración' },
]

const driverNav: NavItem[] = [
  { to: '/reparto', label: 'Reparto' },
  { to: '/administracion', label: 'Administración' },
]

function MainLayout() {
  const { user, lockAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const navItems: NavEntry[] = user?.role === 'admin' ? adminNav : driverNav

  const [menuOpen, setMenuOpen] = useState(false)

  function handleLogout() {
    setMenuOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  // Primero se va a reparto: si no, al perder el rol la pantalla actual pediría el código.
  async function handleLockAdmin() {
    setMenuOpen(false)
    await navigate('/reparto', { flushSync: true })
    lockAdmin()
  }

  // En celular, al elegir una sección se cierra el menú desplegable.
  function handleNavClick(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('a')) {
      setMenuOpen(false)
    }
  }

  return (
    <div className="app-shell">
      <header className={menuOpen ? 'app-header menu-open' : 'app-header'}>
        <div className="app-brand">
          <strong>Azahares</strong>
          <span>{user?.role === 'admin' ? 'Administración' : 'Reparto'}</span>
        </div>

        <button
          type="button"
          className="menu-toggle"
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="app-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
        </button>

        <div className="app-menu" id="app-menu">
          <nav className="app-nav" onClick={handleNavClick}>
            {navItems.map((item) =>
              'to' in item ? (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => (isActive ? 'active' : undefined)}
                >
                  {item.label}
                </NavLink>
              ) : (
                <NavDropdown key={item.label} label={item.label} items={item.items} />
              ),
            )}
          </nav>

          <div className="app-user">
            <span>{user?.name}</span>
            {user?.role === 'admin' && (
              <button type="button" onClick={handleLockAdmin}>
                Salir de administración
              </button>
            )}
            <button type="button" onClick={handleLogout}>
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}

export default MainLayout
