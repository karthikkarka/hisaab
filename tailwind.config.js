/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        khata: {
          50: '#fdfbf7',
          100: '#f7f2ea',
          200: '#ede2d3',
          300: '#dfcdb6',
          400: '#cbb092',
          500: '#b89472',
          600: '#9e7a5b',
          700: '#7e6047',
          800: '#644d3b',
          900: '#4a3a2d',
        },
        primary: {
          DEFAULT: '#b45309', // Warm amber / brass
          dark: '#92400e',
          light: '#fef3c7',
        },
        credit: '#b91c1c', // Crimson debt
        payment: '#15803d', // Forest emerald paid
      },
      fontFamily: {
        display: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"SF Pro"',
          '"San Francisco"',
          'system-ui',
          'sans-serif',
        ],
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro"',
          '"San Francisco"',
          'system-ui',
          'sans-serif',
        ],
      }
    },
  },
  plugins: [],
}
