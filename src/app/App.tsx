import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router";

import { getToken, getUser, isAdmin } from "../shared/api/api";
import Store from "../features/store/pages/StorePage";
import Login from "../features/auth/pages/LoginPage";
import CreateAccount from "../features/auth/pages/CreateAccountPage";
import Dashboard from "../features/dashboard/pages/DashboardPage";
import Sales from "../features/sales/pages/SalesPage";
import Inventory from "../features/inventory/pages/InventoryPage";
import Delivery from "../features/delivery/pages/DeliveryPage";
import Clients from "../features/clients/pages/ClientsPage";
import Tracking from "../features/delivery/pages/TrackingPage";
import DeliveryAccess from "../features/auth/pages/DeliveryAccessPage";
import Suppliers from "../features/suppliers/pages/SuppliersPage";
import Purchases from "../features/purchases/pages/PurchasesPage";
import Cash from "../features/cash/pages/CashPage";
import Expenses from "../features/expenses/pages/ExpensesPage";
import Transfers from "../features/transfers/pages/TransfersPage";
import Orders from "../features/orders/pages/OrdersPage";

import RegisterSale from "../features/sales/pages/RegisterSalePage";
import CollectDebt from "../features/sales/pages/CollectDebtPage";
import ContainersClient from "../features/sales/pages/ClientContainersPage";

import EnterMerchandise from "../features/inventory/pages/ReceiveMerchandisePage";

import MainLayout from "./layout/MainLayout";
import ProtectedRoute from "./guards/ProtectedRoute";
import ScreenModal from "../shared/components/ModalScreen";
import RouteByRole from "./guards/RoleRoute";

type StatusWithBackground = {
  fondo?: { pathname: string; search: string; hash: string };
};

const ACCION_CLIENT =
  /^\/sales\/[^/]+\/(register|debt|containers)$/;

// Sin sesión se ve la tienda pública. Con sesión, la app abre en el reparto;
// en administración, en el panel.
function Start() {
  if (!getToken()) return <Navigate to="/tienda" replace />;

  return (
    <Navigate to={isAdmin(getUser()) ? "/dashboard" : "/delivery"} replace />
  );
}

function AppRoutes() {
  const location = useLocation();
  const background = (location.state as StatusWithBackground | null)?.fondo;

  // Las acciones de un cliente se abren como ventana encima de la pantalla
  // desde la que se tocaron. Sin pantalla de fondo (por ejemplo, al entrar
  // por la dirección) se muestran como página completa.
  const isVentana = Boolean(background) && ACCION_CLIENT.test(location.pathname);
  const locationOfBackground =
    isVentana && background
      ? { ...background, state: null, key: "fondo" }
      : location;

  // Al cerrar la ventana la pantalla de fondo se vuelve a montar, así
  // recarga los datos (ventas, deudas, stock) como antes.
  const [open, setOpen] = useState(isVentana);
  const [version, setVersion] = useState(0);

  if (open !== isVentana) {
    setOpen(isVentana);
    if (open) setVersion((current) => current + 1);
  }

  return (
    <>
      <Routes location={locationOfBackground}>
        <Route path="/login" element={<Login />} />
        <Route path="/crear-cuenta" element={<CreateAccount />} />
        <Route path="/reparto" element={<DeliveryAccess />} />
        <Route path="/tienda" element={<Store />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />

            <Route path="/sales" element={<Sales key={version} />} />
            <Route
              path="/sales/:clientId/register"
              element={<RegisterSale />}
            />
            <Route
              path="/sales/:clientId/debt"
              element={<CollectDebt />}
            />
            <Route
              path="/sales/:clientId/containers"
              element={<ContainersClient />}
            />

            <Route element={<RouteByRole roles={["admin"]} />}>
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/tracking" element={<Tracking />} />
              <Route path="/suppliers" element={<Suppliers />} />
              <Route path="/purchases" element={<Purchases />} />
              <Route path="/cash" element={<Cash />} />
              <Route path="/expenses" element={<Expenses />} />
              <Route path="/transfers" element={<Transfers />} />
            </Route>
            <Route path="/orders" element={<Orders />} />
            <Route path="/delivery" element={<Delivery key={version} />} />
            <Route path="/inventory/receive" element={<EnterMerchandise />} />
            <Route path="/clients" element={<Clients />} />
          </Route>
        </Route>

        <Route path="/" element={<Start />} />

        {/* Cualquier dirección que no existe va al inicio (sin sesión,
            ProtectedRoute manda al login). */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>

      {isVentana && (
        <Routes>
          <Route
            path="/sales/:clientId/register"
            element={
              <ScreenModal>
                <RegisterSale />
              </ScreenModal>
            }
          />
          <Route
            path="/sales/:clientId/debt"
            element={
              <ScreenModal>
                <CollectDebt />
              </ScreenModal>
            }
          />
          <Route
            path="/sales/:clientId/containers"
            element={
              <ScreenModal>
                <ContainersClient />
              </ScreenModal>
            }
          />
        </Routes>
      )}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
