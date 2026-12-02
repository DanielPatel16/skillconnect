import { Routes, Route, useParams } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import { FavoritesProvider } from "../context/FavoritesContext";
import Layout from "../components/layout/Layout";
import ProtectedRoute from "../components/auth/ProtectedRoute";
import DashboardRedirect from "../components/auth/DashboardRedirect";
import DashboardLayout from "../components/dashboard/DashboardLayout";
import { CUSTOMER_LINKS } from "../components/dashboard/customerNav";
import { PROVIDER_LINKS } from "../components/dashboard/providerNav";
import { ADMIN_LINKS } from "../components/dashboard/adminNav";
import Home from "../pages/public/Home";
import Services from "../pages/public/Services";
import ServiceDetail from "../pages/public/ServiceDetail";
import Categories from "../pages/public/Categories";
import About from "../pages/public/About";
import Contact from "../pages/public/Contact";
import BecomeProvider from "../pages/public/BecomeProvider";
import NotFound from "../pages/public/NotFound";
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import CustomerOverview from "../pages/customer/CustomerOverview";
import CustomerProfile from "../pages/customer/CustomerProfile";
import CustomerFavorites from "../pages/customer/CustomerFavorites";
import CustomerReviews from "../pages/customer/CustomerReviews";
import BookService from "../pages/customer/BookService";
import MyBookings from "../pages/customer/MyBookings";
import BookingDetails from "../pages/customer/BookingDetails";
import ProviderOverview from "../pages/provider/ProviderOverview";
import ProviderProfileEditor from "../pages/provider/ProviderProfileEditor";
import ProviderServices from "../pages/provider/ProviderServices";
import ProviderServiceForm from "../pages/provider/ProviderServiceForm";
import ProviderPortfolio from "../pages/provider/ProviderPortfolio";
import ProviderPortfolioForm from "../pages/provider/ProviderPortfolioForm";
import ProviderAvailability from "../pages/provider/ProviderAvailability";
import ProviderBookings from "../pages/provider/ProviderBookings";
import ProviderBookingDetails from "../pages/provider/ProviderBookingDetails";
import ProviderReviews from "../pages/provider/ProviderReviews";
import ProviderEarnings from "../pages/provider/ProviderEarnings";
import ProviderVerification from "../pages/provider/ProviderVerification";
import AdminOverview from "../pages/admin/AdminOverview";
import AdminUsers from "../pages/admin/AdminUsers";
import AdminUserDetails from "../pages/admin/AdminUserDetails";
import AdminVerifications from "../pages/admin/AdminVerifications";
import AdminVerificationDetails from "../pages/admin/AdminVerificationDetails";
import AdminCategories from "../pages/admin/AdminCategories";
import AdminCategoryForm from "../pages/admin/AdminCategoryForm";
import AdminServices from "../pages/admin/AdminServices";
import AdminReviews from "../pages/admin/AdminReviews";
import AdminReports from "../pages/admin/AdminReports";
import AdminReportDetails from "../pages/admin/AdminReportDetails";
import AdminBookings from "../pages/admin/AdminBookings";
import AdminBookingDetails from "../pages/admin/AdminBookingDetails";
import AdminContactMessages from "../pages/admin/AdminContactMessages";
import AdminContactMessageDetails from "../pages/admin/AdminContactMessageDetails";

// Gives the message page a new identity for each message id, so its saved
// state is thrown away when another message is opened.
function ContactMessageDetailsPage() {
  const { id } = useParams();
  return <AdminContactMessageDetails key={id} />;
}

function AppRoutes() {
  return (
    <AuthProvider>
      <FavoritesProvider>
        <Routes>
          <Route element={<Layout />}>
            {/* Public pages */}
            <Route path="/" element={<Home />} />
            <Route path="/services" element={<Services />} />
            <Route path="/services/:id" element={<ServiceDetail />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/become-a-provider" element={<BecomeProvider />} />

            {/* Authentication pages */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* /dashboard sends each person to their own dashboard */}
            <Route path="/dashboard" element={<DashboardRedirect />} />

            {/* Customer only */}
            <Route element={<ProtectedRoute allowedRoles={["customer"]} />}>
              {/* Booking form (full page, not inside the dashboard menu) */}
              <Route path="/services/:id/book" element={<BookService />} />

              <Route
                element={
                  <DashboardLayout label="Customer" links={CUSTOMER_LINKS} />
                }
              >
                <Route
                  path="/customer/dashboard"
                  element={<CustomerOverview />}
                />
                <Route path="/customer/bookings" element={<MyBookings />} />
                <Route
                  path="/customer/bookings/:id"
                  element={<BookingDetails />}
                />
                <Route path="/customer/reviews" element={<CustomerReviews />} />
                <Route
                  path="/customer/favorites"
                  element={<CustomerFavorites />}
                />
                <Route path="/customer/profile" element={<CustomerProfile />} />
              </Route>
            </Route>

            {/* Provider only */}
            <Route element={<ProtectedRoute allowedRoles={["provider"]} />}>
              <Route
                element={
                  <DashboardLayout label="Provider" links={PROVIDER_LINKS} />
                }
              >
                <Route
                  path="/provider/dashboard"
                  element={<ProviderOverview />}
                />
                <Route
                  path="/provider/bookings"
                  element={<ProviderBookings />}
                />
                <Route
                  path="/provider/bookings/:id"
                  element={<ProviderBookingDetails />}
                />
                <Route
                  path="/provider/profile"
                  element={<ProviderProfileEditor />}
                />
                <Route
                  path="/provider/services"
                  element={<ProviderServices />}
                />
                <Route
                  path="/provider/services/new"
                  element={<ProviderServiceForm />}
                />
                <Route
                  path="/provider/services/:id/edit"
                  element={<ProviderServiceForm />}
                />
                <Route
                  path="/provider/portfolio"
                  element={<ProviderPortfolio />}
                />
                <Route
                  path="/provider/portfolio/new"
                  element={<ProviderPortfolioForm />}
                />
                <Route
                  path="/provider/portfolio/:id/edit"
                  element={<ProviderPortfolioForm />}
                />
                <Route
                  path="/provider/availability"
                  element={<ProviderAvailability />}
                />
                <Route
                  path="/provider/reviews"
                  element={<ProviderReviews />}
                />
                <Route
                  path="/provider/earnings"
                  element={<ProviderEarnings />}
                />
              </Route>
            </Route>

            {/* Admin only */}
            <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
              <Route
                element={<DashboardLayout label="Admin" links={ADMIN_LINKS} />}
              >
                <Route path="/admin/dashboard" element={<AdminOverview />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                <Route path="/admin/users/:id" element={<AdminUserDetails />} />
                <Route
                  path="/admin/verifications"
                  element={<AdminVerifications />}
                />
                <Route
                  path="/admin/verifications/:id"
                  element={<AdminVerificationDetails />}
                />
                <Route
                  path="/admin/categories"
                  element={<AdminCategories />}
                />
                <Route
                  path="/admin/categories/new"
                  element={<AdminCategoryForm />}
                />
                <Route
                  path="/admin/categories/:id/edit"
                  element={<AdminCategoryForm />}
                />
                <Route path="/admin/services" element={<AdminServices />} />
                <Route path="/admin/bookings" element={<AdminBookings />} />
                <Route
                  path="/admin/bookings/:id"
                  element={<AdminBookingDetails />}
                />
                <Route path="/admin/reviews" element={<AdminReviews />} />
                <Route path="/admin/reports" element={<AdminReports />} />
                <Route
                  path="/admin/reports/:id"
                  element={<AdminReportDetails />}
                />
                <Route
                  path="/admin/messages"
                  element={<AdminContactMessages />}
                />
                <Route
                  path="/admin/messages/:id"
                  element={<ContactMessageDetailsPage />}
                />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </FavoritesProvider>
    </AuthProvider>
  );
}

export default AppRoutes;