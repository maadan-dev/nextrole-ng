/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'brand': {
          50: '#F5F8FF',
          100: '#EFF4FF',
          200: '#D1E0FF',
          300: '#B2CCFF',
          400: '#84ADFF',
          500: '#4482FF',
          600: '#1570EF',
          700: '#175CD3',
          800: '#1849A9',
          900: '#101828',
          950: '#0C111D',
        },
        'emerald': {
          50: '#ECFDF3',
          500: '#12B76A',
          600: '#039855',
          700: '#027A48',
        },
        'sapphire': {
          50: '#F0F9FF',
          500: '#0086C9',
          900: '#0C111D',
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      fontFamily: {
        'sans': ['Inter', 'Public Sans', 'sans-serif'],
        'display': ['Public Sans', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    },
  },
  plugins: [],
}
