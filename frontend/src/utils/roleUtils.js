// Where each role lands after login.
// These dashboard pages are built in Stages 14, 15 and 16.
export const DASHBOARD_PATHS = {
  customer: "/customer/dashboard",
  provider: "/provider/dashboard",
  admin: "/admin/dashboard",
};

export function getDashboardPath(role) {
  return DASHBOARD_PATHS[role] || "/";
}