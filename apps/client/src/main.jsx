/**
 * Main — client application module.
 *
 * This module supports the client experience while leaving durable business state under backend control.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './app/ClientApp.jsx';
import './shared/styles/global.css';
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
