import MenuIcon from '@mui/icons-material/Menu';
import {
  Box,
  IconButton,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { NAV_LINKS } from '../lib/features';
import Logo from './Logo';
import Login from './login';

const Header = () => {
  const { pathname } = useRouter();
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  const isActive = (href: string) => pathname === href;

  return (
    <Toolbar
      component="nav"
      aria-label="Main navigation"
      sx={{ gap: 3, py: 1, justifyContent: 'space-between' }}
    >
      <Link href="/" aria-label="Boiler Room home" style={{ display: 'flex' }}>
        <Logo />
      </Link>

      <Box
        sx={{
          display: { xs: 'none', lg: 'flex' },
          alignItems: 'center',
          gap: 3,
          flex: 1,
          ml: 2,
        }}
      >
        {NAV_LINKS.map(({ label, href }) => (
          <Link key={href} href={href} style={{ textDecoration: 'none' }}>
            <Typography
              variant="body2"
              sx={{
                color: isActive(href) ? 'primary.main' : 'text.secondary',
                borderBottom: '2px solid',
                borderColor: isActive(href) ? 'primary.main' : 'transparent',
                py: 0.5,
                transition: 'color 0.15s',
                '&:hover': { color: 'text.primary' },
              }}
            >
              {label}
            </Typography>
          </Link>
        ))}
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <IconButton
          sx={{ display: { xs: 'inline-flex', lg: 'none' } }}
          aria-label="Open navigation menu"
          aria-haspopup="true"
          aria-expanded={anchor ? 'true' : undefined}
          onClick={e => setAnchor(e.currentTarget)}
        >
          <MenuIcon />
        </IconButton>
        <Login />
      </Box>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
      >
        {NAV_LINKS.map(({ label, href }) => (
          <MenuItem
            key={href}
            component={Link}
            href={href}
            selected={isActive(href)}
            onClick={() => setAnchor(null)}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
    </Toolbar>
  );
};

export default Header;
