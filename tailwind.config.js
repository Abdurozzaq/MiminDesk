/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ["./src/**/*.{html,js,ejs}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ['Share Tech Mono', 'monospace', 'Courier New'],
        sans: ['Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
