// ============================================================================
// ESSENCE DESIGN SYSTEM v3.0
// Jony Ive Edition - "Materiality, Precision, Empathy"
// Extended: SharpEdge Betting Platform Components
// ============================================================================

/**
 * ESSENCE v3.0 Design Philosophy:
 *
 * 1. Inevitability: Design that feels like it couldn't be any other way.
 * 2. Material Honesty: Digital materials (Glass, Aluminum) behave physically.
 * 3. Absolute Precision: Mathematical rigor in space, time, and typography.
 * 4. Calm Technology: The interface recedes, prioritizing content and function.
 * 5. Empathy & Trust: Essential in healthcare; clarity and accessibility are paramount.
 * 6. Sensory Depth: Interaction engages sight, sound, and touch (haptics).
 * 7. Relentless Refinement: Obsessive attention to detail at every scale.
 */

// ============================================================================
// CORE TOKENS - The fundamental raw values
// ============================================================================

type ColorDefinition = { srgb: string; p3?: string };

const CoreColors = {
  // Blue - Precision Blue (Retained from v2.0, P3 Optimized)
  Blue: {
    50:  { srgb: '#EFF6FF' },
    100: { srgb: '#DBEAFE' },
    300: { srgb: '#93C5FD' },
    400: { srgb: '#60A5FA' },
    500: { srgb: '#3B82F6', p3: 'color(display-p3 0.231 0.510 0.965)' },
    600: { srgb: '#2563EB', p3: 'color(display-p3 0.145 0.388 0.922)' },
    700: { srgb: '#1D4ED8', p3: 'color(display-p3 0.114 0.306 0.847)' },
    800: { srgb: '#1E40AF' },
    950: { srgb: '#172554' },
  },
  // Neutral - Machined Aluminum (Cool, precise neutrals)
  Neutral: {
    0:   { srgb: '#FFFFFF' },
    50:  { srgb: '#FAFAFA' },
    100: { srgb: '#F5F5F5' },
    200: { srgb: '#E5E5E5' },
    400: { srgb: '#A3A3A3' },
    600: { srgb: '#525252' },
    700: { srgb: '#404040' },
    800: { srgb: '#262626' },
    900: { srgb: '#171717' },
    950: { srgb: '#0A0A0A' },
  },
  // Semantic (Raw values)
  Green: { 
    400: { srgb: '#4ADE80' },
    500: { srgb: '#10B981' }, 
    600: { srgb: '#059669' } 
  },
  Amber: { 
    400: { srgb: '#FBBF24' },
    500: { srgb: '#F59E0B' }, 
    600: { srgb: '#D97706' } 
  },
  Red: { 
    400: { srgb: '#F87171' },
    500: { srgb: '#EF4444' }, 
    600: { srgb: '#DC2626' } 
  },
};

const resolveColor = (colorDef: ColorDefinition | string): string => {
  if (typeof colorDef === 'string') return colorDef;
  return colorDef.srgb;
};

// ============================================================================
// THEME DEFINITIONS - Semantic adaptation to the environment
// ============================================================================

const Themes = {
  light: {
    surface: {
      canvas: resolveColor(CoreColors.Neutral[50]),
      primary: resolveColor(CoreColors.Neutral[0]),
      secondary: resolveColor(CoreColors.Neutral[100]),
      tertiary: resolveColor(CoreColors.Neutral[200]),
    },
    content: {
      primary: resolveColor(CoreColors.Neutral[900]),
      secondary: resolveColor(CoreColors.Neutral[600]),
      tertiary: resolveColor(CoreColors.Neutral[400]),
      inverse: resolveColor(CoreColors.Neutral[50]),
    },
    accent: {
      DEFAULT: resolveColor(CoreColors.Blue[600]),
      hover: resolveColor(CoreColors.Blue[700]),
      text: resolveColor(CoreColors.Blue[600]),
    },
    semantic: {
      success: resolveColor(CoreColors.Green[600]),
      warning: resolveColor(CoreColors.Amber[600]),
      error: resolveColor(CoreColors.Red[600]),
    },
    glass: {
      surface: 'rgba(255, 255, 255, 0.5)',
      border: 'rgba(0, 0, 0, 0.08)',
    },
    shadows: {
      sm: '0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.1)',
      md: '0 10px 25px rgba(0, 0, 0, 0.08), 0 5px 10px rgba(0, 0, 0, 0.06)',
      lg: '0 30px 60px -10px rgba(0, 0, 0, 0.15)',
    }
  },
  dark: {
    surface: {
      canvas: resolveColor(CoreColors.Neutral[950]),
      primary: resolveColor(CoreColors.Neutral[900]),
      secondary: resolveColor(CoreColors.Neutral[800]),
      tertiary: resolveColor(CoreColors.Neutral[700]),
    },
    content: {
      primary: resolveColor(CoreColors.Neutral[50]),
      secondary: resolveColor(CoreColors.Neutral[400]),
      tertiary: resolveColor(CoreColors.Neutral[600]),
      inverse: resolveColor(CoreColors.Neutral[900]),
    },
    accent: {
      DEFAULT: resolveColor(CoreColors.Blue[500]),
      hover: resolveColor(CoreColors.Blue[400]),
      text: resolveColor(CoreColors.Blue[400]),
    },
    semantic: {
      success: resolveColor(CoreColors.Green[500]),
      warning: resolveColor(CoreColors.Amber[500]),
      error: resolveColor(CoreColors.Red[500]),
    },
    glass: {
      surface: 'rgba(23, 23, 23, 0.4)',
      border: 'rgba(255, 255, 255, 0.1)',
    },
    shadows: {
      sm: '0 1px 3px rgba(0, 0, 0, 0.3), 0 1px 2px rgba(0, 0, 0, 0.2)',
      md: '0 10px 25px rgba(0, 0, 0, 0.4), 0 5px 10px rgba(0, 0, 0, 0.2)',
      lg: '0 30px 60px -10px rgba(0, 0, 0, 0.6)',
    }
  }
};

// ============================================================================
// SPECIALIZED PALETTES
// ============================================================================

const SpecializedColors = {
  vitality: {
    critical: '#FF4136',
    high: '#FF851B',
    stable: '#2ECC40',
    low: '#0074D9',
  },
  betting: {
    lineUp: '#10B981',
    lineDown: '#EF4444',
    lineStable: '#A3A3A3',
    favorite: '#3B82F6',
    underdog: '#F59E0B',
    even: '#A3A3A3',
    highConfidence: '#10B981',
    mediumConfidence: '#F59E0B',
    lowConfidence: '#EF4444',
    live: '#EF4444',
    upcoming: '#3B82F6',
    final: '#6B7280',
  },
  dataViz: [
    resolveColor(CoreColors.Blue[500]), 
    '#A855F7', 
    '#EC4899', 
    '#10B981', 
    '#F59E0B', 
    '#06B6D4'
  ],
};

export const ESSENCE = {
  colors: {
    core: CoreColors,
    themes: Themes,
    specialized: SpecializedColors,
  },
  typography: {
    fonts: {
      sans: '"SF Pro Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif',
      mono: '"SF Mono", ui-monospace, Menlo, Monaco, monospace',
    },
    sizes: {
      'caption-2': '0.6875rem',
      'caption-1': '0.75rem',
      'footnote':  '0.8125rem',
      'body-sm':   '0.875rem',
      'body':      '1rem',
      'subhead':   '1.125rem',
      'title-3':   '1.25rem',
      'title-2':   '1.5rem',
      'title-1':   '1.875rem',
      'large-title': '2.25rem',
      'display':   '3rem',
    },
    letterSpacing: {
      'caption-2': '0.025em',
      'caption-1': '0.02em',
      'footnote':  '0.015em',
      'body-sm':   '0.01em',
      'body':      '0em',
      'subhead':   '-0.005em',
      'title-3':   '-0.01em',
      'title-2':   '-0.015em',
      'title-1':   '-0.02em',
      'large-title': '-0.025em',
      'display':   '-0.03em',
    },
    weights: {
      light: 300,
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
      black: 900,
    },
    lineHeights: {
      none: 1,
      tight: 1.25,
      snug: 1.375,
      normal: 1.5,
      relaxed: 1.625,
    },
  },
  spacing: {
    0: '0',
    px: '1px',
    0.5: '0.125rem',
    1: '0.25rem',
    2: '0.5rem',
    3: '0.75rem',
    4: '1rem',
    5: '1.25rem',
    6: '1.5rem',
    8: '2rem',
    10: '2.5rem',
    12: '3rem',
    16: '4rem',
    20: '5rem',
    24: '6rem',
    32: '8rem',
  },
  borders: {
    widths: {
      hairline: '0.5px',
      thin: '1px',
      medium: '2px',
    },
    radius: {
      none: '0',
      sm: '0.25rem',
      md: '0.5rem',
      lg: '0.75rem',
      xl: '1rem',
      '2xl': '1.5rem',
      '3xl': '2rem',
      full: '9999px',
    },
  },
  animation: {
    durations: {
      '75': '75ms',
      '150': '150ms',
      '250': '250ms',
      '400': '400ms',
      '700': '700ms',
    },
    easings: {
      standard: 'cubic-bezier(0.4, 0.0, 0.2, 1)',
      decelerate: 'cubic-bezier(0.0, 0.0, 0.2, 1)',
      accelerate: 'cubic-bezier(0.4, 0.0, 1, 1)',
      dynamic: 'cubic-bezier(0.68, -0.6, 0.32, 1.6)',
    },
  },
  effects: {
    backdrop: {
      blur: {
        sm: 'blur(8px)',
        md: 'blur(16px)',
        lg: 'blur(24px)',
        xl: 'blur(40px)',
      },
      saturate: {
        DEFAULT: 'saturate(180%)',
        high: 'saturate(200%)',
      }
    },
  },
  sensory: {
    haptics: {
      light: { type: 'impact', style: 'light' },
      medium: { type: 'impact', style: 'medium' },
      heavy: { type: 'impact', style: 'heavy' },
      success: { type: 'notification', feedback: 'success' },
      error: { type: 'notification', feedback: 'error' },
      selection: { type: 'selection' },
    },
  },
  a11y: {
    focusRing: {
      width: '3px',
      offset: '2px',
      style: 'solid',
    },
    targetSize: {
      min: '44px',
      ideal: '48px',
    },
  },
  layout: {
    breakpoints: {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    },
    zIndex: {
      hide: -1,
      base: 0,
      docked: 10,
      dropdown: 1000,
      sticky: 1100,
      banner: 1200,
      overlay: 1300,
      modal: 1400,
      popover: 1500,
      toast: 1600,
      tooltip: 1700,
    },
  },
} as const;


// ============================================================================
// COMPONENT STYLES
// ============================================================================

export const cn = (...classes: (string | undefined | null | false)[]) =>
  classes.filter(Boolean).join(' ');

export const Components = {
  button: {
    base: `
      inline-flex items-center justify-center
      font-semibold rounded-lg
      transition-all duration-150 ease-standard
      focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2
      disabled:opacity-50 disabled:pointer-events-none
      active:scale-[0.98]
    `,
    sizes: {
      sm: 'h-8 px-3 text-footnote',
      md: 'h-10 px-4 text-body-sm',
      lg: 'h-12 px-6 text-body',
    },
    variants: {
      primary: 'bg-accent text-content-inverse hover:bg-accent-hover shadow-sm',
      secondary: 'bg-surface-secondary text-content-primary hover:bg-surface-tertiary shadow-sm',
      destructive: 'bg-semantic-error text-content-inverse shadow-sm',
      glass: 'bg-glass-surface backdrop-blur-lg backdrop-saturate-default border border-glass-border hover:shadow-md text-content-primary',
    },
  },
  card: {
    base: 'rounded-xl overflow-hidden shadow-md',
    variants: {
      standard: 'bg-surface-primary border border-surface-tertiary',
      glass: 'bg-glass-surface backdrop-blur-xl border border-glass-border shadow-lg',
    },
  },
  liveIndicator: {
    base: 'inline-flex items-center gap-1.5',
    dot: {
      base: 'w-2 h-2 rounded-full',
      live: 'bg-betting-live animate-pulse',
      upcoming: 'bg-betting-upcoming',
      final: 'bg-betting-final',
    },
    text: {
      base: 'text-caption-1 font-semibold tracking-wide uppercase',
      live: 'text-betting-live',
      upcoming: 'text-betting-upcoming',
      final: 'text-betting-final',
    },
  },
  oddsBadge: {
    base: 'inline-flex items-center px-2 py-0.5 rounded-md text-footnote font-semibold tabular-nums',
    variants: {
      positive: 'text-semantic-success',
      negative: 'text-semantic-error',
      neutral: 'text-content-secondary',
      favorite: 'text-betting-favorite',
      underdog: 'text-betting-underdog',
    },
    filled: {
      positive: 'bg-semantic-success/10 text-semantic-success',
      negative: 'bg-semantic-error/10 text-semantic-error',
      neutral: 'bg-surface-secondary text-content-secondary',
    },
  },
};

export const SharpEdgeUtils = {
  formatOdds: (odds: number): string => {
    if (odds > 0) return `+${odds}`;
    return odds.toString();
  },
  getOddsVariant: (odds: number): 'positive' | 'negative' | 'neutral' => {
    if (odds > 0) return 'positive';
    if (odds < 0) return 'negative';
    return 'neutral';
  },
  getConfidenceLevel: (confidence: number): 'high' | 'medium' | 'low' => {
    if (confidence >= 70) return 'high';
    if (confidence >= 40) return 'medium';
    return 'low';
  },
  formatGameTime: (minutes: number, period: string): string => {
    return `${minutes}' ${period}`;
  },
};

export default ESSENCE;
