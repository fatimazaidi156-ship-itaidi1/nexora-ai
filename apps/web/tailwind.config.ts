import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f6ff',
          100: '#e8eaff',
          500: '#4f46e5',
          600: '#4338ca',
          900: '#1e1b4b',
        },
      },
    },
  },
  plugins: [],
};

export default config;
