/**
 * Main — Mocks application module.
 *
 * This module supports the simulated provider environment without replacing the shared backend as the source of truth.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui.jsx';
import './style.css';
createRoot(document.getElementById('root')).render(<App />);
