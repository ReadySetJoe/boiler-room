import { Box, Card, CardContent, Typography } from '@mui/material';
import { ReactNode } from 'react';
import GameImage from './GameImage';

interface GameCardProps {
  title: string;
  href?: string | null;
  image?: string | null;
  subtitle?: ReactNode;
  /** Emphasised line, e.g. a discount. */
  highlight?: ReactNode;
  footer?: ReactNode;
  /** `tile`: art on top, for grids. `row`: art on the left, for lists. */
  variant?: 'tile' | 'row';
}

const clamp2 = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  lineHeight: 1.3,
} as const;

export default function GameCard({
  title,
  href,
  image,
  subtitle,
  highlight,
  footer,
  variant = 'tile',
}: GameCardProps) {
  const isTile = variant === 'tile';

  return (
    <Card
      component={href ? 'a' : 'div'}
      {...(href ? { href, target: '_blank', rel: 'noreferrer' } : {})}
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: isTile ? 'column' : 'row',
        textDecoration: 'none',
        transition: 'border-color 0.2s, transform 0.2s',
        '&:hover': {
          borderColor: 'primary.main',
          ...(isTile && { transform: 'translateY(-2px)' }),
        },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          flexShrink: 0,
          bgcolor: 'background.default',
          ...(isTile
            ? { height: 80, m: 1 }
            : { width: { xs: 96, sm: 128 }, minHeight: 64 }),
        }}
      >
        <GameImage
          src={image}
          alt={title}
          fill
          sizes={isTile ? '(max-width: 600px) 50vw, 200px' : '128px'}
        />
      </Box>
      <CardContent
        sx={{
          flexGrow: 1,
          p: 1.5,
          '&:last-child': { pb: 1.5 },
        }}
      >
        <Typography
          variant={isTile ? 'body2' : 'subtitle1'}
          color="text.primary"
          fontWeight={500}
          sx={isTile ? { ...clamp2, minHeight: '2.6em' } : undefined}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
        {highlight && (
          <Typography variant="body2" color="success.main">
            {highlight}
          </Typography>
        )}
        {footer}
      </CardContent>
    </Card>
  );
}
