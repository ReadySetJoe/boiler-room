import { useMutation, useQuery } from '@apollo/client';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardMedia,
  CircularProgress,
  Container,
  Grid,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { signIn, useSession } from 'next-auth/react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GetRecommendationsDocument,
  GetRecommendationsQuery,
  GetSimilarStatusDocument,
  SyncSimilarGamesDocument,
} from '../generated/graphql';
import { MIN_PLAYTIME_HOURS } from '../lib/similar/constants';
import { hasProgressed, type Progress } from '../lib/similar/progress';

type Recommendation = GetRecommendationsQuery['getRecommendations'][number];

const WAIT_MS = 1500;
const MAX_STALLED = 3;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

interface SyncState {
  running: boolean;
  scanned: number;
  total: number;
  privateLibrary: boolean;
  error: string | null;
}

const useSimilarSync = (onBatch: () => unknown, onDone: () => unknown) => {
  const [syncMutation] = useMutation(SyncSimilarGamesDocument);
  const [state, setState] = useState<SyncState>({
    running: false,
    scanned: 0,
    total: 0,
    privateLibrary: false,
    error: null,
  });
  const runningRef = useRef(false);
  const cancelledRef = useRef(false);
  const onBatchRef = useRef(onBatch);
  onBatchRef.current = onBatch;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const start = useCallback(
    async (restart: boolean) => {
      if (runningRef.current) return;
      runningRef.current = true;
      setState(s => ({
        ...s,
        running: true,
        error: null,
        privateLibrary: false,
      }));
      let stalled = 0;
      let last: Progress | null = null;
      let first = true;
      try {
        while (!cancelledRef.current) {
          const { data } = await syncMutation({
            variables: { restart: restart && first },
          });
          first = false;
          if (cancelledRef.current) return;
          const p = data?.syncSimilarGames;
          if (!p) throw new Error('No response from server');
          setState(s => ({
            ...s,
            scanned: p.scanned,
            total: p.total,
            privateLibrary: p.privateLibrary,
          }));
          await onBatchRef.current();
          if (cancelledRef.current) return;
          if (p.done) await onDoneRef.current();
          if (cancelledRef.current) return;
          if (p.privateLibrary || p.done) {
            setState(s => ({ ...s, running: false }));
            return;
          }
          if (p.retryable) {
            setState(s => ({
              ...s,
              running: false,
              error: 'Steam is throttling requests. Please try again shortly.',
            }));
            return;
          }
          const next = { scanned: p.scanned, total: p.total };
          stalled = hasProgressed(last, next) ? 0 : stalled + 1;
          last = next;
          if (stalled >= MAX_STALLED) {
            setState(s => ({
              ...s,
              running: false,
              error: 'Sync appears to be stalled.',
            }));
            return;
          }
          await sleep(WAIT_MS);
        }
      } catch (e) {
        if (!cancelledRef.current) {
          setState(s => ({
            ...s,
            running: false,
            error: e instanceof Error ? e.message : 'Sync failed',
          }));
        }
      } finally {
        runningRef.current = false;
      }
    },
    [syncMutation]
  );

  return { ...state, start };
};

const Reasons = ({ because }: { because: Recommendation['because'] }) => {
  const names = because.map(b => b.name);
  return (
    <Tooltip
      title={
        <Box sx={{ p: 0.5 }}>
          <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5 }}>
            Because you own:
          </Typography>
          {names.map(name => (
            <Typography key={name} variant="body2">
              {name}
            </Typography>
          ))}
        </Box>
      }
      arrow
      placement="bottom"
    >
      <Typography
        variant="caption"
        color="text.secondary"
        tabIndex={0}
        sx={{ mt: 1, display: 'block', cursor: 'help' }}
      >
        Because you own {names.length} {names.length === 1 ? 'game' : 'games'}
      </Typography>
    </Tooltip>
  );
};

const RecommendationCard = ({ rec }: { rec: Recommendation }) => (
  <Card
    component="a"
    href={rec.url}
    target="_blank"
    rel="noreferrer"
    sx={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      textDecoration: 'none',
      transition: 'transform 0.2s, box-shadow 0.2s',
      '&:hover': { transform: 'translateY(-4px)', boxShadow: 4 },
    }}
  >
    <CardMedia
      component="img"
      sx={{
        height: 80,
        objectFit: 'contain',
        bgcolor: 'background.default',
        p: 1,
      }}
      image={rec.image ?? ''}
      alt={rec.name}
    />
    <CardContent
      sx={{
        flexGrow: 1,
        p: 1.5,
        display: 'flex',
        flexDirection: 'column',
        '&:last-child': { pb: 1.5 },
      }}
    >
      <Typography
        variant="body2"
        fontWeight={500}
        sx={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          lineHeight: 1.3,
          minHeight: '2.6em',
        }}
      >
        {rec.name}
      </Typography>
      <Reasons because={rec.because} />
    </CardContent>
  </Card>
);

const RecommendationsPage = () => {
  const session = useSession();
  const authenticated = session.status === 'authenticated';

  const {
    data: statusData,
    loading: statusLoading,
    refetch: refetchStatus,
  } = useQuery(GetSimilarStatusDocument, {
    skip: !authenticated,
    fetchPolicy: 'network-only',
  });
  const { data, refetch } = useQuery(GetRecommendationsDocument, {
    skip: !authenticated,
  });
  const sync = useSimilarSync(refetch, refetchStatus);
  const { start } = sync;
  const synced = statusData?.getSimilarStatus.synced;
  const autoStarted = useRef(false);

  useEffect(() => {
    if (authenticated && synced === false && !autoStarted.current) {
      autoStarted.current = true;
      start(false);
    }
  }, [authenticated, synced, start]);

  if (!authenticated) {
    return (
      <Container>
        <Typography variant="h4" sx={{ my: 3 }}>
          Recommendations
        </Typography>
        <Typography sx={{ my: 3 }}>
          You need to be logged in to see game recommendations.
        </Typography>
        <Button variant="contained" onClick={() => signIn('steam')}>
          Sign in
        </Button>
      </Container>
    );
  }

  const recs = data?.getRecommendations ?? [];
  const progress =
    sync.total > 0 ? Math.min(100, (sync.scanned / sync.total) * 100) : 0;

  return (
    <Container component="section">
      <Typography variant="h4" sx={{ mb: 3 }}>
        Recommendations
      </Typography>
      <Typography sx={{ mb: 1 }}>
        Games similar to the ones in your library.
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Every Steam store page has a &quot;More like this&quot; list. For each
        game you&apos;ve played for at least {MIN_PLAYTIME_HOURS} hours, we
        collect those suggestions and rank the ones you don&apos;t own. Games
        you play more count for more, so a favorite you&apos;ve sunk 100 hours
        into outweighs a few you barely touched. Hover &quot;Because you
        own&quot; on a card to see which of your games led to it.</Typography>
      {statusLoading && <CircularProgress aria-label="Loading status" />}
      <Stack spacing={2} sx={{ mb: 3 }}>
        {sync.running && (
          <Box>
            <Typography variant="body2" sx={{ mb: 1 }}>
              Scanned {sync.scanned} / {sync.total} games
            </Typography>
            <LinearProgress
              variant={sync.total > 0 ? 'determinate' : 'indeterminate'}
              value={progress}
            />
          </Box>
        )}
        {sync.privateLibrary && (
          <Alert severity="warning">
            We can&apos;t see your library. Please make your game details public
            in your Steam privacy settings, then re-sync.
          </Alert>
        )}
        {sync.error && (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => start(false)}
                disabled={sync.running}
              >
                Retry
              </Button>
            }
          >
            {sync.error}
          </Alert>
        )}
        <Box>
          <Button
            variant="outlined"
            disabled={sync.running}
            onClick={() => start(true)}
          >
            Re-sync
          </Button>
        </Box>
      </Stack>
      {recs.length > 0 && (
        <Grid container spacing={2}>
          {recs.map(rec => (
            <Grid item xs={6} sm={4} md={3} lg={2} key={rec.id}>
              <RecommendationCard rec={rec} />
            </Grid>
          ))}
        </Grid>
      )}
      {recs.length === 0 &&
        (synced || sync.total > 0) &&
        !sync.running &&
        !sync.error &&
        !sync.privateLibrary && (
          <Typography>
            No recommendations yet. Try re-syncing after adding more games.
          </Typography>
        )}
    </Container>
  );
};

export default RecommendationsPage;
