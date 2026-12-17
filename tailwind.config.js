/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Noto Sans TC', 'Noto Sans Hebrew', 'system-ui', 'sans-serif'],
        hebrew: ['Noto Sans Hebrew', 'Frank Ruhl Libre', 'Arial Hebrew', 'Times New Roman', 'serif'],
        biblical: ['Frank Ruhl Libre', 'Noto Serif Hebrew', 'SBL Hebrew', 'Times New Roman', 'serif'],
      },
    },
  },
  plugins: [],
}
