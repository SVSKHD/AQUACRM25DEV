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
import InvoicePage from "./pages/InvoicePage";
import InvoiceRedirect from "./pages/invoiceRedirect";
import EasyInvoicePage from "./pages/EasyInvoicePage";
import ComponentGallery from "./pages/ComponentGallery";
import { ThemeProvider } from "./contexts/ThemeContext";
import InvoiceReportPage from "./pages/InvoiceReportPage";
import ServicePage from "./pages/ServicePage";
import NeedsSeoPage from "./pages/NeedsSeoPage";
import NewApp from "./newui/NewApp";
import { legacyToNewPath } from "./newui/legacyRoutes";

/**
 * /dashboard was the classic app (removed). Old links and bookmarks
 * (?tab=…) open the same screen in the app; without ?tab=, /app reopens the
 * screen the user was last on.
 */
function LegacyDashboardRedirect() {
  const location = useLocation();
  const hasTab = new URLSearchParams(location.search).has("tab");
  return (
    <Navigate to={hasTab ? legacyToNewPath(location.search) : "/app"} replace />
  );
}

function AppContent() {
  const { user, isLocked, unlock, loading } = useAuth();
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
          element={user ? <Navigate to="/app" replace /> : <Login />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/app" replace /> : <Register />}
        />
        <Route path="/dashboard" element={<LegacyDashboardRedirect />} />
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
        <Route path="/" element={<Navigate to="/app" replace />} />
      </Routes>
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
