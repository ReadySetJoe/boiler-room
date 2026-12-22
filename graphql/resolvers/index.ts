import { Resolvers } from '../../generated/resolvers-types';
import {
  getBundlesByGameName,
  getMyBundles,
  getUserBundles,
  updateUserBundles,
  updateUserGameBundle,
} from './bundle';
import { getMyFriends, getSharedGames } from './friend';
import { getFriendWishlists } from './wishlist';
import { getMyLibrary } from './library';
import { searchSteam } from './search';
import {
  getRecommendations,
  getSimilarStatus,
  syncSimilarGames,
} from './similar';
import { searchMultiStore, getGamePrices } from './multistore';

const resolvers: Resolvers = {
  Query: {
    getBundlesByGameName,
    getFriendWishlists,
    getGamePrices,
    getMyBundles,
    getMyFriends,
    getMyLibrary,
    getRecommendations,
    getSimilarStatus,
    getSharedGames,
    getUserBundles,
    searchMultiStore,
    searchSteam,
    updateUserBundles,
    updateUserGameBundle,
  },
  Mutation: {
    syncSimilarGames,
  },
};

export default resolvers;
