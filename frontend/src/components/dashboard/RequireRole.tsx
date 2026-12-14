import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

type Role = "Admin" | "Customer";

// Home page of the dashboard for each role.
const dashboardHome = (role?: string) =>
  role === "Admin" ? "/dashboard/services" : "/dashboard/reservations";

// Renders the nested routes only for the given role; anyone else is sent to
// their own dashboard home. (DashboardLayout already handles logged-out users.)
const RequireRole: React.FC<{ role: Role }> = ({ role }) => {
  const { user } = useAuth();
  if (user?.role !== role) {
    return <Navigate to={dashboardHome(user?.role)} replace />;
  }
  return <Outlet />;
};

// /dashboard itself: go to the home page of the logged-in user's role.
export const DashboardIndex: React.FC = () => {
  const { user } = useAuth();
  return <Navigate to={dashboardHome(user?.role)} replace />;
};

export default RequireRole;
