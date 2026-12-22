import { GraphQLError } from 'graphql';
import { getServerSession } from 'next-auth';
import type { NextApiRequest, NextApiResponse } from 'next';
import prisma from './prisma';
import { authOptions } from '../pages/api/auth/[...nextauth]';

export type GraphQLContext = { req: NextApiRequest; res: NextApiResponse };

export const unauthenticated = () =>
  new GraphQLError('UNAUTHENTICATED', {
    extensions: { code: 'UNAUTHENTICATED' },
  });

export const forbidden = (message = 'FORBIDDEN') =>
  new GraphQLError(message, { extensions: { code: 'FORBIDDEN' } });

/**
 * The signed-in user, resolved from the server-side session. Resolvers must
 * use this instead of trusting a steamId (or any user id) sent by the client.
 */
export async function requireUser({ req, res }: GraphQLContext) {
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
