import { Navigate, Outlet } from "react-router";
import { getUser, type User } from "../../shared/api/api";

type RouteByRoleProps = {
  roles: User["role"][];
};

function RouteByRole({ roles }: RouteByRoleProps) {
  const user = getUser();

  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export default RouteByRole;
