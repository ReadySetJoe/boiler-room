// Remote image hosts that next/image may optimize. Shared by next.config.js
// and the GameImage component so the two never drift apart.
const REMOTE_PATTERNS = [
  { protocol: 'https', hostname: '**.steamstatic.com' },
  { protocol: 'https', hostname: '**.akamaihd.net' },
  { protocol: 'https', hostname: 'www.cheapshark.com' },
];

// Mirrors Next's hostname matching for the patterns above.
function isOptimizableUrl(src) {
  try {
    const { protocol, hostname } = new URL(src);
    return REMOTE_PATTERNS.some(p => {
      if (`${p.protocol}:` !== protocol) return false;
      if (p.hostname.startsWith('**.')) {
        return hostname.endsWith(p.hostname.slice(2));
      }
      return hostname === p.hostname;
    });
  } catch {
    return false;
  }
}

module.exports = { REMOTE_PATTERNS, isOptimizableUrl };
