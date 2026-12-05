import { useState } from "react";
import type { FormEvent } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Alert, Box, Button, Card, CardContent, CircularProgress, Link, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { loginUser, registerUser } from "../services/authService";
import { apiError } from "../api/api";
import { homePathFor, saveSession } from "../utils/auth";
import type { Role } from "../types";

const RegisterPage = () => {
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const validate = (): string => {
    if (name.trim().length < 2) return "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return "Enter a valid email address.";
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return "Password must be at least 8 characters and include a letter and a number.";
    }
    if (role === "recruiter" && !company.trim()) return "Enter your company name.";
    return "";
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setLoading(true);
    setError("");
    try {
      await registerUser({ name: name.trim(), email: email.trim(), password, role, companyName: role === "recruiter" ? company.trim() : undefined });
      const session = await loginUser(email.trim(), password);
      saveSession(session.token, session.user);
      navigate(homePathFor(session.user.role), { replace: true });
    } catch (err) {
      setError(apiError(err, "Registration failed").message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2 }}>
      <Card sx={{ width: "100%", maxWidth: 460 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography variant="h5" sx={{ mb: 0.5 }}>
            Create your account
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Candidates practise and take interviews. Recruiters create interviews and review reports.
          </Typography>
          <form onSubmit={handleSubmit} noValidate>
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}
              <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={role} onChange={(_, v: Role | null) => v && setRole(v)}>
                <ToggleButton value="student">I'm a candidate / student</ToggleButton>
                <ToggleButton value="recruiter">I'm a recruiter</ToggleButton>
              </ToggleButtonGroup>
              <TextField label="Full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <TextField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" helperText="At least 8 characters, with a letter and a number" />
              {role === "recruiter" && <TextField label="Company" value={company} onChange={(e) => setCompany(e.target.value)} />}
              <Button type="submit" variant="contained" size="large" disabled={loading}>
                {loading ? <CircularProgress size={22} color="inherit" /> : "Create account"}
              </Button>
              <Typography variant="body2" align="center" color="text.secondary">
                Already registered?{" "}
                <Link component={RouterLink} to="/">
                  Sign in
                </Link>
              </Typography>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
};

export default RegisterPage;
