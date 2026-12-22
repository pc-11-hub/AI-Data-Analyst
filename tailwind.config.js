/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4fa',
          100: '#dce7f5',
          200: '#c0d4ed',
          300: '#94b6e3',
          400: '#6190d6',
          500: '#3d6dc7',
          600: '#2d55ac',
          700: '#26448b',
          800: '#223b71',
          900: '#1e3257',
          950: '#131f3a',
        },
        accent: {
          50: '#f5f1fe',
          100: '#ece5fd',
          200: '#d9cffb',
          300: '#bcaef8',
          400: '#9985f3',
          500: '#7c5cec',
          600: '#6b3fe0',
          700: '#5b30c5',
          800: '#4b2a9f',
          900: '#3f277e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      keyframes: {
        'fade-in': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'slide-up': { '0%': { opacity: '0', transform: 'translateY(24px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        shimmer: { '0%': { backgroundPosition: '-600px 0' }, '100%': { backgroundPosition: '600px 0' } },
        bounceSlow: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
      },
      animation: {
        'fade-in': 'fade-in 0.4s ease-out both',
        'slide-up': 'slide-up 0.5s cubic-bezier(0.22,1,0.36,1) both',
        shimmer: 'shimmer 1.8s linear infinite',
        bounceSlow: 'bounceSlow 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
