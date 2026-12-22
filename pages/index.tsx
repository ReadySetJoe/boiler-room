import { Box, Card, CardContent, Grid, Typography } from '@mui/material';
import Link from 'next/link';
import { FEATURE_GROUPS } from '../lib/features';

export default function Home() {
  return (
    <Box component="section">
      {FEATURE_GROUPS.map(group => (
        <Box key={group.title} sx={{ mb: 5 }}>
          <Typography variant="h5" sx={{ mb: 3 }}>
            {group.title}
          </Typography>
          <Grid container spacing={2}>
            {group.features.map(feature => (
              <Grid item xs={12} sm={6} md={4} key={feature.url}>
                <Link href={feature.url} style={{ textDecoration: 'none' }}>
                  <Card
                    sx={{
                      height: '100%',
                      cursor: 'pointer',
                      transition: 'border-color 0.2s, transform 0.2s',
                      '&:hover': {
                        borderColor: 'primary.main',
                        transform: 'translateY(-2px)',
                      },
                    }}
                  >
                    <CardContent>
                      <Typography variant="h6">{feature.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {feature.description}
                      </Typography>
                    </CardContent>
                  </Card>
                </Link>
              </Grid>
            ))}
          </Grid>
        </Box>
      ))}
    </Box>
  );
}
