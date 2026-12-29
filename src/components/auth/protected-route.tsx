import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import AppLoadingSkeleton from "@/components/layout/app-loading-skeleton";

export default function ProtectedRoute() {
  const { user, loading, authError } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AppLoadingSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location, authError }} />;
  }

  return <Outlet />;
}
