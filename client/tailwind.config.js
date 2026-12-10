/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#fff7ed', 100: '#ffedd5', 200: '#fed7aa', 500: '#f97316', 600: '#ea580c', 700: '#c2410c', 900: '#431407' },
        ink: { 900: '#0f172a' },
        night: { 600: '#1c4352', 700: '#163746', 800: '#0f2a36', 900: '#091c25' },
        mint: { 400: '#2dd4bf', 500: '#14b8a6' },
      },
      fontFamily: { sans: ['"Plus Jakarta Sans Variable"', 'Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 8px 30px -12px rgba(9,28,37,.25)' },
      keyframes: {
        marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
        rise: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'none' } },
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(14px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        marquee: 'marquee 30s linear infinite',
        rise: 'rise .35s ease-out both',
        'fade-up': 'fadeUp 620ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
