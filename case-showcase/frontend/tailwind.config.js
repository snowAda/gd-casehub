/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#1a365d',
        secondary: '#2563eb',
        accent: '#f97316',
        background: '#f8fafc',
        card: '#ffffff',
        text: '#1e293b',
        'text-secondary': '#64748b',
        border: '#e2e8f0',
      },
      fontFamily: {
        inter: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}