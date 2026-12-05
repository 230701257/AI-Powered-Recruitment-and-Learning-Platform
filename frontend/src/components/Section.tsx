import type { ReactNode } from "react";
import { Card, CardContent, Stack, Typography } from "@mui/material";

interface Props {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}

const Section = ({ title, subtitle, action, children }: Props) => (
  <Card>
    <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={2} sx={{ mb: 2, justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <Typography variant="h6">{title}</Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </div>
        {action}
      </Stack>
      {children}
    </CardContent>
  </Card>
);

export default Section;
