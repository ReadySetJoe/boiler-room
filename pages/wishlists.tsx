import { useLazyQuery, useQuery } from '@apollo/client';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { useSession } from 'next-auth/react';
import { useState } from 'react';
import PageShell from '../components/PageShell';
import SignInPrompt from '../components/SignInPrompt';
import WishlistResults from '../components/WishlistResults';
import {
  GetFriendWishlistsDocument,
  GetMyFriendsDocument,
} from '../generated/graphql';

// Matches the server-side cap in graphql/resolvers/wishlist.ts.
const MAX_FRIENDS = 30;

const WishlistsPage = () => {
  const session = useSession();
  const authenticated = session.status === 'authenticated';
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const { data: friendsData, loading: friendsLoading } = useQuery(
    GetMyFriendsDocument,
    { skip: !authenticated }
  );
  const friends = (friendsData?.getMyFriends ?? []).flatMap(f =>
    f?.id
      ? [{ id: f.id, name: f.name ?? 'Unknown', avatar: f.avatar ?? '' }]
      : []
  );

  const [loadWishlists, { data, loading, error }] = useLazyQuery(
    GetFriendWishlistsDocument,
    { fetchPolicy: 'network-only' }
  );

  if (!authenticated) {
    return (
      <SignInPrompt
        title="Wishlists"
        message="You need to be logged in to see your friends' wishlists."
      />
    );
  }

  const atLimit = selectedIds.length >= MAX_FRIENDS;

  const toggle = (id: string) =>
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );

  return (
    <PageShell
      title="Wishlists"
      description="Pick friends to see what's on their Steam wishlists. Compare by friend to shop for one person, or by game to find something several of you want."
    >
      {friendsLoading && <CircularProgress aria-label="Loading friends" />}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', mb: 2 }}>
        {friends.map(f => {
          const selected = selectedIds.includes(f.id);
          return (
            <Button
              key={f.id}
              onClick={() => toggle(f.id)}
              variant={selected ? 'contained' : 'outlined'}
              disabled={!selected && atLimit}
              aria-pressed={selected}
              sx={{ m: 0.5, p: 1 }}
            >
              <Avatar src={f.avatar} sx={{ mr: 1 }} alt="" />
              {f.name}
            </Button>
          );
        })}
      </Box>

      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 4 }}>
        <Button
          variant="contained"
          disabled={selectedIds.length === 0 || loading}
          onClick={() =>
            loadWishlists({ variables: { friendIds: selectedIds } })
          }
        >
          Find wishlists
        </Button>
        <Button
          variant="outlined"
          onClick={() =>
            setSelectedIds(friends.slice(0, MAX_FRIENDS).map(f => f.id))
          }
          disabled={friends.length === 0}
        >
          Select all
        </Button>
        <Button
          variant="outlined"
          onClick={() => setSelectedIds([])}
          disabled={selectedIds.length === 0}
        >
          Clear
        </Button>
        {friends.length > MAX_FRIENDS && (
          <Typography variant="caption" color="text.secondary">
            Up to {MAX_FRIENDS} friends at a time.
          </Typography>
        )}
      </Stack>

      {loading && (
        <Stack spacing={2}>
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} variant="rectangular" height={90} />
          ))}
        </Stack>
      )}

      {error && !loading && <Alert severity="error">{error.message}</Alert>}

      {data && !loading && (
        <WishlistResults data={data.getFriendWishlists} friends={friends} />
      )}
    </PageShell>
  );
};

export default WishlistsPage;
