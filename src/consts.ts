// Single place to edit site content. Replace the placeholders.

export const SITE = {
  name: 'Doable',
  title: 'Doable — Websites & Mobile Apps',
  description:
    'Indie software studio building websites and mobile apps quickly, without the agency price tag or endless meetings. Got an idea? Let’s make it doable.',
  email: 'hello@hidoable.com',
  // Get a free key at https://web3forms.com and paste it here (it is safe to expose).
  web3formsKey: 'YOUR_WEB3FORMS_ACCESS_KEY',
};

export const NAV = [
  { href: '#services', label: 'What we do' },
  { href: '#process', label: 'How we work' },
  { href: '#work', label: 'Our projects' },
  { href: '#contact', label: 'Contact' },
];

// What we build, and what each one looks like for personal and business clients.
// `explainer` adds a "?" toggle next to the title.
export type Service = {
  title: string;
  text: string;
  personal: string;
  business: string;
  explainer?: { label: string; text: string };
};

export const SERVICES: Service[] = [
  {
    title: 'Websites',
    text: 'A fast, good-looking home on the web that people can find and enjoy reading.',
    personal: 'A portfolio, résumé or a page for your project.',
    business: 'Landing pages and marketing sites that bring in customers.',
  },
  {
    title: 'Blogs',
    text: 'A place to publish your writing that you can easily update yourself.',
    personal: 'Share your writing, travels or a hobby.',
    business: 'News, guides and updates that help customers find you.',
  },
  {
    title: 'Web apps',
    text: 'Something people log into and use, right in their browser.',
    personal: 'The tool, tracker or side project you keep thinking about.',
    business: 'A customer portal for bookings, payments and accounts.',
    explainer: {
      label: "What's the difference between a website and a web app?",
      text: 'A website is something people visit and read. A web app is something they log into and use, like booking, paying or checking their account.',
    },
  },
  {
    title: 'Mobile apps',
    text: 'Focused apps for iOS and Android, from first prototype to store release.',
    personal: 'Your app idea, made real.',
    business: 'A customer portal in your customers’ pocket, or your own custom app idea.',
  },
];

// Shown under the services list.
export const SERVICES_NOTE =
  'We don’t currently build portals that handle patient or medical records.';

export const PROJECTS = [
  {
    title: 'Project one',
    tag: 'Website',
    text: 'One or two sentences on the problem, what you built, and the result.',
    href: '#',
  },
  {
    title: 'Project two',
    tag: 'Mobile app',
    text: 'One or two sentences on the problem, what you built, and the result.',
    href: '#',
  },
  {
    title: 'Project three',
    tag: 'Website',
    text: 'One or two sentences on the problem, what you built, and the result.',
    href: '#',
  },
];

// "What working with us looks like": a timeline. `when` is the friendly time
// cue; `paths` shows a choice (template vs custom); `note` is extra info.
export type ProcessStep = {
  when: string;
  title: string;
  text: string;
  paths?: { title: string; time: string; text: string }[];
  note?: { title: string; text: string };
};

export const PROCESS: ProcessStep[] = [
  {
    when: 'Day one',
    title: 'Let’s talk',
    text: 'It starts with a call, on the phone or over video. Tell us what you’re dreaming up, who it’s for and how you picture it.',
  },
  {
    when: 'The weeks after',
    title: 'The fun part',
    text: 'Pick the path that fits you.',
    paths: [
      {
        title: 'Need it fast? Start from a template.',
        time: 'About 1–2 weeks',
        text: 'We show you a few templates for your website, web app or mobile app, and tailor the one you like.',
      },
      {
        title: 'Something unique? Go custom.',
        time: 'Usually 4–8 weeks',
        text: 'We take the time to design and build it from scratch around your idea.',
      },
    ],
  },
  {
    when: 'Launch day',
    title: 'Go live!',
    text: 'We put it online and make sure everything works. Hosting and domain fees aren’t included. Pay the providers directly, or have us handle it; we’ll just need those fees before we go live.',
    note: {
      title: 'Building a mobile app?',
      text: 'Apps go through App Store and Google Play review, and we handle the submission for you. Review usually takes a few days.',
    },
  },
  {
    when: 'From then on',
    title: 'After launch, your call',
    text: 'Keep us on to look after it, or take our quick 30-minute training and update it yourself.',
  },
];
