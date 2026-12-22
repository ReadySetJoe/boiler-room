import GameSearch from '../components/GameSearch';
import PageShell from '../components/PageShell';

const SearchPage = () => (
  <PageShell
    title="Search for Bundles"
    description="Find every Steam bundle that includes a game."
  >
    <GameSearch label="Search for a game" />
  </PageShell>
);

export default SearchPage;
