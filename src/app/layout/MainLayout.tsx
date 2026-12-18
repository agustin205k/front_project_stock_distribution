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
      { to: '/reparto/seguimiento', label: 'Seguimiento' },
    ],
  },
  {
    label: 'Finanzas',
    items: [
      { to: '/caja', label: 'Caja' },
      { to: '/cuentas', label: 'Cuentas' },
      { to: '/informes', label: 'Informes' },
    ],
  },
  { to: '/configuracion', label: 'Configuración' },
]

const driverNav: NavItem[] = [{ to: '/reparto', label: 'Reparto' }]

function MainLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const navItems: NavEntry[] = user?.role === 'admin' ? adminNav : driverNav

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-brand">
          <strong>Azahares</strong>
          <span>{user?.role === 'admin' ? 'Administración' : 'Chofer'}</span>
        </div>

        <nav className="app-nav">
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
          <button type="button" onClick={handleLogout}>
            Salir
          </button>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}

export default MainLayout
