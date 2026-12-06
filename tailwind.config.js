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
        parchment: {
          50: '#faf7f2',
          100: '#f4ede2',
          200: '#e8dcce',
          300: '#d7c4af',
          800: '#3e3427',
          900: '#2b2319',
        },
        sacred: {
          50: '#fdf8f6',
          100: '#f2e8e5',
          600: '#a34832',
          700: '#843725',
          800: '#6d2e1f',
        }
      },
      fontFamily: {
        // 思源宋体可能加载不到（见 index.html），后面依次是本机装的同款字体、苹果和 Windows 的宋体
        serif: ['"Noto Serif SC"', '"Noto Serif CJK SC"', '"Source Han Serif SC"', '"Songti SC"', '"STSong"', 'Georgia', '"SimSun"', 'serif'],
        sans: ['"PingFang SC"', '"Inter"', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
