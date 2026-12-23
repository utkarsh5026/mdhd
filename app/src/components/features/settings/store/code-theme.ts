/**
 * Code palettes on offer when exporting a snippet as an image.
 *
 * Code on the page has no picker: it follows the app's Day/Night mode, whose
 * palettes are the first group here (a `ThemeMode` is a valid {@link ThemeKey}).
 */
export const codeThemes = {
  MDHD: {
    day: { name: 'Day' },
    night: { name: 'Night' },
  },
  'Dark Themes': {
    vscDarkPlus: { name: 'VS Code Dark+' },
    oneDark: { name: 'One Dark' },
    atomDark: { name: 'Atom Dark' },
    dracula: { name: 'Dracula' },
    githubDark: { name: 'GitHub Dark' },
    nord: { name: 'Nord' },
    monokai: { name: 'Monokai' },
    tokyoNight: { name: 'Tokyo Night' },
    gruvboxDark: { name: 'Gruvbox Dark' },
    solarizedDark: { name: 'Solarized Dark' },
    catppuccinMocha: { name: 'Catppuccin Mocha' },
  },
  'Light Themes': {
    vs: { name: 'Visual Studio' },
    oneLight: { name: 'One Light' },
    ghcolors: { name: 'GitHub' },
    prism: { name: 'Prism' },
    solarizedLight: { name: 'Solarized Light' },
    gruvboxLight: { name: 'Gruvbox Light' },
    catppuccinLatte: { name: 'Catppuccin Latte' },
  },
} as const;

/** Union of every valid code-theme identifier across all categories. */
export type ThemeKey = {
  [K in keyof typeof codeThemes]: keyof (typeof codeThemes)[K];
}[keyof typeof codeThemes];
