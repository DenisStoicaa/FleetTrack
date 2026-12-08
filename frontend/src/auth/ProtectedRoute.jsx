// Înconjoară rutele private: vizitatorii fără cont ajung la /login, iar pagina
// cerută se reține în state.from, ca după autentificare să se revină exact acolo.
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";

export default function ProtectedRoute() {
  const { user, verificare } = useAuth();
  const location = useLocation();

  if (verificare) {
    return (
      <p className="info" data-testid="loading" role="status">
        Se verifică sesiunea…
      </p>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}
