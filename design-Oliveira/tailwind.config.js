
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          black: "#090909",
          orange: "#FF7900",
          dark: "#151515",
        },
      },
    },
  },
  plugins: [],
}

