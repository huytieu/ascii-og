// An ASCII heart that beats: small, BIG, small, rest.
export const frames = [
  '        \n  __  __ \n /  \\/  \\\n \\      /\n  \\    / \n   \\  /  \n    \\/   ',
  ' _   _  \n( \\ / ) \n \\   /  \n  \\ /   \n   V    \n        \n        ',
  '        \n  __  __ \n /  \\/  \\\n \\      /\n  \\    / \n   \\  /  \n    \\/   ',
  '  ___ ___\n /   \\   \\\n(     v   )\n \\       /\n  \\     / \n   \\   /  \n    \\_/   ',
];
export function generate() { return frames; }
export default generate;
