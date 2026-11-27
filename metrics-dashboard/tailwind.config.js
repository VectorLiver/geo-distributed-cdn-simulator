/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'bg-base': '#0A0A0B',
        'surface': '#131316',
        'surface-raised': '#1C1C20',
        'border-subtle': '#232327',
        'accent': '#7C5CFC',
        'signal-hit': '#34D399',
        'signal-miss': '#FBBF24',
        'signal-critical': '#F87171',
        'text-primary': '#F5F5F7',
        'text-muted': '#8B8B92',
      },
      fontFamily: {
        'sans': ['Inter', 'sans-serif'],
        'mono': ['JetBrains Mono', 'monospace'],
      }
    },
  },
  plugins: [],
}
