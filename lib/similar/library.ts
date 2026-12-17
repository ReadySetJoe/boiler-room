import axios from 'axios';

export type OwnedGame = {
  id: string;
  name: string;
  image: string;
  playtime: number;
};

export async function fetchOwnedGames(steamId: string): Promise<OwnedGame[]> {
  const res = await axios.get(
    `http://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${process.env.STEAM_API_KEY}&steamid=${steamId}&include_appinfo=true&format=json`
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
