import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, admin = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="spinner" aria-label="Loading" />;
  if (!isAuthenticated) return <Navigate to={admin ? '/admin/login' : '/login'} replace state={{ from: location }} />;
  if (admin && !isAdmin) return <Navigate to="/admin/login" replace state={{ from: location }} />;
  return children;
}
