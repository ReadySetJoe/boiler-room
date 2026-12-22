import { Box } from '@mui/material';

interface LogoProps {
  height?: number;
  showWordmark?: boolean;
}

// Pressure-gauge mark with a wisp of steam, plus a letter-spaced wordmark.
// The wordmark is real text so it uses the site's Roboto, not a system font.
export default function Logo({ height = 32, showWordmark = true }: LogoProps) {
  return (
    <Box
      component="span"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}
    >
      <svg
        height={height}
        viewBox="0 0 32 36"
        fill="none"
        stroke="#66c0f4"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        role="img"
        aria-label="Boiler Room"
      >
        <path d="M16 9c-2.5-2 2.5-3.5 0-6" strokeWidth="1.75" opacity=".7" />
        <circle cx="16" cy="22" r="11" />
        <path d="M16 22l5-5" />
        <path d="M16 13.5V15M7.5 22H9M24.5 22H23" strokeWidth="1.5" />
        <circle cx="16" cy="22" r="1.2" fill="#66c0f4" stroke="none" />
      </svg>
      {showWordmark && (
        <Box
          component="span"
          sx={{
            color: 'text.primary',
            fontWeight: 500,
            fontSize: '1.05rem',
            letterSpacing: '0.22em',
            textTransform: 'uppercase',
            lineHeight: 1,
            whiteSpace: 'nowrap',
          }}
        >
          Boiler Room
        </Box>
      )}
    </Box>
  );
}
