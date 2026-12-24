/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './dashboard.html',
    './popup.html',
    './sandbox.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: '#FFFFFF',
          100: '#F6F9F8',
          200: '#ECF2F0',
          300: '#DCE6E2',
          400: '#C0D0C9',
        },
        maroon: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#047857',
          700: '#065F46',
          800: '#064E3B',
          900: '#053B2D',
        },
        saffron: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#D97706',
          600: '#B45309',
          700: '#92400E',
        },
        sandal: {
          500: '#64748B',
          600: '#475569',
          700: '#334155',
          900: '#0F172A',
        },
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Inter',
          'Segoe UI',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(6, 78, 59, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.03)',
        soft: '0 4px 16px -4px rgba(6, 78, 59, 0.16), 0 2px 6px -2px rgba(15, 23, 42, 0.05)',
        pop: '0 12px 32px -8px rgba(5, 59, 45, 0.24), 0 4px 10px -2px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
