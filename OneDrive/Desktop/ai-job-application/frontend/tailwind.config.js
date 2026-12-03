/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        jobly: {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
        },
        lavender: '#f3efff',
      },
      boxShadow: {
        glow: '0 10px 30px rgba(124, 58, 237, 0.25)',
        card: '0 4px 14px rgba(76, 29, 149, 0.08)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      backgroundImage: {
        'jobly-gradient': 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 45%, #5b21b6 100%)',
        'jobly-soft': 'linear-gradient(180deg, #f6f2ff 0%, #f3efff 45%, #f7f5ff 100%)',
      },
    },
  },
  corePlugins: {
    preflight: false,
  },
  plugins: [],
};
