import { Navigate } from "react-router-dom";
import Loader from "../common/Loader";
import { useAuth } from "../../context/AuthContext";
import { getDashboardPath } from "../../utils/roleUtils";

// /dashboard sends each person to the dashboard of their own role.
function DashboardRedirect() {
  const { user, loading } = useAuth();

  if (loading) return <Loader fullPage label="Loading..." />;
  if (!user) return <Navigate to="/login" replace />;

  return <Navigate to={getDashboardPath(user.role)} replace />;
}

export default DashboardRedirect;