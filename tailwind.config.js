/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0b0b0a',
        coal: '#151514',
        paper: '#ecebe6',
        mute: '#8a8a82',
        signal: 'rgb(var(--signal-rgb) / <alpha-value>)',
      },
      fontFamily: {
        // type system, after the Awwwards portfolios it was picked from:
        // General Sans (alaa.works), EB Garamond (kenyzachelin.com), DM Mono (hfstd.com)
        sans: ['"General Sans"', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'monospace'],
        serif: ['"EB Garamond"', 'Georgia', 'serif'],
        // older names kept so existing classes pick up the new faces
        suisse: ['"General Sans"', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        times: ['"EB Garamond"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
