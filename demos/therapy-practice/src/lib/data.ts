import { requestWithMetadata } from '@tinacms/astro/data';
import client from '../../tina/__generated__/client';

// The whole landing page is one document, so the client edits one form.
export const getHome = () =>
  requestWithMetadata(client.queries.site({ relativePath: 'home.json' }), {
    priority: 'primary',
  });

export type Home = Awaited<ReturnType<typeof getHome>>['data']['site'];
