import { useQuery } from '@apollo/client';
import {
  Box,
  Button,
  FormControl,
  Grid,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useSession } from 'next-auth/react';
import { useState } from 'react';
import GameImage from '../components/GameImage';
import PageShell from '../components/PageShell';
import SignInPrompt from '../components/SignInPrompt';
import { GetMyLibraryDocument, SortField } from '../generated/graphql';
import { SortOrder } from '../generated/resolvers-types';

type SortOption = {
  label: string;
  sort: { field: SortField; order: SortOrder };
};

const sortOptions: SortOption[] = [
  {
    label: 'Playtime - Longest First',
    sort: { field: SortField.PlaytimeForever, order: SortOrder.Desc },
  },
  {
    label: 'Playtime - Shortest First',
    sort: { field: SortField.PlaytimeForever, order: SortOrder.Asc },
  },
  {
    label: 'Name - A to Z',
    sort: { field: SortField.Name, order: SortOrder.Asc },
  },
  {
    label: 'Name - Z to A',
    sort: { field: SortField.Name, order: SortOrder.Desc },
  },
  {
    label: 'Price - Lowest First',
    sort: { field: SortField.Price, order: SortOrder.Asc },
  },
  {
    label: 'Price - Highest First',
    sort: { field: SortField.Price, order: SortOrder.Desc },
  },
];

const Library = () => {
  const [sortOption, setSortOption] = useState<SortOption>(sortOptions[0]);
  const [search, setSearch] = useState<string>('');

  const session = useSession();

  const { data, loading } = useQuery(GetMyLibraryDocument, {
    skip: session.status !== 'authenticated',
    variables: {
      steamId: session.data?.user.steamId,
      sort: sortOption.sort,
    },
  });

  if (session.status !== 'authenticated') {
    return (
      <SignInPrompt
        title="Library"
        message="You need to be logged in to see your library."
      />
    );
  }

  let games = data?.getMyLibrary;

  if (search && games) {
    games = games.filter(game =>
      game.name.toLowerCase().includes(search.toLowerCase())
    );
  }

  return (
    <PageShell
      title="Library"
      description="Pick a game to see the bundles it's in."
      actions={
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            label="Search"
            size="small"
            value={search}
            onChange={e => setSearch(e.target.value)}
            sx={{ minWidth: { sm: 220 } }}
            inputProps={{ 'aria-label': 'Search games in library' }}
          />
          <FormControl size="small" sx={{ minWidth: { sm: 220 } }}>
            <Select
              value={sortOption.label}
              onChange={e => {
                const selectedOption = sortOptions.find(
                  option => option.label === e.target.value
                );
                if (selectedOption) {
                  setSortOption(selectedOption);
                }
              }}
              inputProps={{ 'aria-label': 'Sort games' }}
            >
              {sortOptions.map(option => (
                <MenuItem key={option.label} value={option.label}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      }
    >
      {loading ? (
        <Grid container spacing={1}>
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Grid item xs={12} sm={6} md={4} key={i}>
              <Skeleton variant="rectangular" height={50} />
            </Grid>
          ))}
        </Grid>
      ) : (
        <Grid container spacing={1}>
          {games?.map(game => (
            <Grid item xs={12} sm={6} md={4} key={game.id}>
              <Button
                href={`/bundles/${encodeURIComponent(game.name)}`}
                sx={{ width: '100%', justifyContent: 'flex-start' }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={2}
                  sx={{ minWidth: 0 }}
                >
                  <Box
                    sx={{
                      position: 'relative',
                      width: 30,
                      height: 30,
                      flexShrink: 0,
                      borderRadius: 0.5,
                      overflow: 'hidden',
                    }}
                  >
                    <GameImage
                      src={game.image}
                      alt=""
                      fill
                      sizes="30px"
                      fit="cover"
                    />
                  </Box>
                  <Typography variant="body1" noWrap>
                    {game.name}
                  </Typography>
                </Stack>
              </Button>
            </Grid>
          ))}
        </Grid>
      )}
    </PageShell>
  );
};

export default Library;
