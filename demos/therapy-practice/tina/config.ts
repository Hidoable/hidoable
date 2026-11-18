import { defineConfig } from 'tinacms';

// The live demo saves edits to the demo-content branch, never main, so
// client demos don't add commits to main. Netlify sets HEAD to the branch
// being built; TINA_BRANCH overrides it. Local editing (`npm run dev`)
// writes to the files on disk, whatever the branch.
const branch = process.env.TINA_BRANCH || process.env.HEAD || 'demo-content';

// Labels and help text are written for the practice owner, not for us:
// plain words, and a hint wherever a field could be confusing.
export default defineConfig({
  branch,
  // Only needed when editing the live site through TinaCloud.
  // Local editing (`npm run dev`) works without them.
  clientId: process.env.PUBLIC_TINA_CLIENT_ID ?? null,
  token: process.env.TINA_TOKEN ?? null,

  build: { outputFolder: 'admin', publicFolder: 'public' },
  media: { tina: { mediaRoot: 'uploads', publicFolder: 'public' } },

  schema: {
    collections: [
      {
        name: 'site',
        label: 'Website',
        path: 'src/content/site',
        format: 'json',
        // One page, one form: the owner can't accidentally create or
        // delete pages, only change what's on this one.
        ui: {
          allowedActions: { create: false, delete: false },
          router: () => '/',
        },
        fields: [
          {
            type: 'object',
            name: 'practice',
            label: 'Practice details',
            description: 'Shown in the header, the contact section and the footer.',
            fields: [
              { type: 'string', name: 'name', label: 'Practice name', required: true },
              { type: 'string', name: 'clinician', label: 'Your name and credentials', description: 'For example: Dr. Jane Rivera, PsyD' },
              { type: 'string', name: 'phone', label: 'Phone number' },
              { type: 'string', name: 'email', label: 'Email address' },
              { type: 'string', name: 'address', label: 'Office address', ui: { component: 'textarea' } },
              { type: 'string', name: 'hours', label: 'Office hours', description: 'For example: Mon–Thu, 9am–6pm' },
            ],
          },
          {
            type: 'object',
            name: 'hero',
            label: 'Top of the page',
            fields: [
              { type: 'string', name: 'headline', label: 'Headline', required: true },
              { type: 'string', name: 'intro', label: 'Short introduction', ui: { component: 'textarea' } },
              { type: 'image', name: 'photo', label: 'Photo' },
              { type: 'string', name: 'photoAlt', label: 'Photo description', description: 'Describe the photo in a few words for visitors who use screen readers.' },
              { type: 'string', name: 'buttonLabel', label: 'Button text', description: 'The button scrolls down to the contact form.' },
            ],
          },
          {
            type: 'object',
            name: 'about',
            label: 'About',
            fields: [
              { type: 'string', name: 'heading', label: 'Heading' },
              { type: 'rich-text', name: 'body', label: 'Text' },
            ],
          },
          {
            type: 'object',
            name: 'services',
            label: 'Services',
            fields: [
              { type: 'string', name: 'heading', label: 'Heading' },
              {
                type: 'object',
                name: 'items',
                label: 'Services offered',
                list: true,
                ui: {
                  itemProps: (item: { title?: string }) => ({ label: item?.title || 'New service' }),
                  defaultItem: { title: 'New service', description: '' },
                },
                fields: [
                  { type: 'string', name: 'title', label: 'Service' },
                  { type: 'string', name: 'description', label: 'Short description', ui: { component: 'textarea' } },
                ],
              },
            ],
          },
          {
            type: 'object',
            name: 'fees',
            label: 'Fees and insurance',
            fields: [
              { type: 'string', name: 'heading', label: 'Heading' },
              { type: 'rich-text', name: 'body', label: 'Text' },
            ],
          },
          {
            type: 'object',
            name: 'contact',
            label: 'Contact',
            fields: [
              { type: 'string', name: 'heading', label: 'Heading' },
              { type: 'string', name: 'intro', label: 'Introduction', ui: { component: 'textarea' } },
              {
                type: 'string',
                name: 'privacyNote',
                label: 'Privacy note',
                description: 'Reminds visitors not to share health details in the form.',
                ui: { component: 'textarea' },
              },
              {
                type: 'string',
                name: 'crisisNote',
                label: 'Crisis note',
                description: 'Shown above the form. Keep a crisis line here.',
                ui: { component: 'textarea' },
              },
            ],
          },
        ],
      },
    ],
  },
});
