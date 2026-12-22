import { useQuery } from '@apollo/client';
import { useRouter } from 'next/router';
import {
  Box,
  Button,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { GetBundlesByGameNameDocument } from '../../generated/graphql';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import GameCard from '../../components/GameCard';
import PageShell from '../../components/PageShell';

export default function BundleDetailPage() {
  const router = useRouter();
  const { name } = router.query;
  const gameName = typeof name === 'string' ? decodeURIComponent(name) : '';

  const { data, loading, error } = useQuery(GetBundlesByGameNameDocument, {
    variables: { name: gameName },
    skip: !gameName,
  });

  const bundles = data?.getBundlesByGameName ?? [];

  return (
    <PageShell
      title={`Bundles containing "${gameName}"`}
      actions={
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => router.back()}
          aria-label="Go back to previous page"
          sx={{ alignSelf: 'flex-start' }}
        >
          Back
        </Button>
      }
    >
      {loading && (
        <Stack spacing={2}>
          {[1, 2, 3].map(i => (
            <Skeleton key={i} variant="rectangular" height={100} />
          ))}
        </Stack>
      )}

      {error && (
        <Typography color="error">
          Failed to load bundles. Please try again.
        </Typography>
      )}

      {!loading && !error && bundles.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography variant="h6" color="text.secondary">
            No bundles found for &quot;{gameName}&quot;
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            This game may not be available in any bundles on Steam.
          </Typography>
        </Box>
      )}

      <Stack spacing={2}>
        {bundles.map(bundle => (
          <GameCard
            key={bundle.id}
            variant="row"
            href={bundle.url}
            image={bundle.image}
            title={bundle.name}
            subtitle={bundle.price}
            highlight={bundle.discount}
          />
        ))}
      </Stack>
    </PageShell>
  );
}
