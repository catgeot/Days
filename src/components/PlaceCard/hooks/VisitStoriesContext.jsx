import React, { createContext, useContext } from 'react';
import { useVisitStories } from './useVisitStories';

const VisitStoriesContext = createContext(null);

export function VisitStoriesProvider({ location, children }) {
  const value = useVisitStories(location);
  return (
    <VisitStoriesContext.Provider value={value}>
      {children}
    </VisitStoriesContext.Provider>
  );
}

export function useVisitStoriesConsumer() {
  const value = useContext(VisitStoriesContext);
  if (!value) {
    throw new Error('useVisitStoriesConsumer requires VisitStoriesProvider');
  }
  return value;
}
