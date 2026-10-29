/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class', // We will use dark mode as requested for the premium look
  content: [
    "./components/**/*.{js,vue,ts}",
    "./layouts/**/*.vue",
    "./pages/**/*.vue",
    "./plugins/**/*.{js,ts}",
    "./app.vue",
    "./error.vue",
  ],
  theme: {
    extend: {
      colors: {
        // Vibrant accent colors for the premium UI
        accent: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6', // Primary Glowing Accent (Teal/Mint)
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
        surface: {
          dark: '#1e1e24',
          darker: '#121214',
          glass: 'rgba(30, 30, 36, 0.7)'
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'], // Modern typography
      }
    },
  },
  plugins: [],
}
