import { setupServer } from 'msw/node';
import { handlers } from './handlers';

/** The same demo backend for Vitest (Node). */
export const server = setupServer(...handlers);
