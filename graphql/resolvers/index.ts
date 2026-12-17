import { Resolvers } from '../../generated/resolvers-types';
import {
  getBundlesByGameName,
  getMyBundles,
  getUserBundles,
  updateUserBundles,
  updateUserGameBundle,
} from './bundle';
import { getMyFriends, getSharedGames } from './friend';
import { getMyLibrary } from './library';
import { searchSteam } from './search';
import {
  getRecommendations,
  getSimilarStatus,
  syncSimilarGames,
} from './similar';

const resolvers: Resolvers = {
  Query: {
    getBundlesByGameName,
    getMyBundles,
    getMyFriends,
    getMyLibrary,
    getRecommendations,
    getSimilarStatus,
    getSharedGames,
    getUserBundles,
    searchSteam,
    updateUserBundles,
    updateUserGameBundle,
  },
  Mutation: {
    syncSimilarGames,
  },
};

export default resolvers;
