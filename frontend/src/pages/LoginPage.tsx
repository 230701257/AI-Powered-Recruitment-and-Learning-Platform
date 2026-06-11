import {
  useState
} from "react";

import {
  TextField,
  Button,
  Container,
  Typography,
  Paper
} from "@mui/material";

import {
  useNavigate
} from "react-router-dom";

import {
  loginUser
} from "../services/authService";

const LoginPage = () => {

  const navigate =
    useNavigate();

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const handleLogin =
    async () => {

      try {

        const result =
          await loginUser(
            email,
            password
          );

        localStorage.setItem(
          "token",
          result.token
        );

        const payload =
          JSON.parse(
            atob(
              result.token
                .split(".")[1]
            )
          );

        if (
          payload.role ===
          "recruiter"
        ) {

          navigate(
            "/recruiter-dashboard"
          );

        } else {

          navigate(
            "/student-dashboard"
          );

        }

      } catch {

        alert(
          "Invalid credentials"
        );

      }

    };

  return (
    <Container
      maxWidth="sm"
      sx={{
        mt: 10
      }}
    >
      <Paper
        sx={{
          p: 4
        }}
      >
        <Typography
          variant="h4"
          gutterBottom
        >
          AI Interview Platform
        </Typography>

        <TextField
          fullWidth
          label="Email"
          margin="normal"
          value={email}
          onChange={(e) =>
            setEmail(
              e.target.value
            )
          }
        />

        <TextField
          fullWidth
          type="password"
          label="Password"
          margin="normal"
          value={password}
          onChange={(e) =>
            setPassword(
              e.target.value
            )
          }
        />

        <Button
          fullWidth
          variant="contained"
          sx={{ mt: 2 }}
          onClick={
            handleLogin
          }
        >
          Login
        </Button>

      </Paper>
    </Container>
  );
};

export default LoginPage;