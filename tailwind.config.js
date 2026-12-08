/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        tw: {
          up: '#dc2626',
          'up-soft': '#fef2f2',
          down: '#059669',
          'down-soft': '#ecfdf5',
        },
      },
    },
  },
  plugins: [],
};
