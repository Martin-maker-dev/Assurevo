import { Navigate } from "react-router-dom";
import { useUserRole, UserRole } from "@/hooks/useUserRole";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: UserRole[];
}

export const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { role, loading, profileStatus } = useUserRole();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!role) {
    return <Navigate to="/auth" replace />;
  }

  // Block suspended or disabled users
  if (profileStatus === 'suspended' || profileStatus === 'disabled') {
    return <Navigate to="/auth?blocked=true" replace />;
  }

  if (!allowedRoles.includes(role)) {
    // Redirect to the appropriate dashboard based on role
    if (role === "mandataire") return <Navigate to="/dashboard" replace />;
    if (role === "manager") return <Navigate to="/manager" replace />;
    if (role === "cabinet") return <Navigate to="/cabinet" replace />;
    if (role === "prospecteur") return <Navigate to="/leads" replace />;
  }

  return <>{children}</>;
};
