import { useMutation, useQuery } from '@apollo/client';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Grid,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { useSession } from 'next-auth/react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import GameCard from '../components/GameCard';
import PageShell from '../components/PageShell';
import SignInPrompt from '../components/SignInPrompt';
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
  <GameCard
    href={rec.url}
    image={rec.image}
    title={rec.name}
    footer={<Reasons because={rec.because} />}
  />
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
      <SignInPrompt
        title="Recommendations"
        message="You need to be logged in to see game recommendations."
      />
    );
  }

  const recs = data?.getRecommendations ?? [];
  const progress =
    sync.total > 0 ? Math.min(100, (sync.scanned / sync.total) * 100) : 0;

  return (
    <PageShell
      title="Recommendations"
      description={
        <>
          <Typography sx={{ mb: 1 }}>
            Games similar to the ones in your library.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Every Steam store page has a &quot;More like this&quot; list. For
            each game you&apos;ve played for at least {MIN_PLAYTIME_HOURS}{' '}
            hours, we collect those suggestions and rank the ones you don&apos;t
            own. Games you play more count for more, so a favorite you&apos;ve
            sunk 100 hours into outweighs a few you barely touched. Hover
            &quot;Because you own&quot; on a card to see which of your games led
            to it.
          </Typography>
        </>
      }
    >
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
    </PageShell>
  );
};

export default RecommendationsPage;
