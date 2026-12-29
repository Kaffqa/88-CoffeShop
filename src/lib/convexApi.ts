import { anyApi } from 'convex/server';

/**
 * Bridge ke fungsi Convex backend.
 * Saat `npx convex dev` selesai dijalankan, Anda juga dapat menggantinya dengan
 * `import { api } from '../../convex/_generated/api'`.
 */
export const api = anyApi;
