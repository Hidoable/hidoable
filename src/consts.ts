// Single place to edit site content. Replace the placeholders.

export const SITE = {
  name: 'Doable',
  title: 'Doable — Websites & Mobile Apps',
  description:
    'Indie software studio building websites and mobile apps quickly, without the agency price tag or endless meetings. Got an idea? Let’s make it doable.',
  email: 'hello@hidoable.com',
  // The Web3Forms access key is not stored here: set PUBLIC_WEB3FORMS_KEY in
  // .env (see .env.example and astro.config.mjs).
};

export const NAV = [
  { href: '#services', label: 'What we do' },
  { href: '#process', label: 'How we work' },
  { href: '#offer', label: 'Founding offer' },
  { href: '#pricing', label: 'Pricing' },
  { href: '/about', label: 'About' },
  { href: '#contact', label: 'Contact' },
];

// About page (/about). PLACEHOLDER copy: the lorem ipsum below is a stand-in
// until the real bios, Q&A and photos arrive.
export const ABOUT = {
  title: 'About us — Doable',
  description:
    'Meet the people behind Doable, the indie software studio building websites and mobile apps.',
  eyebrow: 'About us',
  heading: 'The people behind Doable',
  intro:
    'We’re builders who love turning an idea into something real. No stage of development is daunting. Whether you only have a sketch or a full app or website that needs a revamp, we get it done. We bring years of front-end craft, back-end architecture and project planning to every project. We like to ask the big questions first, then sweat the details until it just works.',
  teamEyebrow: 'Our people',
  teamHeading: 'Meet the team',
  ctaEyebrow: 'Work with us',
  ctaHeading: 'Ready to make your idea doable?',
};

// One profile per person, shown as alternating rows on /about, in this order
// (the founder first). `photo` names an image in src/assets/team/ without its
// extension (e.g. 'kala' for kala.jpg); until that file exists, a stand-in
// with the person's initials is shown. Photos are cropped to 4:5 around the
// center; set `photoPosition` (a CSS object-position, e.g. 'center 25%') to
// move the crop. Leave `linkedin` empty to hide the icon.
export type TeamMember = {
  name: string;
  role: string;
  photo: string;
  photoAlt: string;
  photoPosition?: string;
  linkedin: string;
  skills: string[];
  education: string[];
  certifications: string[];
  bio: string[];
  qa: { q: string; a: string }[];
};

const LOREM_BIO = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere erat a ante venenatis dapibus, posuere velit aliquet. Donec ullamcorper nulla non metus auctor fringilla.',
  'Cras mattis consectetur purus sit amet fermentum. Maecenas faucibus mollis interdum. Vestibulum id ligula porta felis euismod semper, nullam quis risus eget urna mollis ornare vel eu leo.',
];


export const TEAM: TeamMember[] = [
  {
    name: 'Kala Severe',
    role: 'Founder and CEO',
    photo: 'kala',
    photoAlt: 'Kala Severe, smiling, in a black top',
    photoPosition: 'center 25%', // tall photo: keep her hair clear of the tape
    linkedin: 'https://www.linkedin.com/in/kala-severe-970a3b31/',
    skills: ['Front-end development', 'React.js', 'Project management', 'Product management'],
    education: [
      'Teachers College, Columbia University: MA in Education Policy and Social Analysis (2011)',
      'Tufts University: BA in English Literature and Biological Sciences (2009)',
    ],
    certifications: [
      'UC San Diego Extended Studies: Project Management Boot Camp Certificate (2024)',
      'DigitalCrafts: Full Stack Immersive Program (2017)',
    ],
    bio: [
      'Kala is a builder and dreamer driven to create the next iconic, accessible experience capable of captivating minds for generations. A strong ethical mindset drives her actions, both in the workplace and outside. With more than 8 years of web development experience, she always strives for growth and never stops learning.',
    ],
    qa: [
      {
        q: 'What’s the first thing you ask when someone brings you an idea?',
        a: '“Why are you building this?” A strong purpose drives momentum and mitigates confusion during development. I take pride in creating organized workflows for getting work done as efficiently as possible without ever sacrificing quality. However, all that effort could go to waste if the purpose is cloudy and needs fine tuning along the way, so it’s super helpful to know the why before we jump into the how.',
      },
      {
        q: 'What part of a project do you enjoy most?',
        a: 'The beginning. I like brainstorming the big ideas, the vision, the purpose, and more, along with the nitty gritty details. It’s like being given a huge puzzle to solve. I enjoy putting all the pieces together in a project to create the complete picture, the complete plan. Can’t get to the end of a journey without a good map.',
      },
      {
        q: 'What do you do when you’re not building things?',
        a: 'Snuggling with my cat Jujubi watching horror movies. I stay active through yoga, spinning, and long walks through the city. Attending EDM (electronic dance music) festivals is one of my top hobbies, along with writing fiction and playing video games like the Resident Evil and Final Fantasy series, Baldur’s Gate III, and Fortnite. I also like crafting, traveling, and lounging at the beach.',
      },
    ],
  },
  {
    name: 'Carl Severe',
    role: 'CTO',
    photo: 'carl',
    photoAlt: 'Carl Severe, smiling in glasses and a dark jacket',
    linkedin: 'https://www.linkedin.com/in/carl-s-severe-384961129/',
    skills: ['Back-end development', 'Full-stack development', 'Node.js', 'Software architecture'],
    education: ['Brandeis University: BA in Chemistry, minor in Computer Science (2011–2016)'],
    certifications: ['DigitalCrafts: Full Stack Web Development (2017)'],
    bio: LOREM_BIO,
    qa: [
      {
        q: 'What’s the first thing you ask when someone brings you an idea?',
        a: '“Who’s your target audience?” Before writing a line of code, I want the client and me to be aligned on who we’re really building for and how well we understand them: what they need, and how the software can meet those needs. That’s the first of many steps toward building something genuinely useful.',
      },
      {
        q: 'What part of a project do you enjoy most?',
        a: 'The moment the systems I’ve built start meshing with one another. There’s a point where the pieces stop being separate parts and start working harmoniously as one, and that you can hand someone something that just works. It’s a feeling that isn’t limited to building software.',
      },
      {
        q: 'What do you do when you’re not building things?',
        a: 'Building different things. I’m usually tinkering on a game in Godot, sculpting in Blender, sketching in Procreate, or making music in Mixcraft. Even as a kid, I loved seeing different kinds of creativity come together to make something whole. I’m also deep into games like Noita, Hollow Knight: Silksong, The Legend of Zelda: Majora’s Mask, and Splatoon 3. Chatting it up with my wife, working out, and playing with our pets round out the day.',
      },
    ],
  },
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

// Founding clients offer: the first ten projects get 20% off. Update
// `spotsTaken` by hand whenever a spot is claimed (signed agreement + deposit).
// The offer hides itself once all spots are taken or after `endsOn` (see
// src/lib/offer.ts), both at build time and in the browser.
export const OFFER = {
  spotsTotal: 10,
  spotsTaken: 2,
  discount: 20,
  endsOn: '2027-01-31', // last day of the offer (inclusive), YYYY-MM-DD
  endsOnLabel: 'January 31, 2027',
  eyebrow: 'Founding clients',
  heading: 'Be one of our first ten',
  text: 'We’re new, and we’d love to build our portfolio with you. Our first ten projects get 20% off the final price.',
  cta: 'Claim a spot',
  finePrint: [
    'Offer ends January 31, 2027, or when all ten spots are claimed, whichever comes first.',
    'A spot is claimed with a signed agreement and deposit.',
    '20% off the final price of template and custom builds. Ongoing maintenance isn’t included.',
    'Hosting and domain fees aren’t included in the discount.',
  ],
  // Shown instead once the offer has ended.
  closed: {
    heading: 'Thanks for joining us early',
    text: 'Our founding offer has ended. Got an idea? We’d still love to hear it.',
    cta: 'Start a project',
  },
};

// Contact form choices. Each field's `name` is the label Web3Forms prints in
// the enquiry email, so keep it readable. Project types match SERVICES, and
// budgets line up with the PRICING ranges.
export const CONTACT = {
  project: {
    name: 'Project type',
    label: 'What do you want to build?',
    placeholder: 'Choose one',
    options: ['Website', 'Blog', 'Web app', 'Mobile app', 'Not sure yet'],
  },
  path: {
    name: 'Template or custom',
    label: 'Template or custom?',
    options: ['Template (fast)', 'Custom', 'Not sure yet'],
  },
  budget: {
    name: 'Budget',
    label: 'Budget',
    placeholder: 'Choose a range',
    options: ['Under $1,000', '$1,000–$5,000', '$5,000–$10,000', '$10,000+', 'Not sure yet'],
  },
  founding: {
    name: 'Founding spot',
    label: `I’m interested in a founding spot (${OFFER.discount}% off)`,
    value: 'Yes',
  },
};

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
    text: 'Keep us on to look after it, or, for websites and blogs, take our 30-minute training ($50, one time) and update it yourself.',
  },
];

// Pricing menu. Prices in whole US dollars. Template prices are "from",
// custom prices are a typical range; the founding discount (OFFER) is applied
// on top while the offer is open (see PricingMenu.astro). `each` is a per-unit
// price (extra pages); `note` is a short line shown under the name.
export type PriceLine = {
  name: string;
  from?: number;
  min?: number;
  max?: number;
  each?: number;
  note?: string;
};

export const PRICING = {
  eyebrow: 'Pricing',
  heading: 'What it costs',
  templates: {
    title: 'Templates',
    time: 'About 1–2 weeks',
    items: [
      { name: 'Website', from: 500 },
      { name: 'Blog', from: 800 },
      { name: 'Web app', from: 3500 },
      { name: 'Mobile app', from: 5000 },
    ] as PriceLine[],
    // Template websites and blogs include 5 pages; these are for more.
    extraPages: {
      title: 'Extra pages',
      items: [
        { name: 'New page', each: 100 },
        { name: 'Page that reuses one of your layouts', each: 60 },
      ] as PriceLine[],
    },
  },
  custom: {
    title: 'Custom',
    time: 'Usually 4–8 weeks',
    items: [
      { name: 'Website', min: 1500, max: 5000 },
      {
        name: 'Website revamp',
        min: 800,
        max: 2500,
        note: 'A fresh design for your Squarespace, Wix or similar site, in about 2–4 weeks.',
      },
      { name: 'Blog', min: 2000, max: 5000 },
      { name: 'Web app', min: 6000, max: 20000 },
      { name: 'Mobile app', min: 8000, max: 25000 },
    ] as PriceLine[],
  },
  care: {
    title: 'Care plans',
    time: 'Optional, after launch',
    plans: [
      {
        name: 'Websites & blogs',
        price: 39,
        text: 'Updates, backups, uptime and security checks, and up to 30 minutes of small edits a month.',
      },
      {
        name: 'Web & mobile apps',
        price: 99,
        text: 'Dependency and OS updates, App Store and Google Play compliance updates, monitoring, and up to 1 hour of fixes a month.',
      },
    ],
    diy: {
      name: '30-minute CMS training',
      price: 50,
      unit: 'one time',
      text: 'Prefer to do it yourself? Every website and blog comes with an easy editor, and a one-time 30-minute training shows you how to use it.',
    },
  },
  foundingCustomNote: `Founding clients get ${OFFER.discount}% off custom builds too.`,
  notes: [
    'Template builds include up to 5 pages (or core screens) and 2 rounds of revisions.',
    'Pages added after the quote are priced the same per page and confirmed in writing first.',
    'Prices assume you provide the final text. Writing it for you is quoted separately.',
    'Your final price is confirmed in a written quote after our first call.',
    'Work beyond a care plan’s included time is billed separately.',
    'Prices don’t include hosting, domain or app store fees (Apple charges $99/year for a developer account, Google Play a one-time $25).',
    'A website revamp stays on your current platform, and its plan fees stay with you.',
  ],
};
