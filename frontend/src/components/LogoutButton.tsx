import {
  Button
} from "@mui/material";

const LogoutButton = () => {

  const logout = () => {

    localStorage.removeItem(
      "token"
    );

    window.location.href = "/";

  };

  return (

    <Button
      color="error"
      onClick={logout}
    >
      Logout
    </Button>

  );

};

export default LogoutButton;