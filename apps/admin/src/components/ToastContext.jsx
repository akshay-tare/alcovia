import React from 'react';

// Keep action feedback available to pages and nested detail screens without prop drilling.
export const ToastContext = React.createContext(() => {});
