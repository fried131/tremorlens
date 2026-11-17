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
          darkest: '#090C0B',
          bg: '#090C0B',
          surface: '#101412',
          card: '#151A17',
          elevated: '#1B221E',
          border: 'rgba(168, 230, 90, 0.12)',
          borderHover: 'rgba(215, 255, 82, 0.35)',
          lime: '#D7FF52',
          limeGlow: 'rgba(215, 255, 82, 0.15)',
          green: '#A8E65A',
          olive: '#364322',
          oliveMuted: '#242C1B',
          teal: '#00C6C8',
          cyan: '#38BDF8',
          blue: '#0284C7',
          amber: '#F59E0B',
          red: '#EF4444',
          rose: '#F43F5E',
          emerald: '#10B981',
          muted: '#6C756C',
          subtle: '#A1AAA1',
          text: '#F2F5EF',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
      backgroundImage: {
        'radial-grid': 'radial-gradient(circle, rgba(168, 230, 90, 0.04) 1px, transparent 1px)',
        'metal-bevel': 'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(255, 255, 255, 0) 100%)',
        'aurora-glow': 'radial-gradient(ellipse at 50% 0%, rgba(215, 255, 82, 0.06) 0%, transparent 70%)',
        'lime-gradient': 'linear-gradient(135deg, #D7FF52 0%, #A8E65A 100%)',
        'dark-gradient': 'linear-gradient(180deg, #101412 0%, #090C0B 100%)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ping-slow': 'ping 2.5s cubic-bezier(0, 0, 0.2, 1) infinite',
        'glow-pulse': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(215, 255, 82, 0.2)' },
          '100%': { boxShadow: '0 0 20px rgba(215, 255, 82, 0.45)' },
        }
      }
    },
  },
  plugins: [],
}
