// ─────────────────────────────────────────────────────────────
//  EDIT THIS FILE TO MAKE THE SITE YOURS.
//  Every word and link on the site comes from here.
// ─────────────────────────────────────────────────────────────

export const site = {
  name: 'Hongbo Fang',
  firstName: 'Hongbo',
  lastName: 'Fang',
  initials: 'HF',
  affiliation: 'CS @ UT Austin',
  metaDescription:
    'Hongbo Fang — undergraduate computer science student at UT Austin interested in computer vision, embodied AI, and how machines can understand the physical world.',

  nav: [
    { id: 'about', label: 'whoami', href: '#about' },
    { id: 'research', label: 'research', href: '#research' },
    { id: 'projects', label: 'projects', href: '#projects' },
    { id: 'music', label: 'music', href: '#music' },
    { id: 'connect', label: 'connect', href: '#connect' },
  ],

  hero: {
    // Used in the whoami section.
    firstName: 'Hongbo',
    lastName: 'Fang',
    affiliation: 'CS @ UT Austin',
  },

  about: {
    eyebrow: 'whoami',
    statement:
      'I am an undergraduate computer science student at UT Austin interested in computer vision, embodied AI, and how machines can understand the physical world.',
  },

  research: {
    kicker: 'research',
    entries: [
      {
        id: 'utcv',
        title: 'UT Austin Computer Vision Group',
        lead: 'My current research is on learning view-invariant representations for egocentric and exocentric videos.',
      },
      {
        id: 'vlm',
        title: 'VLM Research Lab',
        lead: 'Previously, I worked on sign language recognition in the VLM Research Lab.',
      },
    ],
  },

  projects: {
    eyebrow: 'projects',
    title: 'Projects',
    items: [
      {
        id: 'phi',
        name: 'Phi',
        mark: 'φ',
        repo: 'https://github.com/jamesfang87/Phi-Programming-Lang',
        description:
          'Phi is a modern programming language inspired by Hylo and Rust, built around mutable value semantics.',
      },
      {
        id: 'nanojax',
        name: 'NanoJAX',
        repo: 'https://github.com/jamesfang87/NanoJAX',
        description:
          'NanoJAX is a lightweight autodiff library, plus tensors, neural networks, optimizers, and dataset loaders.',
      },
      {
        id: 'placard',
        name: 'Placard',
        repo: 'https://github.com/jamesfang87/placard',
        description:
          'Placard is an open-source art museum trading card game. You can photograph works in the room to mint Field Capture cards, open daily Archive packs, complete themed collections, and trade with friends.',
        artworks: [
          { src: './art/the-kiss.jpg', frame: 'gold' },
          { src: './art/starry-night.jpg', frame: 'walnut' },
          { src: './art/girl-pearl.jpg', frame: 'ebony' },
          { src: './art/great-wave.jpg', frame: 'lacquer' },
          { src: './art/birth-of-venus.jpg', frame: 'ivory' },
          { src: './art/mona-lisa.jpg', frame: 'silver' },
        ],
      },
    ],
  },

  music: {
    eyebrow: 'music',
    title: 'Music',
    scribble: 'now playing',
    videoId: 'Bi4JdVadD9E',
    videoUrl: 'https://www.youtube.com/watch?v=Bi4JdVadD9E',
    videoTitle: 'Ysaye Sonata for Solo Violin No. 2 (“Obsession”)',
    work: 'Ysaÿe: Sonata for Solo Violin No. 2',
    nickname: '(“Obsession”)',
  },

  connect: {
    eyebrow: 'Connect',
    title: 'Find me',
    titleItalic: 'online.',
    intro: 'The best places to find my work and reach me.',
    links: [
      {
        label: 'LinkedIn',
        handle: 'in/james-fang-aa31b2285',
        href: 'https://www.linkedin.com/in/james-fang-aa31b2285/',
        note: 'Connect professionally',
      },
      {
        label: 'GitHub',
        handle: 'jamesfang87',
        href: 'https://github.com/jamesfang87',
        note: 'Code & experiments',
      },
      {
        label: 'Email',
        handle: 'hfang [at] cs [dot] utexas [dot] edu',
        href: 'mailto:hfang@cs.utexas.edu',
        note: 'Say hello',
      },
    ],
  },
};
