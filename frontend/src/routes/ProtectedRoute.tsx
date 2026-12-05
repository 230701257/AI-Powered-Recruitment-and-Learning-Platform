import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { getAuthUser, homePathFor } from "../utils/auth";
import type { Role } from "../types";

interface Props {
  children: ReactNode;
  role?: Role;
}

/** Requires a valid, unexpired session; optionally restricts to one role. */
const ProtectedRoute = ({ children, role }: Props) => {
  const user = getAuthUser();
  if (!user) return <Navigate to="/" replace />;
  if (role && user.role !== role) return <Navigate to={homePathFor(user.role)} replace />;
  return children;
};

export default ProtectedRoute;
