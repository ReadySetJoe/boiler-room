import { ApolloServer } from '@apollo/server';
import { startServerAndCreateNextHandler } from '@as-integrations/next';
import fs from 'node:fs';
import type { NextApiRequest, NextApiResponse } from 'next';
import path from 'path';
import resolvers from '../../graphql/resolvers';
import { clientIp, createRateLimiter } from '../../lib/rate-limit';

const schemaPath = path.join(process.cwd(), 'graphql/schema.graphql');
const typeDefs = fs.readFileSync(schemaPath, 'utf8');

const apolloServer = new ApolloServer({
  typeDefs,
  resolvers,
});

const handler = startServerAndCreateNextHandler(apolloServer, {
  context: async (req, res) => ({
    req,
    res,
  }),
});

// Generous: Scan Library sends one request per game. This only stops abuse.
const limiter = createRateLimiter(600, 60_000);

// The app only calls this endpoint from its own origin, so no CORS headers are
// sent. (The old handler echoed any Origin with credentials allowed.)
export default async function graphqlHandler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const result = limiter(clientIp(req));
  res.setHeader('X-RateLimit-Remaining', String(result.remaining));
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSeconds));
    res.status(429).json({ errors: [{ message: 'Too many requests' }] });
    return;
  }
  return handler(req, res);
}
