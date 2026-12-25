// Theme: applies CSS variables on <html data-theme="…"> so any inline style
// can reference `var(--bg)` etc. Tri-state preference: 'light' | 'dark' | 'auto'.
// 'auto' follows prefers-color-scheme and updates live.

import { useEffect, useState } from 'react';
import {
  BELOW_TOPBAR_PX, BESIDE_DOCK_PX, DOCK_W_PX, FLOATING_CONTROL_H_PX, GRID_PITCH_PX, MINIMAP_GRID_PITCH_PX,
  STATUS_BAR_H_PX, TOPBAR_H_PX, Z,
} from '../chrome/chrome-layout.js';
import {
  ZONE_AUTO_TITLE_MAX_FONT_PX, ZONE_COUNT_FONT_PX, ZONE_TITLE_LINE_HEIGHT_RATIO, ZONE_CHIP_PADDING_VERTICAL_PX,
  ZONE_CHIP_PADDING_HORIZONTAL_PX, ZONE_HEADER_INSET_PX, ZONE_HEADER_Z_INDEX, ZONE_HEADER_GAP_PX,
  ZONE_CHIP_MIN_WIDTH_PX, ZONE_ICON_BUTTON_SIZE_PX, ZONE_ICON_GLYPH_SIZE_PX, ZONE_ICON_GAP_PX,
} from '../../domain/zone-title.js';
import { ZONE_STRIP_SWATCH_SIZE_PX, ZONE_FONT_VALUE_WIDTH_PX, ZONE_POPUP_ICON_GLYPH_SIZE_PX, ZONE_HEADER_TOOLS_BASE_FONT_PX } from '../board/zone-header-layout.js';
import { ZONE_TOOLS_EXIT_DURATION_MS, ZONE_POPUP_MOTION_DURATION_MS } from './usePresence.js';
import { ZONE_BORDER_W_PX, ZONE_EDGE_HIT_WIDTH_PX, ZONE_RADIUS_PX } from '../board/card-look.js';

const STORAGE_KEY = 'rb_theme';

function tokenKeys(mode, label) {
  if (mode === null || typeof mode !== 'object'
    || ![Object.prototype, null].includes(Object.getPrototypeOf(mode))) {
    throw new Error(`${label} tokens must be a plain object`);
  }
  const keys = Reflect.ownKeys(mode);
  if (keys.some((key) => typeof key !== 'string' || !key.startsWith('--'))) {
    throw new Error(`${label} token keys must start with --`);
  }
  return keys;
}

export function defineTokens(light, dark) {
  const lightKeys = tokenKeys(light, 'Light');
  const darkKeys = tokenKeys(dark, 'Dark');
  const missing = lightKeys.filter((key) => !darkKeys.includes(key));
  const extra = darkKeys.filter((key) => !lightKeys.includes(key));
  if (missing.length || extra.length) {
    throw new Error(`Dark tokens missing keys: ${missing.join(', ')}; extra keys: ${extra.join(', ')}`);
  }
  return Object.freeze({ light: Object.freeze({ ...light }), dark: Object.freeze({ ...dark }) });
}

function zoneHeaderSizeToken(sizePx) {
  return `calc(var(--rb-zone-title-size) * ${sizePx / ZONE_HEADER_TOOLS_BASE_FONT_PX})`;
}

// Apply locally on each header so the title-size variable resolves in that zone.
export const ZONE_HEADER_SIZE_TOKENS = Object.freeze({
  '--rb-zone-tool-zoom': 'var(--rb-zone-canvas-zoom, 1)',
  '--rb-zone-tool-button-size': 'var(--zone-icon-button-size)',
  '--rb-zone-tool-glyph-size': 'var(--zone-icon-size)',
  '--zone-icon-button-size': zoneHeaderSizeToken(ZONE_ICON_BUTTON_SIZE_PX),
  '--zone-icon-size': zoneHeaderSizeToken(ZONE_ICON_GLYPH_SIZE_PX),
  '--zone-icon-gap': zoneHeaderSizeToken(ZONE_ICON_GAP_PX),
  '--zone-font-value-width': zoneHeaderSizeToken(ZONE_FONT_VALUE_WIDTH_PX),
  '--zone-strip-swatch-size': zoneHeaderSizeToken(ZONE_STRIP_SWATCH_SIZE_PX),
  '--zone-chip-gap': zoneHeaderSizeToken(ZONE_HEADER_GAP_PX),
  '--zone-chip-min-width': zoneHeaderSizeToken(ZONE_CHIP_MIN_WIDTH_PX),
});

// The UI standard's scale (docs/ui-standard.md, enforced by ui-standard.test.js). Everything except the board
// items takes its text sizes, weights, corners, lines and control heights from here.
const SCALE_TOKENS = Object.freeze({
  '--type-caption': '12px',
  '--type-label': '13px',
  '--type-body': '14px',
  '--type-title': '16px',
  '--type-heading': '20px',
  '--type-page': '28px',
  '--type-display': '40px',
  '--weight-regular': '400',
  '--weight-medium': '500',
  '--weight-strong': '600',
  '--radius-sm': '6px',
  '--radius-md': '8px',
  '--radius-lg': '12px',
  '--radius-xl': '16px',
  '--radius-round': '50%',
  '--radius-pill': '999px',
  '--line-width': '1px',
  '--field-line-width': '1.5px',
  '--control-small': '28px',
  '--control-height': '36px',
  '--control-touch': '44px',
});

// Every page outside the board shares one frame, so the logo keeps its place from page to page.
const pageInline = (side) => 'calc(max(var(--page-gutter), (100% - var(--page-max-width)) / 2 + var(--page-gutter))'
  + ` + env(safe-area-inset-${side}, 0px))`;
const PAGE_TOKENS = Object.freeze({
  '--page-max-width': '1200px',
  '--page-gutter': 'clamp(16px, 4vw, 24px)',
  '--page-inline-start': pageInline('left'),
  '--page-inline-end': pageInline('right'),
  '--page-header-height': '64px',
  '--page-reading-width': '800px',
  '--page-logo-size': '32px',
});

// The board's floating chrome, measured in chrome-layout.js.
const CHROME_TOKENS = Object.freeze({
  '--chrome-topbar-height': `${TOPBAR_H_PX}px`,
  '--chrome-below-topbar': `${BELOW_TOPBAR_PX}px`,
  '--chrome-dock-width': `${DOCK_W_PX}px`,
  '--chrome-beside-dock': `${BESIDE_DOCK_PX}px`,
  '--chrome-control-height': `${FLOATING_CONTROL_H_PX}px`,
  '--chrome-bar-height': `${STATUS_BAR_H_PX}px`,
});

const LIGHT_MUTED_TEXT = '#74634f';
const DARK_MUTED_TEXT = '#a99883';
/** The chevron of native selects, drawn in the theme's own muted text colour. */
const fieldChevron = (color) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='${color}'`
  + " stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>",
)}")`;

const MODE_INDEPENDENT_TOKENS = Object.freeze({
  ...ZONE_HEADER_SIZE_TOKENS,
  ...SCALE_TOKENS,
  ...PAGE_TOKENS,
  ...CHROME_TOKENS,
  '--tool-frame-bg': 'transparent',
  '--tool-frame-border': 'transparent',
  '--tool-frame-shadow': 'none',
  '--tool-section-bg': 'color-mix(in srgb, var(--bg-panel-2) 68%, transparent)',
  '--tool-section-border': 'color-mix(in srgb, var(--border) 80%, transparent)',
  '--space-1': '4px',
  '--space-2': '8px',
  '--space-3': '12px',
  '--space-4': '16px',
  '--space-5': '20px',
  '--space-6': '24px',
  '--space-8': '32px',
  '--modal-padding': '24px',
  '--modal-edge-gap': '12px',
  '--modal-close-inset': '8px',
  '--modal-touch-target': 'var(--control-touch)',
  '--modal-input-font-size': '16px',
  '--font-handwriting': '"Caveat", "Anuphan", cursive',
  '--image-card-filter': 'drop-shadow(0 3px 6px rgba(0,0,0,0.18))',
  '--collaboration-foreground': '#ffffff',
  '--shadow-remote-selection-label': '0 3px 10px rgba(0,0,0,0.22)',
  '--shadow-remote-editor-label': '0 3px 10px rgba(0,0,0,0.24)',
  '--zone-preview-border': '#0ea5e9',
  '--cursor-filter': 'drop-shadow(0 1px 2px rgba(0,0,0,0.38))',
  '--radius-cursor-label': '4px 9px 9px 9px',
  '--shadow-cursor-label': '0 2px 7px rgba(0,0,0,0.2)',
  '--radius-text-card': '6px',
  '--radius-image-card': '0px',
  '--draw-toolbar-top': 'var(--chrome-below-topbar)',
  '--draw-toolbar-left': 'var(--chrome-beside-dock)',
  '--draw-toolbar-font-size': 'var(--type-caption)',
  '--draw-control-height': 'var(--control-height)',
  '--draw-swatch-size': '24px',
  '--draw-dot-small': '4px',
  '--draw-dot-medium': '8px',
  '--draw-dot-large': '14px',
  '--draw-disabled-opacity': '0.45',
  '--draw-mobile-option-size': 'var(--control-height)',
  '--draw-border-width': 'var(--line-width)',
  '--radius-selection-outline': '4px',
  '--radius-marquee': '2px',
  '--minimap-text-fallback': '#64748b',
  '--minimap-image': '#a78bfa',
  '--font-swatch-white': '#ffffff',

  '--minimap-grid-pitch': `${MINIMAP_GRID_PITCH_PX}px`,
  '--radius-dock-tile': 'var(--radius-md)',
  '--radius-minimap-viewport': 'var(--radius-sm)',
  '--grid-pitch': `${GRID_PITCH_PX}px`,
  '--landing-corner-layer': String(Z.TOPBAR),
  '--landing-page-padding': '0px',
  '--landing-max-width': 'none',
  '--landing-gap': '0px',
  '--landing-logo-size': 'var(--page-logo-size)',
  '--landing-title-font-weight': 'var(--weight-strong)',
  '--landing-title-line-height': '1.2',
  '--landing-body-font-size': 'var(--type-body)',
  '--landing-card-padding': '24px',
  '--landing-line-width': 'var(--line-width)',
  '--landing-heading-font-size': 'var(--type-title)',
  '--landing-heading-font-weight': 'var(--weight-medium)',
  '--landing-heading-margin': '0 0 16px',
  '--landing-create-heading-margin': '0 0 4px',
  '--landing-description-margin': '0 0 16px',
  '--landing-form-gap': '8px',
  '--landing-input-basis': '240px',
  '--landing-control-height': 'var(--control-touch)',
  '--landing-input-padding': '0 12px',
  '--landing-control-font-size': 'var(--type-body)',
  '--landing-action-padding': '0 16px',
  '--landing-error-margin': '12px 0 0',
  '--landing-recents-padding': '24px',
  '--landing-recents-heading-margin': '0 0 8px',
  '--landing-recent-gap': '12px',
  '--landing-recent-padding': '12px 0',
  '--landing-recent-detail-gap': '4px',
  '--landing-recent-font-weight': 'var(--weight-medium)',
  '--landing-small-font-size': 'var(--type-caption)',
  '--account-plan-font-size': 'var(--type-caption)',
  '--room-lock-text-font-size': 'var(--type-label)',
  '--room-lock-label-font-weight': 'var(--weight-medium)',
  '--room-lock-note-line-height': '1.6',
  '--landing-remove-size': 'var(--control-height)',
  '--legal-max-width': 'var(--page-reading-width)',
  '--legal-radius': 'var(--radius-xl)',
  '--legal-border-width': 'var(--line-width)',
  '--legal-line-height': '1.7',
  '--legal-title-size': 'var(--type-page)',
  '--legal-title-size-mobile': 'var(--type-page)',
  '--legal-title-line-height': '1.3',
  '--legal-heading-size': 'var(--type-title)',
  '--legal-link-weight': 'var(--weight-medium)',
  '--guide-max-width': 'var(--page-reading-width)',
  '--guide-table-font-size': 'var(--type-body)',
  '--guide-table-line-height': '1.5',
  '--guide-table-min-width': '560px',
  '--guide-subheading-size': 'var(--type-title)',
  '--poker-max-width': 'var(--page-max-width)',
  '--poker-sidebar-width': '300px',
  '--poker-card-width': '60px',
  '--poker-card-height': '88px',
  '--poker-card-selected-lift': '-8px',
  '--poker-card-selected-scale': '1',
  '--poker-card-corner-size': 'var(--type-caption)',
  '--poker-card-badge-size': '20px',
  '--poker-card-back-stripe': '6px',
  '--poker-flip-duration': '0.32s',
  '--poker-reaction-size': 'var(--type-page)',
  '--poker-reaction-rise': '-64px',
  '--poker-react-button-size': 'var(--control-small)',
  '--poker-reaction-start-scale': '0.6',
  '--poker-reaction-peak-scale': '1.2',
  '--poker-react-menu-layer': '2',
  '--poker-fan-width': '300px',
  '--poker-fan-height': '150px',
  '--poker-fan-step-angle': '9deg',
  '--poker-fan-step-x': '44px',
  '--poker-fan-step-y': '8px',
  '--poker-feature-title-size': 'var(--type-page)',
  '--poker-feature-title-leading': '1.3',
  '--poker-eyebrow-tracking': 'normal',
  '--poker-seat-card-width': '44px',
  '--poker-seat-card-height': '62px',
  '--poker-seat-width': '96px',
  '--poker-card-font-size': 'var(--type-heading)',
  '--poker-card-lift': '-4px',
  '--poker-title-size': 'var(--type-heading)',
  '--poker-stat-size': 'var(--type-page)',
  '--poker-bar-height': '10px',
  '--poker-small-font-size': 'var(--type-caption)',
  '--poker-border-width': 'var(--line-width)',
  '--poker-selected-border-width': 'var(--line-width)',
  '--poker-offline-opacity': '0.5',
  '--poker-transition': 'transform 0.12s ease, box-shadow 0.12s ease',
  '--reaction-layer': String(Z.REACTION_OVERLAY),
  // Same layer as the rail body and later in the dock, so an open picker paints over the rail on short screens.
  '--reaction-dock-layer': String(Z.DOCK),
  // The add-reaction button matches the zoom bar; the emoji in its picker keep a full touch target.
  '--reaction-toggle-size': 'var(--chrome-control-height)',
  '--reaction-emoji-button-size': 'var(--control-touch)',
  '--reaction-emoji-font-size': 'var(--type-heading)',
  '--reaction-float-font-size': 'var(--type-display)',
  '--reaction-name-font-size': 'var(--type-caption)',
  '--reaction-name-max-width': '160px',
  '--reaction-name-border-width': 'var(--line-width)',
  '--reaction-float-start': '24px',
  '--reaction-float-rise': '-55vh',
  '--reaction-float-start-scale': '0.6',
  '--reaction-float-peak-scale': '1.15',
  '--reaction-still-bottom': '18vh',
  '--reaction-cooldown-opacity': '0.45',
  '--writing-timer-layer': String(Z.DOCK),
  '--writing-timer-height': 'var(--chrome-bar-height)',
  '--writing-timer-font-size': 'var(--type-heading)',
  '--writing-timer-time-min-width': '60px',
  '--writing-timer-border-width': 'var(--line-width)',
  '--writing-timer-number-width': '72px',
  '--writing-timer-pulse': '1s ease-in-out infinite',
  '--landing-footer-line-height': '1.6',
  '--landing-hover-transition': 'background 0.1s',
  '--landing-hero-radius': '0px',
  '--landing-hero-padding': 'var(--page-gutter)',
  '--landing-hero-title-size': 'clamp(28px, 2.8vw, 40px)',
  '--landing-hero-title-spacing': 'normal',
  '--landing-hero-title-line-height': '1.3',
  '--landing-hero-body-size': 'var(--type-title)',
  '--landing-hero-columns': 'minmax(0, 548px) minmax(0, 1fr)',
  '--landing-hero-column-gap': 'var(--space-8)',
  '--landing-hero-shadow': 'none',
  '--landing-content-max-width': 'var(--page-max-width)',
  '--landing-wall-aspect-ratio': '5 / 3',
  '--landing-live-pulse-duration': '1.6s',
  '--landing-live-pulse-opacity': '0.35',
  '--landing-three-columns': 'repeat(3, minmax(0, 1fr))',
  '--landing-dock-icon-size': '40px',
  '--landing-dock-icon-mobile-size': '36px',
  '--landing-section-gap': 'clamp(48px, 7vw, 88px)',
  '--landing-section-title-size': 'clamp(20px, 2.4vw, 28px)',
  '--landing-lede-size': 'var(--type-title)',
  '--landing-lede-max-width': '68ch',
  '--landing-feature-columns': 'repeat(3, minmax(0, 1fr))',
  '--landing-feature-icon-size': '40px',
  '--landing-thumb-width': '96px',
  '--landing-thumb-height': '64px',
  '--landing-chip-thumb-width': '30px',
  '--landing-chip-thumb-height': '20px',
  '--landing-step-badge-size': '32px',
  '--landing-faq-max-width': 'var(--page-reading-width)',
  '--landing-hero-veil': 'linear-gradient(180deg, color-mix(in srgb, var(--bg) 10%, transparent), transparent 30%, transparent 70%, color-mix(in srgb, var(--bg) 12%, transparent))',
  '--landing-hero-accent': 'var(--accent-text)',
  '--landing-hero-eyebrow-size': 'var(--type-caption)',
  '--landing-hero-eyebrow-spacing': 'normal',
  '--landing-wordmark-size': 'var(--type-title)',
  '--landing-wordmark-mobile-size': 'var(--type-title)',
  '--landing-mobile-logo-size': 'var(--page-logo-size)',
  '--landing-compact-wordmark-size': 'var(--type-title)',
  '--landing-compact-logo-size': 'var(--page-logo-size)',
  '--landing-compact-title-size': 'clamp(28px, 2.8vw, 40px)',
  '--landing-hero-mobile-title-size': 'var(--type-page)',
  '--landing-hero-form-bg': 'var(--bg-panel)',
  '--landing-ambient-light': 'radial-gradient(ellipse at 8% 0%, var(--landing-light-source), transparent 64%), radial-gradient(ellipse at 100% 78%, color-mix(in srgb, var(--accent) 10%, transparent), transparent 62%)',
  '--landing-edge-shade': 'radial-gradient(ellipse at 50% 42%, transparent 36%, var(--landing-vignette) 100%)',
  '--landing-panel-light': 'none',
  '--landing-panel-shadow': 'none',
  '--landing-panel-shadow-mobile': 'none',
  '--landing-chrome-shadow': 'none',
  '--landing-bar-shadow': 'none',
  '--landing-input-shadow': 'none',
  '--landing-button-light': 'none',
  '--landing-button-shadow': 'none',
  '--landing-button-pressed-shadow': 'none',
  '--workspace-max-width': 'var(--page-max-width)',
  '--workspace-gutter': 'var(--page-gutter)',
  '--workspace-border-width': 'var(--line-width)',
  '--workspace-touch-target': 'var(--control-touch)',
  // iOS Safari zooms into a focused field whose text is under 16px.
  '--workspace-touch-field-font-size': '16px',
  '--workspace-heading-basis': '280px',
  '--workspace-search-width': '300px',
  '--workspace-search-icon-size': '16px',
  '--workspace-count-size': 'var(--type-body)',
  '--workspace-card-min-width': '250px',
  '--workspace-card-radius': 'var(--radius-lg)',
  '--workspace-card-title-size': 'var(--type-body)',
  '--workspace-card-hover-border': 'color-mix(in srgb, var(--accent) 45%, transparent)',
  '--workspace-thumb-height': '140px',
  '--workspace-thumb-dot-pitch': '12px',
  '--workspace-locked-stripe': '10px',
  '--workspace-lock-size': '48px',
  '--workspace-poker-card-width': '40px',
  '--workspace-poker-card-height': '56px',
  '--workspace-poker-card-tilt': '12deg',
  '--workspace-poker-card-overlap': '-12px',
  '--workspace-poker-card-font-size': 'var(--type-title)',
  '--workspace-poker-picked-layer': '1',
  '--workspace-menu-width': '236px',
  '--workspace-menu-layer': '1',
  '--workspace-create-menu-width': '340px',
  '--workspace-create-layer': '2',
  '--workspace-phone-lang-width': '7ch',
  '--workspace-menu-hint-indent': '42px',
  '--workspace-badge-padding': '2px 8px',
  '--workspace-skeleton-bar-height': '12px',
  '--workspace-skeleton-title-width': '70%',
  '--workspace-skeleton-meta-width': '45%',
  '--workspace-skeleton-duration': '1.2s',
  '--workspace-skeleton-dim-opacity': '0.45',
  '--workspace-empty-min-height': '420px',
  '--workspace-empty-title-size': 'var(--type-heading)',
  '--workspace-empty-body-width': '460px',
  '--workspace-empty-art-dash': '6 4',
  // home.css repeats this on :root: its fallback must work when this module never loads.
  '--home-hint-reveal-delay': '3s',

  '--sticky-ink': '#2b2118',
  '--sticky-vote-idle-bg': 'rgba(43,33,24,0.08)',
  '--sticky-vote-idle-text': '#374151',
  '--sticky-placeholder': '#9ca3af',
  '--zone-border-alpha': '0.5',
  '--selection': '#2563eb',
  '--radius-sticky': '3px',
  '--sticky-padding': '14px',
  '--sticky-line-height': '1.5',
  '--sticky-chip-height': '22px',
  '--comment-chip-padding': '0 7px',
  '--comment-chip-font-size': '11px',
  '--comment-chip-font-weight': '600',
  '--comment-chip-text': '#374151',
  '--comment-count-text': '#ffffff',
  '--sticky-vote-min-width': '32px',
  '--sticky-vote-padding': '0 9px',
  '--sticky-vote-gap': '4px',
  '--sticky-vote-font-size': '12px',
  '--sticky-vote-font-weight': '700',
  '--sticky-vote-icon-size': '12px',
  '--sticky-vote-open-height': '32px',
  '--sticky-vote-open-font-size': '16px',
  '--sticky-vote-open-icon-size': '16px',
  '--sticky-vote-open-min-width': '44px',
  '--sticky-vote-open-padding': '0 12px',
  '--sticky-vote-open-gap': '6px',
  '--sticky-vote-size-transition': '160ms ease-out',
  '--sticky-vote-open-ring': '0 0 0 1.5px var(--accent)',
  '--sticky-medal-size': '28px',
  '--sticky-medal-offset': '-13px',
  '--sticky-medal-font-size': '13px',
  '--sticky-medal-font-weight': '700',
  '--sticky-hidden-icon-size': '18px',
  '--sticky-hidden-title-size': '13px',
  '--sticky-hidden-title-weight': '600',
  '--sticky-hidden-author-size': '11px',
  '--sticky-hidden-author-weight': '500',
  '--sticky-hidden-text': '#4b5563',
  '--sticky-author-font-size': '11px',
  '--radius-zone': `${ZONE_RADIUS_PX}px`,
  '--zone-header-inset': `${ZONE_HEADER_INSET_PX}px`,
  '--zone-edge-hit-width': `${ZONE_EDGE_HIT_WIDTH_PX}px`,
  '--zone-edge-hit-offset': `calc(-1 * (${ZONE_BORDER_W_PX}px + var(--zone-edge-hit-width) / 2))`,
  '--z-zone-header': String(ZONE_HEADER_Z_INDEX),
  '--zone-popup-icon-size': `${ZONE_POPUP_ICON_GLYPH_SIZE_PX}px`,
  '--zone-tools-motion-duration': `${ZONE_TOOLS_EXIT_DURATION_MS}ms`,
  '--zone-popup-motion-duration': `${ZONE_POPUP_MOTION_DURATION_MS}ms`,
  '--zone-tools-slide-distance': '8px',
  '--zone-tools-viewport-width': '100%',
  '--zone-popup-enter-scale': '0.92',
  '--zone-motion-easing': 'ease-out',
  '--zone-menu-turn': '90deg',
  '--zone-popup-layer': String(Z.POPOVER),
  '--zone-tool-target-min': '36px',
  '--zone-tool-glyph-min': '20px',
  '--zone-popup-width': '224px',
  '--zone-popup-padding': '8px',
  '--zone-popup-gap': '8px',
  '--zone-popup-offset': '6px',
  '--zone-popup-border-width': '1px',
  '--zone-popup-font-size': '13px',
  '--zone-popup-row-padding': '8px 12px',
  '--zone-tool-disabled-opacity': '0.4',
  '--radius-zone-icon': '10px',
  '--zone-icon-hover-bg': 'color-mix(in srgb, var(--text-muted) 12%, transparent)',
  '--zone-chip-padding': `${ZONE_CHIP_PADDING_VERTICAL_PX}px ${ZONE_CHIP_PADDING_HORIZONTAL_PX}px`,
  '--radius-zone-chip': '12px',
  '--zone-title-font-size': `${ZONE_AUTO_TITLE_MAX_FONT_PX}px`,
  '--zone-title-font-weight': '500',
  '--zone-title-line-height': String(ZONE_TITLE_LINE_HEIGHT_RATIO),
  '--zone-title-ink-clearance': '0.15em', // Thai stacked marks extend above the display font's ascent.
  '--zone-count-font-size': `${ZONE_COUNT_FONT_PX}px`,
  '--zone-lock-size': '0.8125em',
  '--zone-title-shadow': '0 2px 0 rgba(0,0,0,0.08)',
  '--shadow-winner': '0 0 0 3px #fbbf24, 0 16px 22px -12px rgba(194,120,3,0.65)',
  '--shadow-winner-peak': '0 0 0 3px #fbbf24, 0 16px 22px -12px rgba(194,120,3,0.9)',
  '--shadow-medal': '0 0 0 2px #fffcf6, 0 4px 10px rgba(0,0,0,0.18)',
  '--comment-chip-bg': 'rgba(255,255,255,0.65)',
  '--comment-chip-shadow': '0 2px 6px rgba(0,0,0,0.08)',
  '--hidden-sticky-bg': 'rgba(255,255,255,0.35)',
  '--vote-float-shadow': '0 1px 2px rgba(0,0,0,0.2)',
  '--radius-icon-tile': 'var(--radius-md)',
  '--radius-banner': 'var(--radius-lg)',
  '--tile-ink': '#2b2118',
  '--radius-bar': 'var(--radius-lg)',
  '--radius-tile': 'var(--radius-md)',
  '--brand-tile-bg': '#fed7aa',
  '--brand-tile-fg': '#7c2d12',
  '--avatar-fg': '#fff',
  '--avatar-crown-bg': '#facc15',
  '--avatar-saturation': '65%',
  '--avatar-lightness': '55%',
  '--minimap-viewport-bg': 'rgba(14,165,233,0.13)',
  '--zone-preview-bg': 'rgba(14,165,233,0.10)',
  '--resilience-gap-px': '12px',
  '--resilience-padding-px': '12px',
  '--resilience-edge-space-px': '24px',
  '--resilience-font-size-px': 'var(--type-body)',
  '--resilience-recovery-max-width-px': '480px',
  '--font-ui': '"Anuphan", system-ui, -apple-system, "Segoe UI", sans-serif',
  '--font-display': '"Anuphan", sans-serif',
  '--font-mono': '"IBM Plex Mono", ui-monospace, "SF Mono", Menlo, monospace',
});

const VOTE_RESULT_TOKENS = Object.freeze({
    '--results-width-px': '400px',
    '--results-gutter-px': '32px',
    '--results-max-height-vh': '60vh',
    '--results-padding-px': '16px',
    '--results-gap-px': '8px',
    '--results-font-size-px': 'var(--type-label)',
    '--results-pill-padding-px': '4px 8px',
    '--results-medal-size-px': '32px',
    '--results-enter-duration-ms': '200ms',
    '--results-border-width-px': 'var(--line-width)',
    '--results-line-height': '1.5',
    '--results-header-gap-px': '12px',
    '--results-trophy-size-px': '40px',
    '--results-caption-size-px': 'var(--type-caption)',
    '--results-heading-weight': 'var(--weight-strong)',
    '--results-heading-size-px': 'var(--type-title)',
    '--results-stat-columns': '3',
    '--results-section-gap-px': '16px',
    '--results-stat-gap-px': '4px',
    '--results-stat-padding-px': '12px 8px',
    '--results-stat-size-px': 'var(--type-heading)',
    '--results-stat-line-height': '1.2',
    '--results-rank-gap-px': '16px',
    '--results-title-line-count': '2',
    '--results-track-height-px': '4px',
    '--results-track-gap-px': '8px',
    '--results-vote-width-px': '24px',
    '--results-vote-size-px': 'var(--type-title)',
    '--results-panel-padding-px': '12px',
    '--results-caption-gap-px': '4px',
    '--results-empty-padding-px': '8px',
    '--results-warning-text': 'var(--warn-text)',
    '--results-warning-bg': 'var(--warn-bg)',
});

export const TOKENS = defineTokens({
    ...VOTE_RESULT_TOKENS,
    '--minimap-viewport-highlight': '0 0 0 1px rgba(255,255,255,0.5) inset',
    '--sticky-vote-bg': '#2b2118',
    '--sticky-vote-text': '#ffffff',
    '--zone-fill-alpha': '0.13',
    '--shadow-sticky': '0 1px 1px rgba(110,80,40,0.12), 0 16px 18px -14px rgba(110,80,40,0.55)',
    '--shadow-sticky-flat': '0 1px 0 rgba(110,80,40,0.22)',
    '--bg': '#ffffff',
    '--bg-panel': '#fffcf6',
    '--bg-panel-2': '#f6eee1',
    '--bg-elev': '#fffcf6',
    '--bg-overlay': 'rgba(255,252,246,0.92)',
    '--bg-modal-veil': 'rgba(43,33,24,0.2)',
    '--text': '#2b2118',
    '--text-mid': '#4d4033',
    '--text-muted': LIGHT_MUTED_TEXT,
    '--field-chevron': fieldChevron(LIGHT_MUTED_TEXT),
    '--text-faint': '#a8987f',
    '--border': '#e6dccb',
    '--border-soft': 'rgba(110,80,40,0.10)',
    '--border-strong': 'rgba(110,80,40,0.18)',
    '--btn-primary-bg': '#2b2118',
    '--btn-primary-fg': '#fffcf6',
    '--btn-primary-border': '#2b2118',
    '--btn-primary-hover': '#4d4033',
    '--accent': '#c2410c',
    '--accent-strong': '#9a3412',
    '--accent-bg': '#ffedd5',
    '--accent-text': '#9a3412',
    '--danger': '#b91c1c',
    '--warn-border': '#f3d27a',
    '--shadow-press': 'none',
    '--warn-bg': '#fff0c2',
    '--warn-text': '#7a4b00',
    '--results-success-bg': '#eaf3e8',
    '--results-success-text': '#2f5c38',
    '--toast-bg': '#2b2118',
    '--toast-warn-bg': '#b91c1c',
    '--toast-text': '#fffcf6',
    '--grid-dot': 'rgba(110,80,40,0.16)',
    '--landing-light-source': 'color-mix(in srgb, var(--brand-tile-bg) 64%, transparent)',
    '--landing-vignette': 'rgba(80,43,12,0.12)',
    '--landing-depth-ink': 'rgba(110,65,20,0.30)',
    '--landing-panel-edge': 'rgba(255,255,255,0.92)',
    '--shadow-card': 'none',
    '--shadow-pop': '0 1px 2px rgba(110,80,40,0.08), 0 12px 24px -14px rgba(110,80,40,0.35)',
    '--shadow-modal': '0 24px 60px -20px rgba(110,80,40,0.45)',
    '--accent-fg': '#ffffff',
    '--poker-card-glow': 'none',
    '--danger-fg': '#ffffff',
    '--ok-bg': '#dcfce7',
    '--ok-text': '#166534',
    // Fireworks add light on a transparent canvas, which washes out on white: deep colours and a soft glow and flash.
    '--fireworks-1': '#dc2626',
    '--fireworks-2': '#ea580c',
    '--fireworks-3': '#db2777',
    '--fireworks-4': '#7c3aed',
    '--fireworks-5': '#0284c7',
    '--fireworks-6': '#16a34a',
    '--fireworks-glitter': '#b45309',
    '--fireworks-glow-alpha': '0.22',
    '--fireworks-flash-alpha': '0.3',
    '--workspace-ground': 'var(--bg-panel-2)',
    '--workspace-card-bg': 'var(--bg)',
    '--workspace-thumb-bg': 'color-mix(in srgb, var(--bg-panel-2) 45%, var(--bg))',
    ...MODE_INDEPENDENT_TOKENS,
  }, {
    ...VOTE_RESULT_TOKENS,
    '--minimap-viewport-highlight': '0 0 0 1px rgba(255,236,210,0.18) inset',
    '--sticky-vote-bg': '#f3ebdf',
    '--sticky-vote-text': '#1b1814',
    '--zone-fill-alpha': '0.10',
    '--shadow-sticky': '0 1px 1px rgba(0,0,0,0.4), 0 18px 20px -14px rgba(0,0,0,0.9)',
    '--shadow-sticky-flat': '0 1px 0 rgba(0,0,0,0.5)',
    '--bg': '#1b1814',
    '--bg-panel': '#26211b',
    '--bg-panel-2': '#312a22',
    '--bg-elev': '#26211b',
    '--bg-overlay': 'rgba(38,33,27,0.92)',
    '--bg-modal-veil': 'rgba(0,0,0,0.4)',
    '--text': '#f3ebdf',
    '--text-mid': '#d8cbb8',
    '--text-muted': DARK_MUTED_TEXT,
    '--field-chevron': fieldChevron(DARK_MUTED_TEXT),
    '--text-faint': '#776a5a',
    '--border': '#3f372d',
    '--border-soft': 'rgba(255,236,210,0.08)',
    '--border-strong': 'rgba(255,236,210,0.16)',
    '--btn-primary-bg': '#f3ebdf',
    '--btn-primary-fg': '#1b1814',
    '--btn-primary-border': '#f3ebdf',
    '--btn-primary-hover': '#d8cbb8',
    '--accent': '#fb923c',
    '--accent-strong': '#fdba74',
    '--accent-bg': '#483320',
    '--accent-text': '#fdba74',
    '--danger': '#f87171',
    '--warn-border': 'rgba(250,204,21,0.35)',
    '--shadow-press': 'none',
    '--warn-bg': '#44391a',
    '--warn-text': '#fcd34d',
    '--results-success-bg': '#24362a',
    '--results-success-text': '#bdd8b6',
    '--toast-bg': '#3a332a',
    '--toast-warn-bg': '#7f1d1d',
    '--toast-text': '#f3ebdf',
    '--grid-dot': 'rgba(255,230,200,0.07)',
    '--landing-light-source': 'color-mix(in srgb, var(--accent) 20%, transparent)',
    '--landing-vignette': 'rgba(0,0,0,0.34)',
    '--landing-depth-ink': 'rgba(0,0,0,0.58)',
    '--landing-panel-edge': 'rgba(255,223,183,0.18)',
    '--shadow-card': 'none',
    '--shadow-pop': '0 14px 28px -14px rgba(0,0,0,0.7)',
    '--shadow-modal': '0 24px 60px -20px rgba(0,0,0,0.8)',
    '--accent-fg': '#1b1814',
    '--poker-card-glow': 'none',
    '--danger-fg': '#1b1814',
    '--ok-bg': '#253b26',
    '--ok-text': '#86efac',
    // On the dark board the same additive light glows: bright colours, a strong glow and a white-hot flash.
    '--fireworks-1': '#f87171',
    '--fireworks-2': '#fb923c',
    '--fireworks-3': '#f472b6',
    '--fireworks-4': '#a78bfa',
    '--fireworks-5': '#38bdf8',
    '--fireworks-6': '#4ade80',
    '--fireworks-glitter': '#fde68a',
    '--fireworks-glow-alpha': '0.4',
    '--fireworks-flash-alpha': '0.75',
    '--workspace-ground': 'var(--bg)',
    '--workspace-card-bg': 'var(--bg-panel)',
    '--workspace-thumb-bg': 'color-mix(in srgb, var(--bg) 70%, var(--bg-panel))',
    ...MODE_INDEPENDENT_TOKENS,
  });

function resolveMode(pref) {
  if (pref === 'light' || pref === 'dark') return pref;
  // 'auto'
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function applyTokens(mode) {
  const tokens = TOKENS[mode];
  if (!tokens) return;
  const root = document.documentElement;
  Object.keys(tokens).forEach((k) => root.style.setProperty(k, tokens[k]));
  root.setAttribute('data-theme', mode);
  document.body.style.background = tokens['--bg'];
  document.body.style.color = tokens['--text'];
}

function readPref() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'auto') return saved;
  } catch { /* swallow */ }
  return 'auto';
}

let currentPref = readPref();
const listeners = new Set();

// Apply immediately on first import.
if (typeof document !== 'undefined') {
  applyTokens(resolveMode(currentPref));
}

// React to OS theme changes when preference is 'auto'.
if (typeof window !== 'undefined' && window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', () => {
    if (currentPref === 'auto') {
      applyTokens(resolveMode('auto'));
      listeners.forEach((fn) => fn(currentPref));
    }
  });
}

export function setThemePref(next) {
  if (!['light', 'dark', 'auto'].includes(next)) return;
  currentPref = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* swallow */ }
  applyTokens(resolveMode(next));
  listeners.forEach((fn) => fn(next));
}

export function useTheme() {
  const [pref, setPrefState] = useState(currentPref);
  useEffect(() => {
    const fn = (next) => setPrefState(next);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
  const resolved = resolveMode(pref);
  return { pref, resolved, setThemePref };
}

// Convenience helper to cycle auto → light → dark → auto.
export function nextThemePref(cur) {
  if (cur === 'auto') return 'light';
  if (cur === 'light') return 'dark';
  return 'auto';
}
