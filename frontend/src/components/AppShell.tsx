import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { AppBar, Box, Button, Chip, Container, Stack, Toolbar, Typography } from "@mui/material";
import LogoutButton from "./LogoutButton";
import { getAuthUser, homePathFor } from "../utils/auth";

interface Props {
  children: ReactNode;
  maxWidth?: "md" | "lg" | "xl";
}

const AppShell = ({ children, maxWidth = "lg" }: Props) => {
  const user = getAuthUser();
  const links = user
    ? [
        { to: homePathFor(user.role), label: user.role === "recruiter" ? "Recruitment" : "Interviews" },
        { to: "/learning", label: "Learning" },
      ]
    : [];

  return (
    <Box sx={{ minHeight: "100vh" }}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: "1px solid #e5e7ef", bgcolor: "rgba(255,255,255,0.85)", backdropFilter: "blur(8px)" }}>
        <Toolbar sx={{ gap: 2, flexWrap: "wrap", py: { xs: 1, sm: 0 } }}>
          <Typography
            variant="h6"
            sx={{ background: "linear-gradient(90deg,#4f46e5,#9333ea)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontWeight: 800, mr: 1 }}
          >
            InterviewAI
          </Typography>
          <Stack direction="row" spacing={0.5} sx={{ flexGrow: 1 }}>
            {links.map((l) => (
              <Button
                key={l.to}
                component={NavLink}
                to={l.to}
                size="small"
                color="inherit"
                sx={{ color: "text.secondary", "&.active": { color: "primary.main", bgcolor: "rgba(79,70,229,0.08)" } }}
              >
                {l.label}
              </Button>
            ))}
          </Stack>
          {user && (
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Chip size="small" label={user.name ?? user.email} variant="outlined" sx={{ maxWidth: 180 }} />
              <Chip size="small" label={user.role} color="primary" variant="outlined" sx={{ textTransform: "capitalize" }} />
              <LogoutButton />
            </Stack>
          )}
        </Toolbar>
      </AppBar>
      <Container maxWidth={maxWidth} sx={{ py: { xs: 2.5, sm: 4 } }}>
        {children}
      </Container>
    </Box>
  );
};

export default AppShell;
