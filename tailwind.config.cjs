/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './client/index.html',
    './client/src/**/*.{js,jsx}',
    './server/business/services/pack.service.js'
  ],
  theme: {
    extend: {
      colors: {
        ink: '#2E170D',
        paper: '#FFFDF6',
        lemon: '#FFEC35',
        lima: '#8ED12F',
        jeruk: '#FF8A1F',
        ceri: '#E02F4B',
        beri: '#FF86AE',
        kola: '#C98B5E',
        primary: '#686000',
        'on-primary': '#FFFFFF',
        'primary-container': '#FFEC35',
        'on-primary-container': '#2E170D',
        secondary: '#416900',
        'on-secondary': '#FFFFFF',
        'secondary-container': '#D3FF98',
        'on-secondary-container': '#102000',
        tertiary: '#944A00',
        'on-tertiary': '#FFFFFF',
        'tertiary-container': '#FFE4D4',
        'on-tertiary-container': '#301400',
        error: '#BA1A1A',
        'on-error': '#FFFFFF',
        'error-container': '#FFDAD6',
        'on-error-container': '#410002',
        surface: '#FFFDF6',
        'surface-container-lowest': '#FFFFFF',
        'surface-container-low': '#F8F1D5',
        'surface-container': '#EFE7C8',
        'surface-container-high': '#E9E3C7',
        'on-surface': '#2E170D',
        'on-surface-variant': '#5D4034',
        outline: '#2E170D',
        'outline-variant': '#CDC7AC'
      },
      borderRadius: {
        sm: '8px',
        DEFAULT: '12px',
        md: '16px',
        lg: '20px',
        xl: '24px',
        full: '9999px'
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        section: '40px',
        'page-margin': '32px'
      },
      fontFamily: {
        display: ['"Baloo 2"', 'sans-serif'],
        headline: ['"Baloo 2"', 'sans-serif'],
        title: ['"Baloo 2"', 'sans-serif'],
        body: ['"Lexend"', 'sans-serif'],
        label: ['"Lexend"', 'sans-serif']
      },
      fontSize: {
        'display-lg': ['48px', { lineHeight: '52px', letterSpacing: '-0.5px', fontWeight: '800' }],
        'display-lg-mobile': ['32px', { lineHeight: '36px', letterSpacing: '-0.25px', fontWeight: '800' }],
        'headline-lg': ['36px', { lineHeight: '42px', letterSpacing: '-0.25px', fontWeight: '800' }],
        'headline-lg-mobile': ['28px', { lineHeight: '34px', letterSpacing: '0px', fontWeight: '800' }],
        'headline-md': ['24px', { lineHeight: '30px', letterSpacing: '0px', fontWeight: '700' }],
        'title-lg': ['20px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '700' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['18px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '800' }],
        'label-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '600' }]
      },
      transitionDuration: {
        press: '120ms',
        'stage-shift': '300ms'
      },
      transitionTimingFunction: {
        press: 'ease',
        'stage-shift': 'ease-out'
      }
    }
  },
  plugins: [require('@tailwindcss/forms')]
};

