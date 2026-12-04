/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        radar: {
          bg: '#0A0E17',
          card: '#111827',
          cardBorder: '#1F2937',
          subtle: '#374151',
          cyan: '#06B6D4',
          cyanHover: '#0891B2',
          neon: '#10B981',
          amber: '#F59E0B',
          coral: '#F43F5E',
          purple: '#8B5CF6',
          textMuted: '#9CA3AF',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Teko', 'Impact', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
