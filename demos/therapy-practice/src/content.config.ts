// Content is read through TinaCMS (src/lib/data.ts), not Astro's content
// layer. Declaring the JSON folder only stops Astro from guessing it's a
// Markdown collection and warning about it.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

const site = defineCollection({
  loader: glob({ pattern: '**/*.json', base: 'src/content/site' }),
});

export const collections = { site };
