import { fetchOwnedGames } from '../../lib/similar/library';
import {
  QueryResolvers,
  SortField,
  SortOrder,
} from '../../generated/resolvers-types';

export const getMyLibrary: QueryResolvers['getMyLibrary'] = async (
  _parent,
  { steamId, sort }
) => {
  // typed loosely: the Price sort branch reads a field not on OwnedGame (pre-existing)
  const games: any[] = await fetchOwnedGames(steamId);

  if (sort) {
    const { field, order } = sort;
    games.sort((a, b) => {
      if (field === SortField.PlaytimeForever) {
        return order === SortOrder.Asc
          ? a.playtime - b.playtime
          : b.playtime - a.playtime;
      }

      if (field === SortField.Name) {
        return order === SortOrder.Asc
          ? a.name.localeCompare(b.name)
          : b.name.localeCompare(a.name);
      }

      if (field === SortField.Price) {
        return order === SortOrder.Asc
          ? a.price.localeCompare(b.price)
          : b.price.localeCompare(a.price);
      }

      return 0;
    });
  }

  return games;
};
