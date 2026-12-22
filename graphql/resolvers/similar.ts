import { requireUser, type GraphQLContext as Context } from '../../lib/auth';
import { syncBatch } from '../../lib/similar/sync';
import { getRecommendations as rankRecommendations } from '../../lib/similar/rank';
import { fetchOwnedGames } from '../../lib/similar/library';
import {
  MutationResolvers,
  QueryResolvers,
} from '../../generated/resolvers-types';

export const getRecommendations: QueryResolvers['getRecommendations'] = async (
  _parent,
  _args,
  context
) => {
  const user = await requireUser(context as Context);
  const owned = await fetchOwnedGames(user.steamId);
  if (owned.length === 0) return [];

  const recs = await rankRecommendations(
    owned.map((g) => ({ id: g.id, name: g.name, playtime: g.playtime }))
  );
  return recs.map((r) => ({
    id: r.steamId,
    name: r.name,
    image: r.image,
    url: r.url,
    because: r.because.map((b) => ({ id: b.steamId, name: b.name })),
  }));
};

export const getSimilarStatus: QueryResolvers['getSimilarStatus'] = async (
  _parent,
  _args,
  context
) => {
  const user = await requireUser(context as Context);
  return { synced: user.similarSyncedAt !== null };
};

export const syncSimilarGames: MutationResolvers['syncSimilarGames'] = async (
  _parent,
  { restart },
  context
) => {
  const user = await requireUser(context as Context);
  return syncBatch(
    { id: user.id, steamId: user.steamId },
    { restart: restart ?? undefined }
  );
};
