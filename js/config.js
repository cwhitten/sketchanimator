// Logical drawing resolution (4:3 suits tablets, the main target for kids).
export const W = 1024;
export const H = 768;

export function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

const ADJ = ['Happy', 'Silly', 'Bouncy', 'Sparkly', 'Speedy', 'Sleepy', 'Giggly', 'Brave',
  'Fuzzy', 'Jumpy', 'Wiggly', 'Super', 'Tiny', 'Giant', 'Magic', 'Zippy', 'Dizzy', 'Groovy'];
const NOUN = ['Dragon', 'Rocket', 'Puppy', 'Kitten', 'Robot', 'Dinosaur', 'Unicorn', 'Monster',
  'Banana', 'Penguin', 'Octopus', 'Wizard', 'Pirate', 'Bunny', 'Comet', 'Turtle', 'Taco', 'Alien'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const randomName = () => `${pick(ADJ)} ${pick(NOUN)}`;

export function newProject() {
  const now = Date.now();
  return {
    id: uid(),
    name: randomName(),
    createdAt: now,
    updatedAt: now,
    fps: 8,
    frames: [uid()],      // ordered frame ids; pixels live in the "frames" store
    bgId: uid(),          // id of the hand-drawn background layer
    bg: { preset: 'white' },
    bgPhoto: null,        // Blob when preset === 'photo'
    onion: true,
    thumb: null,          // small JPEG data URL for the home screen
  };
}
