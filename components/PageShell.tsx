import { Box, Stack, Typography } from '@mui/material';
import { ReactNode } from 'react';

interface PageShellProps {
  title: string;
  description?: ReactNode;
  /** Controls shown beside the title (buttons, sort menus, ...). */
  actions?: ReactNode;
  children?: ReactNode;
}

// Shared page frame. _app already provides the outer Container, so pages must
// not add their own.
export default function PageShell({
  title,
  description,
  actions,
  children,
}: PageShellProps) {
  return (
    <Box component="section" sx={{ pb: 6 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', sm: 'flex-start' }}
        spacing={2}
        sx={{ mb: 4 }}
      >
        <Box sx={{ maxWidth: 720 }}>
          <Typography variant="h4" component="h1">
            {title}
          </Typography>
          {description && (
            <Typography
              variant="body2"
              color="text.secondary"
              component="div"
              sx={{ mt: 1 }}
            >
              {description}
            </Typography>
          )}
        </Box>
        {actions}
      </Stack>
      {children}
    </Box>
  );
}
