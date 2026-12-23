// The nine colours of a tab group (tab.tokens.css, tokens-shared.css)
/** Each one's shades 30, 40, 50, 60 and 90. Gray is 40, 50, 55, 65 and 90. */
const SHADES = {
  blue: '7bb2ff 5a87fd 455fe7 3246b0 111524',
  purple: 'd490ff b864ee 9540c8 702e98 1a1220',
  cyan: '4cc4e1 10a4ca 0a809f 066077 011c23',
  orange: 'ff9565 f4682c cd4208 9c2c05 250e0b',
  yellow: 'f3a81e db820e b26100 854800 270f00',
  pink: 'f585d3 db54bf b32e9f 882078 1e111b',
  green: '4acca6 11ae84 008865 06674b 001e12',
  gray: '949297 67666a 515054 312f33 121114',
  red: 'ff8998 ed566e c52d4f 961e3d 211014',
};
export type Color = keyof typeof SHADES;
export const COLORS = Object.keys(SHADES) as Color[];

/** Its colour in both themes. */
export function paint(color: Color): string {
  const [light, , mid] = SHADES[color].split(' ');
  return `light-dark(#${mid}, #${light})`;
}
/** Its colour, under the pointer, the text on it, and all of it the other way round, for both themes. */
export function tint(color: Color): string {
  const [light, lit, mid, dark, ink] = SHADES[color].split(' ');
  return `--g: ${paint(color)}; --g-hover: light-dark(#${dark}, #${lit}); --g-text: light-dark(#fff, #${ink}); --g-invert: light-dark(#${light}, #${mid}); --g-invert-text: light-dark(#${ink}, #fff)`;
}
