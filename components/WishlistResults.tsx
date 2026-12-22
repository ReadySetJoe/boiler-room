import {
  Alert,
  Avatar,
  AvatarGroup,
  Box,
  FormControlLabel,
  Grid,
  MenuItem,
  Select,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import type { GetFriendWishlistsQuery } from '../generated/graphql';
import {
  filterGames,
  groupByFriend,
  sortGames,
  type SortKey,
  type WishGame,
} from '../lib/wishlists';
import GameCard from './GameCard';

type Result = GetFriendWishlistsQuery['getFriendWishlists'];
type View = 'friend' | 'game';
type OwnedFilter = 'all' | 'owned';

export interface WishlistFriend {
  id: string;
  name: string;
  avatar: string;
}

const SORTS: Record<View, { key: SortKey; label: string }[]> = {
  friend: [
    { key: 'priority', label: 'Their priority' },
    { key: 'discount', label: 'Biggest discount' },
    { key: 'price', label: 'Lowest price' },
    { key: 'name', label: 'Name' },
  ],
  game: [
    { key: 'mostWanted', label: 'Most wanted' },
    { key: 'discount', label: 'Biggest discount' },
    { key: 'price', label: 'Lowest price' },
    { key: 'name', label: 'Name' },
  ],
};

const toWishGame = (g: Result['games'][number]): WishGame => ({
  appId: g.appId,
  name: g.name,
  image: g.image ?? null,
  url: g.url,
  price: g.price ?? null,
  originalPrice: g.originalPrice ?? null,
  priceInCents: g.priceInCents ?? null,
  discountPercent: g.discountPercent,
  comingSoon: g.comingSoon,
  owned: g.owned,
  wantedBy: g.wantedBy,
});

const PriceLine = ({ game }: { game: WishGame }) => {
  if (game.comingSoon && !game.price) return <>Coming soon</>;
  if (!game.price) return <>No price listed</>;
  return (
    <>
      {game.price}
      {game.discountPercent > 0 && game.originalPrice && (
        <Box component="s" sx={{ ml: 1, opacity: 0.6 }}>
          {game.originalPrice}
        </Box>
      )}
      {game.comingSoon && ' · Coming soon'}
    </>
  );
};

const gameCardProps = (game: WishGame) => ({
  href: game.url,
  image: game.image,
  title: game.name,
  subtitle: <PriceLine game={game} />,
  highlight: game.discountPercent > 0 ? `-${game.discountPercent}%` : undefined,
});

const OwnedNote = ({ game }: { game: WishGame }) =>
  game.owned ? (
    <Typography
      variant="caption"
      color="primary.main"
      sx={{ display: 'block' }}
    >
      You own this
    </Typography>
  ) : null;

export default function WishlistResults({
  data,
  friends,
}: {
  data: Result;
  friends: WishlistFriend[];
}) {
  const [view, setView] = useState<View>('game');
  const [owned, setOwned] = useState<OwnedFilter>('all');
  const [hideSoon, setHideSoon] = useState(false);
  const [sort, setSort] = useState<SortKey>('mostWanted');

  const games = useMemo(() => data.games.map(toWishGame), [data.games]);
  const friendsById = useMemo(
    () => new Map(friends.map(f => [f.id, f])),
    [friends]
  );
  const filters = { ownedOnly: owned === 'owned', hideComingSoon: hideSoon };
  const friendName = (id: string) => friendsById.get(id)?.name ?? 'A friend';

  const changeView = (next: View | null) => {
    if (!next) return;
    setView(next);
    setSort(SORTS[next][0].key);
  };

  const invisible = data.friends.filter(f => !f.visible);
  const visibleCount = data.friends.length - invisible.length;

  const byGame =
    view === 'game' ? sortGames(filterGames(games, filters), sort) : [];
  const byFriend =
    view === 'friend'
      ? groupByFriend(data.friends, games, filters, sort).filter(g => g.visible)
      : [];
  const nothingToShow =
    visibleCount > 0 &&
    (view === 'game'
      ? byGame.length === 0
      : byFriend.every(f => f.games.length === 0));

  return (
    <Stack spacing={3}>
      {data.detailsIncomplete && (
        <Alert severity="warning">
          Some games couldn&apos;t be loaded from Steam right now, so this list
          may be incomplete. Try again in a moment.
        </Alert>
      )}

      {invisible.length > 0 && (
        <Alert severity="info">
          No visible wishlist for{' '}
          {invisible.map(f => friendName(f.friendId)).join(', ')} — they may
          need to make their wishlist public in their Steam privacy settings.
        </Alert>
      )}

      {visibleCount > 0 && (
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          alignItems={{ md: 'center' }}
        >
          <ToggleButtonGroup
            exclusive
            size="small"
            value={view}
            onChange={(_, v) => changeView(v)}
            aria-label="Wishlist view"
          >
            <ToggleButton value="friend">By friend</ToggleButton>
            <ToggleButton value="game">By game</ToggleButton>
          </ToggleButtonGroup>

          <Tooltip
            title={
              data.ownedKnown
                ? ''
                : "We can't see your library, so ownership is unknown. Make your game details public to use this."
            }
          >
            <span>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={owned}
                onChange={(_, v) => v && setOwned(v)}
                aria-label="Ownership filter"
              >
                <ToggleButton value="all">All</ToggleButton>
                <ToggleButton value="owned" disabled={!data.ownedKnown}>
                  Games I own
                </ToggleButton>
              </ToggleButtonGroup>
            </span>
          </Tooltip>

          <FormControlLabel
            control={
              <Switch
                checked={hideSoon}
                onChange={e => setHideSoon(e.target.checked)}
              />
            }
            label="Hide coming soon"
          />

          <Select
            size="small"
            value={sort}
            onChange={e => setSort(e.target.value as SortKey)}
            inputProps={{ 'aria-label': 'Sort wishlist games' }}
            sx={{ minWidth: 180 }}
          >
            {SORTS[view].map(s => (
              <MenuItem key={s.key} value={s.key}>
                {s.label}
              </MenuItem>
            ))}
          </Select>
        </Stack>
      )}

      {nothingToShow && (
        <Typography color="text.secondary">
          No games match these filters.
        </Typography>
      )}

      {view === 'game' && (
        <Stack spacing={2}>
          {byGame.map(game => (
            <GameCard
              key={game.appId}
              variant="row"
              {...gameCardProps(game)}
              footer={
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ mt: 1 }}
                >
                  <AvatarGroup
                    max={5}
                    sx={{
                      '& .MuiAvatar-root': {
                        width: 24,
                        height: 24,
                        fontSize: 12,
                      },
                    }}
                  >
                    {game.wantedBy.map(id => (
                      <Avatar
                        key={id}
                        src={friendsById.get(id)?.avatar}
                        alt={friendName(id)}
                      />
                    ))}
                  </AvatarGroup>
                  <Typography variant="caption" color="text.secondary">
                    Wanted by {game.wantedBy.length}
                    {game.wantedBy.length <= 3 &&
                      `: ${game.wantedBy.map(friendName).join(', ')}`}
                  </Typography>
                  <OwnedNote game={game} />
                </Stack>
              }
            />
          ))}
        </Stack>
      )}

      {view === 'friend' &&
        byFriend.map(group => (
          <Box key={group.friendId}>
            <Stack
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{ mb: 2 }}
            >
              <Avatar
                src={friendsById.get(group.friendId)?.avatar}
                alt=""
                sx={{ width: 28, height: 28 }}
              />
              <Typography variant="h6">{friendName(group.friendId)}</Typography>
              <Typography variant="body2" color="text.secondary">
                {group.games.length}{' '}
                {group.games.length === 1 ? 'game' : 'games'}
              </Typography>
            </Stack>
            <Grid container spacing={2}>
              {group.games.map(game => (
                <Grid item xs={6} sm={4} md={3} lg={2} key={game.appId}>
                  <GameCard
                    {...gameCardProps(game)}
                    footer={<OwnedNote game={game} />}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>
        ))}

      <Typography variant="caption" color="text.secondary">
        Prices are US store prices.
      </Typography>
    </Stack>
  );
}
