import { useLazyQuery } from '@apollo/client';
import {
  Autocomplete,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { SearchSteamDocument } from '../generated/graphql';
import GameCard from './GameCard';

interface GameSearchProps {
  label?: string;
}

const GameSearch = ({ label = 'Search for bundles' }: GameSearchProps) => {
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState<string[]>([]);
  const [selectedGame, setSelectedGame] = useState<string | null>(null);

  const [searchSteam, { data, loading }] = useLazyQuery(SearchSteamDocument, {
    variables: { q: search },
  });
  const [searchSteamBundles, { data: bundlesData, loading: bundlesLoading }] =
    useLazyQuery(SearchSteamDocument, {
      variables: { q: search, bundlesOnly: true },
    });

  useEffect(() => {
    if (search.length > 3) {
      searchSteam({
        variables: { q: search },
      });
    } else {
      setOptions([]);
    }
  }, [search, searchSteam]);

  useEffect(() => {
    if (data) {
      setOptions(data.searchSteam?.map(game => game.name) ?? []);
    }
  }, [data]);

  useEffect(() => {
    if (selectedGame) {
      searchSteamBundles({
        variables: { q: selectedGame, bundlesOnly: true },
      });
    }
  }, [selectedGame, searchSteamBundles]);

  return (
    <Stack spacing={3}>
      <Autocomplete
        inputValue={search}
        onInputChange={(_, newValue) => {
          setSearch(newValue);
        }}
        onChange={(_, newValue) => {
          setSelectedGame(newValue);
        }}
        value={selectedGame}
        options={options}
        loading={loading}
        renderInput={params => (
          <TextField {...params} label={label} aria-label={label} />
        )}
      />
      <Stack spacing={2}>
        {selectedGame && bundlesLoading ? (
          <Stack spacing={1}>
            {[1, 2, 3].map(i => (
              <Skeleton key={i} variant="rectangular" height={80} />
            ))}
          </Stack>
        ) : (
          bundlesData?.searchSteam?.map(game => (
            <GameCard
              key={game.id}
              variant="row"
              href={game.url}
              image={game.image}
              title={game.name}
              subtitle={game.price}
            />
          ))
        )}
      </Stack>
      {selectedGame &&
        !bundlesLoading &&
        bundlesData?.searchSteam?.length === 0 && (
          <Typography color="text.secondary">
            No bundles found for {selectedGame}
          </Typography>
        )}
    </Stack>
  );
};

export default GameSearch;
