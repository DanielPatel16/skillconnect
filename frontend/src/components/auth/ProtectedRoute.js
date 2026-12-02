import { Navigate, Outlet, useLocation } from "react-router-dom";
import Loader from "../common/Loader";
import { useAuth } from "../../context/AuthContext";
import { getDashboardPath } from "../../utils/roleUtils";

// Guards a group of pages.
// - allowedRoles: optional list, for example ["provider"].
function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // On refresh, wait for the "who am I?" check before deciding.
  if (loading) return <Loader fullPage label="Loading..." />;

  // Not logged in: go to login and remember the wanted page.
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Logged in but wrong role: send them to their own dashboard.
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;