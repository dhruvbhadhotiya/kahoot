/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#46178F',
          dark: '#2D0E63',
          deeper: '#1E0845',
          light: '#6B3FBF',
          soft: '#EFE8FB',
        },
        ink: '#1F1235',
        muted: '#6B6480',
        canvas: '#F6F3FB',
        line: '#E4DDF2',
        answer: {
          red: '#E21B3C',
          blue: '#1368CE',
          yellow: '#D89E00',
          green: '#26890C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,18,53,0.04), 0 12px 32px -16px rgba(31,18,53,0.18)',
        lift: '0 18px 40px -20px rgba(70,23,143,0.45)',
        press: '0 3px 0 0 rgba(31,18,53,0.18)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pop: {
          '0%': { transform: 'scale(0.9)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        pop: 'pop 220ms ease-out both',
      },
    },
  },
  plugins: [],
};
