import { createBrowserRouter } from 'react-router-dom'
import { MainLayout } from './layout'
import { RequireAdmin, RequireAuth, RoleHome } from './guards'
import { LoginPage } from '@/features/auth'
import { DashboardPage } from '@/features/dashboard'
import { TiendaPage } from '@/features/tienda'
import { PedidosPage } from '@/features/pedidos'
import { ClientesPage } from '@/features/clientes'
import { ProductosPage } from '@/features/productos'
import { StockPage } from '@/features/stock'
import { ProduccionPage } from '@/features/produccion'
import { ProveedoresPage } from '@/features/proveedores'
import { ComprasPage } from '@/features/compras'
import { CajaPage } from '@/features/caja'
import { CuentasPage } from '@/features/cuentas'
import { PlanDeliveryPage, RepartoPage, TruckTrackingPage } from '@/features/reparto'
import { InformesPage } from '@/features/informes'
import { ConfiguracionPage } from '@/features/configuracion'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/tienda', element: <TiendaPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/',
        element: <MainLayout />,
        children: [
          { index: true, element: <RoleHome /> },
          { path: 'reparto', element: <RepartoPage /> },
          {
            element: <RequireAdmin />,
            children: [
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'pedidos', element: <PedidosPage /> },
              { path: 'clientes', element: <ClientesPage /> },
              { path: 'productos', element: <ProductosPage /> },
              { path: 'stock', element: <StockPage /> },
              { path: 'produccion', element: <ProduccionPage /> },
              { path: 'proveedores', element: <ProveedoresPage /> },
              { path: 'compras', element: <ComprasPage /> },
              { path: 'caja', element: <CajaPage /> },
              { path: 'cuentas', element: <CuentasPage /> },
              { path: 'reparto/planificar', element: <PlanDeliveryPage /> },
              { path: 'reparto/seguimiento', element: <TruckTrackingPage /> },
              { path: 'informes', element: <InformesPage /> },
              { path: 'configuracion', element: <ConfiguracionPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <RoleHome /> },
])
