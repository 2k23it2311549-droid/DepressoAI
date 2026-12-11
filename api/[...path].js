import { handleApiRequest } from '../server/index.js';

// Vercel routes every nested /api/* request through the same handler as the local server.
export default async function handler(req, res) {
  return handleApiRequest(req, res);
}
