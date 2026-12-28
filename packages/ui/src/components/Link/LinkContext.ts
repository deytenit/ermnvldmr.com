import { createContext } from 'react';

/** Descendants of a link must leave activation to the link itself. */
export const LinkContext = createContext(false);
