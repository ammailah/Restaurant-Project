import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        sand: { DEFAULT: '#EFE5D4', deep: '#E4D3B8', light: '#F6EFE2' },
        sea: { DEFAULT: '#0F3A52', deep: '#092A3D', soft: '#2C5D77' },
        foam: '#FAF6EE',
        coral: { DEFAULT: '#DD5533', soft: '#E97B5B' },
        ink: '#1B2A32',
        night: { DEFAULT: '#071426', soft: '#0D2138', glow: '#8FB8D9' },
      },
      fontFamily: {
        display: ['"Fraunces Variable"', 'Georgia', 'serif'],
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        tightest: '-0.045em',
      },
    },
  },
  plugins: [],
}

export default config
