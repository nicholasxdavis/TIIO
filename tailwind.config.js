/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        primary: '#e2742f',
        'primary-hover': '#f08545',
        'primary-dark': '#c9631f',
        secondary: '#d4611c',
      },
    },
  },
  plugins: [],
};
