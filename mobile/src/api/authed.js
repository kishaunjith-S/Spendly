// The client for logged-in requests. Separate from client.js so the session can use the
// public client without an import loop.
import { session } from '../auth/session';
import { apiUrl } from './address';
import { createClient } from './client';

export const authedApi = createClient(apiUrl, { auth: session });
