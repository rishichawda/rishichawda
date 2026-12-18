// Fonts and colors shared by the SVG renderers. Dark values come from the design
// mock-up; light values swap background and foreground and darken the accent so
// it stays legible on white.
export const FONT_SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
export const FONT_MONO = 'ui-monospace, Menlo, Consolas, monospace';

// The width GitHub gives a profile README on a wide screen. Every block is this wide, so
// the images fill the column the way a code block does; narrower screens scale them down.
export const PAGE_WIDTH = 838;

export const THEMES = {
  dark: {
    surface: '#1E222A',
    rule: '#2B2F36',
    ring: '#3A3F47',
    chip: '#2B2F36',
    heading: '#E6E6E1',
    body: '#C9C9C2',
    muted: '#9A9A93',
    accent: '#4ADE80',
  },
  light: {
    surface: '#F3F4F6',
    rule: '#D8DADF',
    ring: '#C9CDD3',
    chip: '#E6E8EC',
    heading: '#1B1B18',
    body: '#3F3F3A',
    muted: '#5F5F58',
    accent: '#15803D',
  },
};

export const APERTURE = { blade: '#E8A33D', bladeShade: '#C9822A' };
