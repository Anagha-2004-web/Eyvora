import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, admin = false, dealer = false }) {
  const { isAuthenticated, isAdmin, isDealer, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="spinner" aria-label="Loading" />;
  if (!isAuthenticated) {
    const loginPath = admin ? '/admin/login' : dealer ? '/dealer/login' : '/login';
    return <Navigate to={loginPath} replace state={{ from: location }} />;
  }
  if (admin && !isAdmin) return <Navigate to="/admin/login" replace state={{ from: location }} />;
  if (dealer && !isDealer) return <Navigate to="/dealer/login" replace state={{ from: location }} />;
  return children;
}
