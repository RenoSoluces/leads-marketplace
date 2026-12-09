import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { DEMO } from './lib';
import App from './App';
import { SessionProvider } from './session';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{DEMO ? <MemoryRouter><SessionProvider><App /></SessionProvider></MemoryRouter> : <BrowserRouter><SessionProvider><App /></SessionProvider></BrowserRouter>}</React.StrictMode>
);
