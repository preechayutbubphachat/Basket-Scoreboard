import React, { useEffect } from "react";
import type { AuthenticatedUser } from "@basket-scoreboard/api-contracts";
import { useCurrentUser } from "../auth/AuthProvider";
import { canManageAssignments, getProtectedRouteDecision } from "../lib/adminAssignments";
import { canAccessOperatorMatches } from "../lib/operatorMatches";

function getOptionalAuth() {
  try {
    return useCurrentUser();
  } catch {
    return {
      currentUser: null as AuthenticatedUser | null,
      state: { loading: false }
    };
  }
}

export function isAdminRole(user: AuthenticatedUser | null): boolean {
  if (!user) return false;
  return (
    user.role === "ADMIN" ||
    user.role === "SUPER_ADMIN" ||
    canManageAssignments(user)
  );
}

export type ProtectedRouteProps = {
  children: React.ReactNode;
  requireAdmin?: boolean;
  requireOperator?: boolean;
  userOverride?: AuthenticatedUser | null;
  loadingOverride?: boolean;
  onRedirect?: (to: "/login" | "/unauthorized") => void;
};

export function ProtectedRoute({
  children,
  requireAdmin = false,
  requireOperator = false,
  userOverride,
  loadingOverride,
  onRedirect
}: ProtectedRouteProps) {
  const auth = getOptionalAuth();
  const currentUser = userOverride !== undefined ? userOverride : auth.currentUser;
  const loading = loadingOverride !== undefined ? loadingOverride : auth.state.loading;

  const decision = getProtectedRouteDecision(currentUser, requireAdmin ? { requireRole: "ADMIN" } : {});
  const adminAllowed = !requireAdmin || isAdminRole(currentUser);
  const operatorAllowed = !requireOperator || canAccessOperatorMatches(currentUser);

  useEffect(() => {
    if (loading || !onRedirect) return;
    if (!currentUser) {
      onRedirect("/login");
      return;
    }
    if (!adminAllowed || !operatorAllowed || decision.action === "REDIRECT") {
      onRedirect(decision.action === "REDIRECT" ? decision.to : "/unauthorized");
    }
  }, [adminAllowed, currentUser, decision, loading, onRedirect, operatorAllowed]);

  if (loading) {
    return (
      <section className="panel">
        <h1>Loading session</h1>
        <p className="muted">Checking current browser session.</p>
      </section>
    );
  }

  if (!currentUser) {
    return (
      <section className="panel">
        <h1>Redirecting</h1>
        <p className="muted">Sign in required for this page.</p>
      </section>
    );
  }

  if (!adminAllowed || !operatorAllowed || decision.action !== "ALLOW") {
    return (
      <section className="panel">
        <h1>Unauthorized</h1>
        <p className="muted">Your account does not have permission to view this page.</p>
      </section>
    );
  }

  return <>{children}</>;
}
