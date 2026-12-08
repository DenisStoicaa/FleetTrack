// FleetTrack · harta rutelor. Layout (bara laterală, subsol) înconjoară fiecare pagină,
// iar pagina potrivită adresei se desenează în locul lui <Outlet /> din Layout.
// Flota și fișa unui tir sunt private: ProtectedRoute trimite vizitatorii la /login.
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./auth/ProtectedRoute.jsx";
import TiruriPage from "./pages/TiruriPage.jsx";
import TirDetaliuPage from "./pages/TirDetaliuPage.jsx";
import DesprePage from "./pages/DesprePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import SoferiPage from "./pages/SoferiPage.jsx";
import ContPage from "./pages/ContPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Publice */}
        <Route path="/despre" element={<DesprePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Private: doar pentru dispecerii autentificați */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<TiruriPage />} />
          {/* ruta de detaliu: /<resource>/:id, cu resource din tw.json ("tiruri") */}
          <Route path="/tiruri/:id" element={<TirDetaliuPage />} />
          <Route path="/soferi" element={<SoferiPage />} />
          {/* datele contului și autentificarea în doi pași (Google Authenticator) */}
          <Route path="/cont" element={<ContPage />} />
        </Route>

        {/* orice altă adresă */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
