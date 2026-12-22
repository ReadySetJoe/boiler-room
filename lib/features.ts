export interface Feature {
  name: string;
  navLabel: string;
  url: string;
  description: string;
}

export interface FeatureGroup {
  title: string;
  features: Feature[];
}

// Ordered by usefulness: this drives both the home page and the nav.
export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    title: 'Discover',
    features: [
      {
        name: 'Recommendations',
        navLabel: 'Recommended',
        url: '/recommendations',
        description: 'Find games similar to the ones you own',
      },
      {
        name: 'Multi-Store Search',
        navLabel: 'Prices',
        url: '/multi-store',
        description:
          'Compare prices for any game across Steam, Humble, Fanatical, GOG and more',
      },
      {
        name: 'Buddies',
        navLabel: 'Buddies',
        url: '/buddies',
        description: 'Find shared games with you and your friends',
      },
      {
        name: 'Wishlists',
        navLabel: 'Wishlists',
        url: '/wishlists',
        description:
          'See what your friends want, by friend or by game, to plan gifts',
      },
    ],
  },
  {
    title: 'Bundles',
    features: [
      {
        name: 'Search',
        navLabel: 'Search',
        url: '/search',
        description: 'Search for bundles for any game',
      },
      {
        name: 'Library',
        navLabel: 'Library',
        url: '/library',
        description: 'Use your library to search for bundles',
      },
      {
        name: 'Scan Library',
        navLabel: 'Scan',
        url: '/scan',
        description: 'Scan your whole Steam library for every available bundle at once',
      },
    ],
  },
];

export const NAV_LINKS = FEATURE_GROUPS.flatMap(g => g.features).map(f => ({
  label: f.navLabel,
  href: f.url,
}));
