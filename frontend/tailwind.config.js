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
        tremor: {
          darkest: '#06080D',
          bg: '#080C14',
          surface: '#0D1320',
          card: '#121A2C',
          elevated: '#172239',
          border: 'rgba(255, 255, 255, 0.08)',
          borderHover: 'rgba(56, 189, 248, 0.25)',
          gold: '#E0A82E',
          goldMuted: '#926A18',
          copper: '#D97706',
          cyan: '#38BDF8',
          blue: '#0284C7',
          accent: '#2563EB',
          amber: '#F59E0B',
          red: '#F43F5E',
          garnet: '#BE123C',
          emerald: '#10B981',
          amethyst: '#A855F7',
          muted: '#64748B',
          subtle: '#94A3B8',
          text: '#F8FAFC',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
      backgroundImage: {
        'radial-grid': 'radial-gradient(circle, rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
        'metal-bevel': 'linear-gradient(180deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0) 100%)',
        'aurora-glow': 'radial-gradient(ellipse at 50% 0%, rgba(56, 189, 248, 0.08) 0%, transparent 70%)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ping-slow': 'ping 2.5s cubic-bezier(0, 0, 0.2, 1) infinite',
      }
    },
  },
  plugins: [],
}
