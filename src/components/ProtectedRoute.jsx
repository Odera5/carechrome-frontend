// src/components/ProtectedRoute.jsx
import { Navigate, useLocation } from "react-router-dom";
import React, { useEffect } from "react";
import { readLastVisitedRoute } from "../utils/persistence";
import { clearAuthState } from "../utils/authStorage";
import { shouldRestrictAppToBilling, isSubscriptionExpired } from "../utils/clinicAccess";
import useAuthUser from "../hooks/useAuthUser";

export default function ProtectedRoute({
  children,
  allowedRoles = [],
  requiredPermission,
}) {
  const location = useLocation();
  const user = useAuthUser();
  const expiredNonAdmin =
    isSubscriptionExpired(user?.clinic) && user?.role !== "admin";

  useEffect(() => {
    if (!user || expiredNonAdmin) {
      clearAuthState();
    }
  }, [user, expiredNonAdmin]);

  if (!user) {
    return <Navigate to="/login" state={{ from: readLastVisitedRoute() }} replace />;
  }

  if (user.role === "billing_staff" && !location.pathname.startsWith("/billing")) {
    return <Navigate to="/billing" replace />;
  }

  const expiredAdminRestricted =
    shouldRestrictAppToBilling(user) &&
    location.pathname !== "/upgrade";

  if (expiredAdminRestricted) {
    return <Navigate to="/upgrade" replace />;
  }

  if (expiredNonAdmin) {
    return <Navigate to="/login" replace />;
  }

  const hasRoleAccess = allowedRoles.includes(user.role);
  const hasPermission =
    requiredPermission &&
    (Boolean(user[requiredPermission]) ||
      (requiredPermission === "canAccessBilling" &&
        user.role === "billing_staff"));
  if (
    (allowedRoles.length > 0 || requiredPermission) &&
    !hasRoleAccess &&
    !hasPermission
  ) {
    return <Navigate to={user.role === "billing_staff" ? "/billing" : "/dashboard"} replace />;
  }

  return children;
}
