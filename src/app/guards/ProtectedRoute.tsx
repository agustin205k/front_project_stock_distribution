import { Navigate, Outlet } from "react-router";
import { getToken } from "../../shared/api/api";

function ProtectedRoute() {
  const token = getToken();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
