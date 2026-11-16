// Every region the visual editor can refresh while the client types.
import type { IslandRegistry } from '@tinacms/astro/experimental';
import type { QueryResult } from '@tinacms/astro/data';
import type { SiteQuery } from '../../tina/__generated__/types';
import HomeBody from '../components/HomeBody.astro';
import { getHome, type Home } from './data';

export const islands: IslandRegistry = {
  home: {
    fetch: () => getHome(),
    component: HomeBody,
    wrapper: { tag: 'div' },
    propsFromData: (data) => ({
      data: (data as QueryResult<SiteQuery>).data?.site as Home | undefined,
    }),
  },
};
