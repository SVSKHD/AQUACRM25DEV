import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ReloginProvider, useRelogin } from "./contexts/reloginContext";
import { ToastProvider } from "./components/Toast";
import ProtectedRoute from "./components/ProtectedRoute";
import LockScreen from "./components/LockScreen";
import ReLoginScreen from "./components/reLoginScreen";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import InvoicePage from "./pages/InvoicePage";
import InvoiceRedirect from "./pages/invoiceRedirect";
import EasyInvoicePage from "./pages/EasyInvoicePage";
import QuickNav from "./components/QuickNav";
import ComponentGallery from "./pages/ComponentGallery";
import { ThemeProvider } from "./contexts/ThemeContext";
import InvoiceReportPage from "./pages/InvoiceReportPage";
import ServicePage from "./pages/ServicePage";
import NeedsSeoPage from "./pages/NeedsSeoPage";
import NewApp from "./newui/NewApp";
import { legacyToNewPath } from "./newui/legacyRoutes";
import { getUiPreference } from "./newui/uiPreference";

/**
 * /dashboard: the classic UI, unless the user moved to the new UI. Then
 * classic links (?tab=…) open the same screen in the new UI.
 */
function ClassicOrNewDashboard() {
  const location = useLocation();
  if (getUiPreference() === "new") {
    return <Navigate to={legacyToNewPath(location.search)} replace />;
  }
  return <Dashboard />;
}

function AppContent() {
  const { user, isLocked, unlock, loading } = useAuth();
  const { pathname } = useLocation();
  const inNewUi = pathname === "/app" || pathname.startsWith("/app/");
  const { isReloginOpen } = useRelogin();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-blue-900 to-slate-800">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-white text-lg">Loading...</p>
        </div>
      </div>
    );
  }

  if (user && isLocked) {
    return <LockScreen userEmail={user.email || ""} onUnlock={unlock} />;
  }

  return (
    <>
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <Login />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/dashboard" replace /> : <Register />}
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <ClassicOrNewDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/app/:workspace?/:subtab?"
          element={
            <ProtectedRoute>
              <NewApp />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/invoice/:id"
          element={
            <ProtectedRoute>
              <InvoicePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/invoice/easy"
          element={
            <ProtectedRoute>
              <EasyInvoicePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/invoice/:id"
          element={
            <ProtectedRoute>
              <InvoicePage />
            </ProtectedRoute>
          }
        />
        <Route path="/invoice" element={<InvoiceRedirect />} />
        <Route path="/ui" element={<ComponentGallery />} />
        <Route
          path="/needs-seo"
          element={
            <ProtectedRoute>
              <NeedsSeoPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/needs-seo/:pageKey"
          element={
            <ProtectedRoute>
              <NeedsSeoPage />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      {/* Quick navigation on every signed-in screen. */}
      {/* The new UI has its own dock with Easy invoice and the same Alt keys. */}
      {user && !inNewUi && <QuickNav />}
      {user && isReloginOpen && <ReLoginScreen userEmail={user.email || ""} />}
    </>
  );
}

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/invoices/report/:month/:year?"
            element={<InvoiceReportPage />}
          />
          <Route path="/service" element={<ServicePage />} />
          <Route path="/service/invoice/:id" element={<InvoicePage />} />
          <Route path="*" element={<AuthenticatedApp />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

function AuthenticatedApp() {
  return (
    <AuthProvider>
      <ReloginProvider>
        <ToastProvider>
          <AppContent />
        </ToastProvider>
      </ReloginProvider>
    </AuthProvider>
  );
}

export default App;
