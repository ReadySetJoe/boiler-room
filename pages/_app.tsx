import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import '../styles/globals.css';

import type { Session } from 'next-auth';
import { SessionProvider } from 'next-auth/react';
import Head from 'next/head';
import React from 'react';

import { ApolloProvider } from '@apollo/client';
import { AppBar, Container } from '@mui/material';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';

import ErrorBoundary from '../components/ErrorBoundary';
import Footer from '../components/footer';
import Header from '../components/header';
import { ToastProvider } from '../contexts/ToastContext';
import client from '../lib/apollo';
import theme from '../lib/theme';

export default function App({
  Component,
  pageProps: { session, ...pageProps },
}: {
  Component: React.ElementType;
  pageProps: { session?: Session | null; [key: string]: unknown };
}) {
  return (
    <ApolloProvider client={client}>
      <Head>
        <title>Boiler Room: Steam bundles, libraries and prices</title>
        <meta
          name="description"
          content="Find bundles for the games you own, compare prices across stores, and see what you and your friends can play together."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#000000" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </Head>
      <SessionProvider session={session}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <ToastProvider>
            <ErrorBoundary>
              <AppBar position="static">
                <Header />
              </AppBar>
              <Container
                component="main"
                maxWidth="lg"
                sx={{ paddingTop: 5, minHeight: '100vh' }}
              >
                <Component {...pageProps} />
              </Container>
              <Footer />
            </ErrorBoundary>
          </ToastProvider>
        </ThemeProvider>
      </SessionProvider>
    </ApolloProvider>
  );
}
