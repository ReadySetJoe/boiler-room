import axios from 'axios';
import { LIBRARY_TIMEOUT_MS } from './constants';

export type OwnedGame = {
  id: string;
  name: string;
  image: string;
  playtime: number;
};

export async function fetchOwnedGames(steamId: string): Promise<OwnedGame[]> {
  const query = new URLSearchParams({
    key: process.env.STEAM_API_KEY ?? '',
    steamid: steamId,
    include_appinfo: 'true',
    format: 'json',
  }).toString();
  const res = await axios.get(
    `https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?${query}`,
    { timeout: LIBRARY_TIMEOUT_MS }
  );

  const games = res.data?.response?.games;
  if (!games) return [];

  return games.map(game => ({
    id: String(game.appid),
    name: game.name,
    image: `http://media.steampowered.com/steamcommunity/public/images/apps/${game.appid}/${game.img_icon_url}.jpg`,
    playtime: game.playtime_forever,
  }));
}
