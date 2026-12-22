import { createTheme } from '@mui/material/styles';

// Minimalist black with Steam's cool blue-greys.
export const tokens = {
  black: '#000000',
  surface: '#0b0e11',
  surfaceRaised: '#11161b',
  border: '#1d2630',
  borderStrong: '#2c3a47',
  text: '#c7d5e0',
  textMuted: '#8f98a0',
  blue: '#66c0f4',
  blueDark: '#417a9b',
  green: '#a4d007',
};

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: tokens.blue, contrastText: '#000000' },
    secondary: { main: tokens.blueDark },
    success: { main: tokens.green, contrastText: '#000000' },
    background: { default: tokens.black, paper: tokens.surface },
    text: { primary: tokens.text, secondary: tokens.textMuted },
    divider: tokens.border,
  },
  shape: { borderRadius: 4 },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    h4: { fontWeight: 300, letterSpacing: '-0.01em' },
    h5: { fontWeight: 300, letterSpacing: '-0.005em' },
    h6: { fontWeight: 500 },
    button: { textTransform: 'none', fontWeight: 500, letterSpacing: 0 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: tokens.black },
        a: { color: tokens.blue },
        '::selection': { background: tokens.blueDark, color: '#fff' },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'transparent' },
      styleOverrides: {
        root: {
          backgroundColor: tokens.black,
          backgroundImage: 'none',
          borderBottom: `1px solid ${tokens.border}`,
        },
      },
    },
    MuiPaper: {
      styleOverrides: { root: { backgroundImage: 'none' } },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundColor: tokens.surface,
          backgroundImage: 'none',
          border: `1px solid ${tokens.border}`,
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 4 },
        containedPrimary: {
          '&:hover': { backgroundColor: '#8ad0f7' },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: tokens.surface,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: tokens.borderStrong },
        },
      },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
    MuiMenu: {
      styleOverrides: {
        paper: { border: `1px solid ${tokens.border}`, backgroundColor: tokens.surfaceRaised },
      },
    },
  },
});

export default theme;
