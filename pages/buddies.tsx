import { useLazyQuery, useQuery } from '@apollo/client';
import {
  Avatar,
  AvatarGroup,
  Box,
  Button,
  Card,
  CardContent,
  CardMedia,
  CircularProgress,
  Container,
  Grid,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { signIn, useSession } from 'next-auth/react';
import React, { useState } from 'react';
import {
  GetMyFriendsDocument,
  GetSharedGamesDocument,
  GetSharedGamesQuery,
} from '../generated/graphql';

type SharedGameItem = NonNullable<
  NonNullable<GetSharedGamesQuery['getSharedGames']>[number]
>;

type GroupedSharedGames = Record<number, SharedGameItem[]>;

const groupSharedGamesByNumberOfOwners = (
  sharedGames: SharedGameItem[]
): GroupedSharedGames => {
  return sharedGames.reduce<GroupedSharedGames>((acc, game) => {
    const numOwners = game.friends?.length ?? 0;

    if (!acc[numOwners]) {
      acc[numOwners] = [];
    }

    acc[numOwners].push(game);

    return acc;
  }, {});
};

interface GameCardProps {
  sharedGame: SharedGameItem;
  // Off for games everyone owns: listing every owner adds nothing there.
  showOwners: boolean;
}

const OwnersList = ({ sharedGame }: { sharedGame: SharedGameItem }) => (
  <Box sx={{ p: 0.5 }}>
    <Typography variant="body2" fontWeight={500} sx={{ mb: 1 }}>
      Owned by:
    </Typography>
    <Stack spacing={0.5}>
      {sharedGame.friends?.map(friend => (
        <Stack key={friend?.id} direction="row" alignItems="center" spacing={1}>
          <Avatar src={friend?.avatar ?? ''} sx={{ width: 20, height: 20 }} />
          <Typography variant="body2">{friend?.name}</Typography>
        </Stack>
      ))}
    </Stack>
  </Box>
);

const GameCard = ({ sharedGame, showOwners }: GameCardProps) => {
  return (
    <Tooltip
      title={showOwners ? <OwnersList sharedGame={sharedGame} /> : ''}
      arrow
      placement="top"
    >
      <Card
        component="a"
        href={sharedGame.game?.url ?? '#'}
        target="_blank"
        rel="noreferrer"
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          textDecoration: 'none',
          transition: 'transform 0.2s, box-shadow 0.2s',
          '&:hover': {
            transform: 'translateY(-4px)',
            boxShadow: 4,
          },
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
          image={sharedGame.game?.image ?? ''}
          alt={sharedGame.game?.name ?? 'Game'}
        />
        <CardContent sx={{ flexGrow: 1, p: 1.5, '&:last-child': { pb: 1.5 } }}>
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
            {sharedGame.game?.name}
          </Typography>
          {showOwners && (
            <AvatarGroup
              max={4}
              sx={{
                mt: 1,
                '& .MuiAvatar-root': { width: 24, height: 24, fontSize: 12 },
              }}
            >
              {sharedGame.friends?.map(friend => (
                <Avatar
                  key={friend?.id}
                  src={friend?.avatar ?? ''}
                  alt={friend?.name ?? ''}
                />
              ))}
            </AvatarGroup>
          )}
        </CardContent>
      </Card>
    </Tooltip>
  );
};

const BuddiesPage = () => {
  const session = useSession();
  const steamId = session?.data?.user.steamId;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showResults, setShowResults] = useState(false);

  const { data, loading } = useQuery(GetMyFriendsDocument, {
    skip: session.status !== 'authenticated',
    variables: {
      steamId,
    },
  });
  const friends = data?.getMyFriends ?? [];

  const [
    getSharedGames,
    { data: sharedGamesData, loading: sharedGamesLoading },
  ] = useLazyQuery(GetSharedGamesDocument);
  const sharedGames = (sharedGamesData?.getSharedGames ?? []).filter(
    (game): game is SharedGameItem => game !== null
  );

  const onClick = async () => {
    getSharedGames({
      variables: {
        steamIds: [...selectedIds, steamId],
      },
    });
    setShowResults(true);
  };

  if (session.status !== 'authenticated') {
    return (
      <Container>
        <Typography variant="h4" sx={{ my: 3 }}>
          Buddies
        </Typography>
        <Typography sx={{ my: 3 }}>
          You need to be logged in to see your friends list.
        </Typography>
        <Button variant="contained" onClick={() => signIn('steam')}>
          Sign in
        </Button>
      </Container>
    );
  }

  const totalSelected = selectedIds.length + 1; // +1 for the current user

  return (
    <Container component="section">
      <Typography variant="h4" sx={{ mb: 3 }}>
        Where we droppin?
      </Typography>
      <Typography sx={{ mb: 3 }}>
        Select friends to find games you all have in common. Hover over a game
        owned by only some of you to see who owns it.
      </Typography>
      {loading && <CircularProgress aria-label="Loading friends" />}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {friends.map(f => (
          <Button
            key={f.id}
            onClick={() => {
              setShowResults(false);
              selectedIds.includes(f.id)
                ? setSelectedIds([...selectedIds.filter(id => id !== f.id)])
                : setSelectedIds([...selectedIds, f.id]);
            }}
            variant={selectedIds.includes(f.id) ? 'contained' : 'outlined'}
            sx={{ m: 1, p: 1 }}
            aria-pressed={selectedIds.includes(f.id)}
          >
            <Avatar src={f.avatar} sx={{ mr: 1 }} alt={`${f.name}'s avatar`} />
            {f.name}
          </Button>
        ))}
      </Box>
      <Stack sx={{ pb: 4 }}>
        <Button
          disabled={selectedIds.length === 0}
          variant="contained"
          sx={{ my: 1 }}
          onClick={onClick}
        >
          Find shared games
        </Button>
        <Button
          variant="outlined"
          onClick={() => {
            setShowResults(false);
            setSelectedIds([]);
          }}
          disabled={selectedIds.length === 0}
        >
          Clear all
        </Button>
      </Stack>
      {sharedGamesLoading && (
        <CircularProgress aria-label="Loading shared games" />
      )}
      {sharedGames.length > 0 && !sharedGamesLoading && showResults && (
        <Box>
          {Object.entries(groupSharedGamesByNumberOfOwners(sharedGames))
            .sort(([a], [b]) => Number(b) - Number(a))
            .filter(([numOwners]) => Number(numOwners) > 1)
            .map(([numOwners, groupedGames]) => (
              <Box key={numOwners} sx={{ mb: 4 }}>
                <Typography variant="h6" sx={{ mb: 2 }}>
                  {Number(numOwners) === totalSelected
                    ? `All ${totalSelected} of you own (${groupedGames.length} games):`
                    : `${numOwners} out of ${totalSelected} own (${groupedGames.length} games):`}
                </Typography>
                <Grid container spacing={2}>
                  {groupedGames
                    .sort((a, b) =>
                      (a.game?.name ?? '').localeCompare(b.game?.name ?? '')
                    )
                    .map(sharedGame => (
                      <Grid
                        item
                        xs={6}
                        sm={4}
                        md={3}
                        lg={2}
                        key={sharedGame.game?.id}
                      >
                        <GameCard
                          sharedGame={sharedGame}
                          showOwners={Number(numOwners) !== totalSelected}
                        />
                      </Grid>
                    ))}
                </Grid>
              </Box>
            ))}
        </Box>
      )}
      {sharedGames.length === 0 && !sharedGamesLoading && showResults && (
        <Typography>
          No shared games found (or their list is private)
        </Typography>
      )}
    </Container>
  );
};

export default BuddiesPage;
