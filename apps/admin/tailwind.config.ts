import type { Config } from 'tailwindcss';
import tailwindAnimate from 'tailwindcss-animate';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // ── Aurevia Brand & Neutrals ──────────────────────
        primary: {
          DEFAULT: '#0B2345',
          50: '#EAF0F7',
          100: '#C5D4E6',
          200: '#9DB6D3',
          300: '#7498C0',
          400: '#4C7AAD',
          500: '#245D9A',
          600: '#1A4A7D',
          700: '#123760',
          800: '#0B2345',
          900: '#061529',
        },
        accent: {
          DEFAULT: '#D4AF37',
          text: '#7A5C12', // WCAG AA accessible gold text on light surfaces
          50: '#FBF6E6',
          100: '#F5E9BF',
          200: '#EDDB95',
          300: '#E5CD6B',
          400: '#DCC041',
          500: '#D4AF37',
          600: '#B8952A',
          700: '#957A22',
          800: '#725E1A',
          900: '#4F4112',
        },
        ivory: {
          DEFAULT: '#F8F7F3',
          subtle: '#F2EFE8',
          border: '#E6E2D8',
        },
        surface: {
          dark: '#0A1628',
          DEFAULT: '#0E1D33',
          card: '#111D2E',
          elevated: '#162336',
          border: '#1E3050',
        },
        neutral: {
          50: '#F8F9FA',
          100: '#F1F3F5',
          200: '#E9ECEF',
          300: '#DEE2E6',
          400: '#CED4DA',
          500: '#ADB5BD',
          600: '#868E96',
          700: '#495057',
          800: '#343A40',
          900: '#212529',
        },

        // ── Semantic Status Palette ───────────────────────
        semantic: {
          successBg: 'var(--status-success-bg)',
          successBorder: 'var(--status-success-border)',
          successText: 'var(--status-success-text)',
          warningBg: 'var(--status-warning-bg)',
          warningBorder: 'var(--status-warning-border)',
          warningText: 'var(--status-warning-text)',
          errorBg: 'var(--status-error-bg)',
          errorBorder: 'var(--status-error-border)',
          errorText: 'var(--status-error-text)',
          infoBg: 'var(--status-info-bg)',
          infoBorder: 'var(--status-info-border)',
          infoText: 'var(--status-info-text)',
        },

        // ── CSS Variable Tokens ───────────────────────────
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
      },
      fontFamily: {
        heading: ['Playfair Display', 'Georgia', 'serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: 'var(--radius-xl)',
        lg: 'var(--radius-lg)',
        md: 'var(--radius-md)',
        sm: 'var(--radius-sm)',
      },
      boxShadow: {
        '2xs': 'var(--shadow-2xs)',
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
      backdropBlur: {
        xs: 'var(--blur-xs)',
      },
      zIndex: {
        sticky: 'var(--z-sticky)',
        header: 'var(--z-header)',
        backdrop: 'var(--z-backdrop)',
        sidebar: 'var(--z-sidebar)',
        modal: 'var(--z-modal)',
        popover: 'var(--z-popover)',
        toast: 'var(--z-toast)',
      },
      transitionDuration: {
        fast: '150ms',
        base: '200ms',
      },
    },
  },
  plugins: [tailwindAnimate],
};

export default config;
