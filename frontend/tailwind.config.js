/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Colores cálidos principales
        primary: {
          50: '#fdeee8',
          100: '#fbdcd0',
          200: '#f7bfab',
          300: '#f0a48e',
          400: '#ea7a58',
          500: '#E4572E', // Naranja principal
          600: '#c94420',
          700: '#a8371a',
          800: '#872f18',
          900: '#6b2513',
        },
        // Marrones y tierra
        secondary: {
          50: '#faf8f5',
          100: '#f4f1ea',
          200: '#e6ddd0',
          300: '#d4c4a8',
          400: '#c4a882',
          500: '#8D6E63', // Marrón principal
          600: '#a0845c',
          700: '#8d6e53',
          800: '#735e44',
          900: '#5e4a37',
        },
        // Verdes para valores positivos
        success: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#2E865F', // Verde principal
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
        },
        // Rojos suaves para alertas
        danger: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#E57373', // Rojo suave
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
        },
        // Azules para información
        info: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        // Grises neutros
        neutral: {
          50: '#faf8f6',
          100: '#f3eeea',
          200: '#e9e3de',
          300: '#d6cec8',
          400: '#a59c96',
          500: '#766c67',
          600: '#5f5651',
          700: '#463e3a',
          800: '#292320',
          900: '#1c1816',
        }
      },
      fontFamily: {
        'sans': ['Inter', 'system-ui', 'sans-serif'],
        'mono': ['JetBrains Mono', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'bounce-gentle': 'bounceGentle 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        bounceGentle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        }
      },
      boxShadow: {
        'warm': '0 4px 20px rgba(255, 107, 53, 0.15)',
        'warm-lg': '0 10px 40px rgba(255, 107, 53, 0.2)',
        'card': '0 2px 12px rgba(0, 0, 0, 0.08)',
        'card-hover': '0 8px 30px rgba(0, 0, 0, 0.12)',
      },
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.5rem',
      }
    },
  },
  plugins: [],
}