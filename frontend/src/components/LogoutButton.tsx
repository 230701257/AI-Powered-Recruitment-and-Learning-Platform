import { Button } from "@mui/material";
import { clearSession } from "../utils/auth";

const LogoutButton = () => {
  const logout = () => {
    clearSession();
    window.location.href = "/";
  };
  return (
    <Button color="inherit" size="small" onClick={logout}>
      Logout
    </Button>
  );
};

export default LogoutButton;
