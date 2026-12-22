import { useLazyQuery, useQuery } from '@apollo/client';
import {
  GetUserBundlesDocument,
  BundleSortField,
  SortOrder,
  GetMyLibraryDocument,
  UpdateUserGameBundleDocument,
} from '../generated/graphql';
import { useSession } from 'next-auth/react';
import { useState } from 'react';
import {
  Box,
  Button,
  FormControl,
  LinearProgress,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import GameCard from '../components/GameCard';
import PageShell from '../components/PageShell';
import SignInPrompt from '../components/SignInPrompt';

export default function Bundles() {
  const session = useSession();
  const [totalGames, setTotalGames] = useState(0);
  const [processedGames, setProcessedGames] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [sortField, setSortField] = useState<BundleSortField>(
    BundleSortField.Discount
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>(SortOrder.Desc);

  const { data, refetch, loading } = useQuery(GetUserBundlesDocument, {
    skip: session.status !== 'authenticated',
    variables: {
      steamId: session?.data?.user.steamId,
      sort: {
        field: sortField,
        order: sortOrder,
      },
    },
  });
  const [updateUserGameBundle] = useLazyQuery(UpdateUserGameBundleDocument);
  const [getMyLibrary] = useLazyQuery(GetMyLibraryDocument);

  const handleSortChange = (event: { target: { value: string } }) => {
    const [field, order] = event.target.value.split('-');
    setSortField(field as BundleSortField);
    setSortOrder(order as SortOrder);
  };

  const handleRefreshBundles = async () => {
    setIsRefreshing(true);
    setProcessedGames(0);

    const library = await getMyLibrary({
      variables: { steamId: session?.data?.user.steamId },
    });

    const games = library.data.getMyLibrary;
    setTotalGames(games.length);

    if (process.env.NODE_ENV === 'development') {
      await Promise.all(
        games.map(async game => {
          await updateUserGameBundle({
            variables: {
              steamId: session?.data?.user.steamId,
              gameName: game.name,
            },
          });
          setProcessedGames(prev => prev + 1);
        })
      );
    } else {
      for (const game of games) {
        await updateUserGameBundle({
          variables: {
            steamId: session?.data?.user.steamId,
            gameName: game.name,
          },
        });
        setProcessedGames(prev => prev + 1);
      }
    }

    await refetch();
    setIsRefreshing(false);
  };

  if (session.status !== 'authenticated') {
    return (
      <SignInPrompt
        title="Scan Library"
        message="You need to be logged in to Steam before we can scan your library."
      />
    );
  }

  return (
    <PageShell
      title="Scan Library"
      description="Check every game you own for available bundles in one go."
      actions={
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <Select
              onChange={handleSortChange}
              value={`${sortField}-${sortOrder}`}
              disabled={isRefreshing}
              inputProps={{ 'aria-label': 'Sort bundles' }}
            >
              <MenuItem value={`${BundleSortField.Name}-${SortOrder.Asc}`}>
                Name (A-Z)
              </MenuItem>
              <MenuItem value={`${BundleSortField.Name}-${SortOrder.Desc}`}>
                Name (Z-A)
              </MenuItem>
              <MenuItem value={`${BundleSortField.Price}-${SortOrder.Asc}`}>
                Price (Low to High)
              </MenuItem>
              <MenuItem value={`${BundleSortField.Price}-${SortOrder.Desc}`}>
                Price (High to Low)
              </MenuItem>
              <MenuItem
                value={`${BundleSortField.Discount}-${SortOrder.Desc}`}
              >
                Discount (High to Low)
              </MenuItem>
              <MenuItem value={`${BundleSortField.Discount}-${SortOrder.Asc}`}>
                Discount (Low to High)
              </MenuItem>
            </Select>
          </FormControl>
          <Button
            onClick={handleRefreshBundles}
            disabled={isRefreshing}
            variant="contained"
            aria-label="Scan your library for bundles"
          >
            {isRefreshing ? 'Scanning...' : 'Scan Library'}
          </Button>
        </Stack>
      }
    >
      {isRefreshing && (
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Typography sx={{ mb: 1 }}>
            Scanned {processedGames} out of {totalGames} games...
          </Typography>
          <LinearProgress
            variant="determinate"
            value={totalGames > 0 ? (processedGames / totalGames) * 100 : 0}
            sx={{ maxWidth: 400, mx: 'auto' }}
          />
        </Box>
      )}

      {loading && !isRefreshing && (
        <Stack spacing={2}>
          {[1, 2, 3].map(i => (
            <Skeleton key={i} variant="rectangular" height={100} />
          ))}
        </Stack>
      )}

      <Stack spacing={2}>
        {!isRefreshing &&
          data?.getUserBundles.map(bundle => (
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
