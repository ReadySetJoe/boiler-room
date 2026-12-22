import { Box, Typography } from '@mui/material';
import Image from 'next/image';
import { ReactNode, useState } from 'react';
import { isOptimizableUrl } from '../lib/image-hosts';

interface GameImageProps {
  src?: string | null;
  alt: string;
  /** Fill the (position: relative) parent. Otherwise width and height are required. */
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  fit?: 'contain' | 'cover';
  /** Shown when there is no image or it fails to load. `null` renders nothing. */
  fallback?: ReactNode;
}

const Placeholder = ({ small }: { small?: boolean }) => (
  <Box
    sx={{
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      bgcolor: 'action.hover',
    }}
  >
    {!small && (
      <Typography variant="caption" color="text.secondary">
        No image
      </Typography>
    )}
  </Box>
);

/**
 * next/image wrapper for game art. Hosts outside the allow-list (see
 * lib/image-hosts.js) are served unoptimized instead of throwing, and a broken
 * image falls back to a placeholder.
 */
export default function GameImage({
  src,
  alt,
  fill,
  width,
  height,
  sizes,
  fit = 'contain',
  fallback,
}: GameImageProps) {
  // Track which src failed so a new src gets a fresh attempt.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  if (!src || failed) {
    if (fallback !== undefined) return <>{fallback}</>;
    return fill ? <Placeholder /> : (
      <Box sx={{ width, height }}>
        <Placeholder small={(width ?? 0) < 80} />
      </Box>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      {...(fill ? { fill: true, sizes } : { width, height })}
      unoptimized={!isOptimizableUrl(src)}
      style={{ objectFit: fit }}
      onError={() => setFailedSrc(src)}
    />
  );
}
