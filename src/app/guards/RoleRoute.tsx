import { Navigate, Outlet } from "react-router";
import { getUser, type User } from "../../shared/api/api";

type RouteByRoleProps = {
  roles: User["role"][];
};

// Deja pasar sólo a los roles indicados; el resto vuelve al inicio.
function RouteByRole({ roles }: RouteByRoleProps) {
  const user = getUser();

  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export default RouteByRole;
