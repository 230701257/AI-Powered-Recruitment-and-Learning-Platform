import { useState } from "react";
import type { FormEvent } from "react";
import { Link as RouterLink, Navigate, useNavigate } from "react-router-dom";
import { Alert, Box, Button, Card, CardContent, CircularProgress, Link, Stack, TextField, Typography } from "@mui/material";
import { loginUser } from "../services/authService";
import { apiError } from "../api/api";
import { getAuthUser, homePathFor, saveSession } from "../utils/auth";

const LoginPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const existing = getAuthUser();
  if (existing) return <Navigate to={homePathFor(existing.role)} replace />;

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await loginUser(email.trim(), password);
      saveSession(result.token, result.user);
      navigate(homePathFor(result.user.role), { replace: true });
    } catch (err) {
      setError(apiError(err, "Login failed").message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2 }}>
      <Card sx={{ width: "100%", maxWidth: 420 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography
            variant="h4"
            sx={{ background: "linear-gradient(90deg,#4f46e5,#9333ea)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontWeight: 800 }}
          >
            InterviewAI
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            AI recruitment interviews and a learning assistant. Sign in to continue.
          </Typography>
          <form onSubmit={handleLogin} noValidate>
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
              <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button type="submit" variant="contained" size="large" disabled={loading}>
                {loading ? <CircularProgress size={22} color="inherit" /> : "Sign in"}
              </Button>
              <Typography variant="body2" align="center" color="text.secondary">
                New here?{" "}
                <Link component={RouterLink} to="/register">
                  Create an account
                </Link>
              </Typography>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
};

export default LoginPage;
