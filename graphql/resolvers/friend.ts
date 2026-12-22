import axios from 'axios';
import { QueryResolvers } from '../../generated/resolvers-types';
import {
  forbidden,
  requireUser,
  type GraphQLContext,
} from '../../lib/auth';

type SteamResponseFriend = {
  steamid: string;
  relationship: string;
  friend_since: number;
};

const MAX_FRIENDS_PER_QUERY = 20;

export async function fetchFriendIds(steamId: string): Promise<string[]> {
  const res = await axios.get(
    `https://api.steampowered.com/ISteamUser/GetFriendList/v0001/?relationship=friend&key=${process.env.STEAM_API_KEY}&steamid=${steamId}&format=json`
  );
  const friends: SteamResponseFriend[] = res.data.friendslist?.friends ?? [];
  return friends.map(f => f.steamid);
}

export const getMyFriends: QueryResolvers['getMyFriends'] = async (
  _parent,
  _args,
  context
) => {
  const { steamId } = await requireUser(context as GraphQLContext);
  const friendIds = await fetchFriendIds(steamId);
  if (friendIds.length === 0) return [];

  const friendSummariesResponse = await axios.get(
    `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${process.env.STEAM_API_KEY}&steamids=${friendIds}`
  );

  const output = friendSummariesResponse.data.response.players
    .map(p => ({
      id: p.steamid,
      avatar: p.avatar,
      name: p.personaname,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return output;
};

export const getSharedGames: QueryResolvers['getSharedGames'] = async (
  _parent,
  { friendIds },
  context
) => {
  const { steamId } = await requireUser(context as GraphQLContext);

  // Only the signed-in user's own library plus their actual friends'. Without
  // this, the endpoint is an open lookup of any Steam account's games.
  const requested = [...new Set(friendIds)].filter(id => id !== steamId);
  if (requested.length > MAX_FRIENDS_PER_QUERY) {
    throw forbidden(`Select at most ${MAX_FRIENDS_PER_QUERY} friends`);
  }
  if (requested.length > 0) {
    const myFriends = new Set(await fetchFriendIds(steamId));
    if (!requested.every(id => myFriends.has(id))) {
      throw forbidden('You can only compare games with your Steam friends');
    }
  }
  const steamIds = [steamId, ...requested];

  const [friendsGamesLists, playerSummaries] = await Promise.all([
    Promise.all(
      steamIds.map(async id => {
        const res = await axios.get(
          `https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${process.env.STEAM_API_KEY}&steamid=${id}&include_appinfo=true&format=json`
        );

        return res.data.response.games;
      })
    ),
    axios.get(
      `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${process.env.STEAM_API_KEY}&steamids=${steamIds.join(',')}`
    ),
  ]);

  // The client caches friends by id and shares them with getMyFriends, so a
  // friend returned without name/avatar overwrites the good values there.
  const playersById = new Map<string, { personaname: string; avatar: string }>(
    (playerSummaries.data.response.players ?? []).map(p => [p.steamid, p])
  );
  const toFriend = (id: string) => ({
    id,
    name: playersById.get(id)?.personaname ?? null,
    avatar: playersById.get(id)?.avatar ?? null,
  });

  const sharedGames = friendsGamesLists.reduce((acc, games, i) => {
    games.forEach(g => {
      const existingGame = acc.find(
        sharedGame => sharedGame.game.id === g.appid
      );

      if (existingGame) {
        existingGame.friends.push(toFriend(steamIds[i]));
      } else {
        acc.push({
          game: {
            id: g.appid,
            name: g.name,
            // Store header art, the same family of images Recommendations uses.
            image: `https://cdn.akamai.steamstatic.com/steam/apps/${g.appid}/header.jpg`,
            url: `https://store.steampowered.com/app/${g.appid}`,
          },
          friends: [toFriend(steamIds[i])],
        });
      }
    });

    return acc;
  }, []);

  return sharedGames;
};
