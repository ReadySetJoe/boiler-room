import { GraphQLError } from 'graphql';
import { getServerSession } from 'next-auth';
import type { NextApiRequest, NextApiResponse } from 'next';
import prisma from '../../lib/prisma';
import { authOptions } from '../../pages/api/auth/[...nextauth]';
import { syncBatch } from '../../lib/similar/sync';
import { getRecommendations as rankRecommendations } from '../../lib/similar/rank';
import { fetchOwnedGames } from '../../lib/similar/library';
import {
  MutationResolvers,
  QueryResolvers,
} from '../../generated/resolvers-types';

type Context = { req: NextApiRequest; res: NextApiResponse };

const unauthenticated = () =>
  new GraphQLError('UNAUTHENTICATED', {
    extensions: { code: 'UNAUTHENTICATED' },
  });

async function requireUser({ req, res }: Context) {
  const session = await getServerSession(req, res, authOptions(req));
  const id = (session?.user as { id?: string } | undefined)?.id;
  if (!id) throw unauthenticated();

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, steamId: true, similarSyncedAt: true },
  });
  if (!user || !user.steamId) throw unauthenticated();

  return {
    id: user.id,
    steamId: user.steamId,
    similarSyncedAt: user.similarSyncedAt,
  };
}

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
