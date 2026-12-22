import { Button, Typography } from '@mui/material';
import { signIn } from 'next-auth/react';
import PageShell from './PageShell';

interface SignInPromptProps {
  title: string;
  message: string;
}

export default function SignInPrompt({ title, message }: SignInPromptProps) {
  return (
    <PageShell title={title}>
      <Typography sx={{ mb: 3 }}>{message}</Typography>
      <Button variant="contained" onClick={() => signIn('steam')}>
        Sign in with Steam
      </Button>
    </PageShell>
  );
}
