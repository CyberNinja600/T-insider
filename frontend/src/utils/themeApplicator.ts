import { TerminalTheme } from '../types/models';

function toHex(color: string | undefined, fallback: string): string {
  if (!color || color.trim() === '') return fallback;
  return color.startsWith('#') ? color : `#${color}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) return { r: 0, g: 0, b: 0 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function toRgba(hex: string, opacity: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/** Solid colour of fg drawn at `alpha` over bg (what a translucent dashboard card looks like on the window background). */
function blendOver(fgHex: string, bgHex: string, alpha: number): string {
  const f = hexToRgb(fgHex);
  const b = hexToRgb(bgHex);
  const mix = (x: number, y: number) => Math.round(x * alpha + y * (1 - alpha));
  return `rgb(${mix(f.r, b.r)}, ${mix(f.g, b.g)}, ${mix(f.b, b.b)})`;
}

function getGradientStyle(
  startHex: string,
  startOpacity: number,
  endHex: string,
  endOpacity: number,
  direction: string,
  ratio: string
): string {
  const stops = ratio.trim().split(/\s+/);
  const stop1 = stops[0] || '0%';
  const stop2 = stops[1] || '100%';
  return `linear-gradient(${direction}, ${toRgba(startHex, startOpacity)} ${stop1}, ${toRgba(endHex, endOpacity)} ${stop2})`;
}

function getThemeColor(theme: TerminalTheme, key: string, fallback: string): string {
  if (theme.colors && theme.colors[key]) {
    return toHex(theme.colors[key], fallback);
  }
  return fallback;
}

/**
 * Faithfully replicates ThemeApplicator.java from the original JavaFX application.
 * Generates identical CSS rules, gradients, component colors, and opacities,
 * and dynamically injects them into a <style id="tinsider-dynamic-theme"> element.
 */
export function applyTheme(theme: TerminalTheme, gradientsEnabled: boolean = false): void {
  if (!theme) return;

  const bg = toHex(theme.background, '#090F22');
  const text = toHex(theme.foreground, '#e2e8f0');
  const cursor = toHex(theme.cursor, '#00adb5');
  const selection = toHex(theme.selection, '#161B30');

  // Opacities exactly from ThemeApplicator.java
  const appWinBgOpacity = 1.0;
  const appWinBorderOpacity = 1.0;
  const titleBgOpacity = 1.0;
  const titleBorderOpacity = 1.0;
  const toolbarBgOpacity = 1.0;
  const toolbarBorderOpacity = 1.0;
  const sidebarBgOpacity = 1.0;
  const sidebarBorderOpacity = 1.0;

  // Resolve each granular color from the theme map with standard robust fallbacks
  const winBg = getThemeColor(theme, 'app.window.background', bg);
  const winBorder = getThemeColor(theme, 'app.window.border', selection);
  const titleBg = getThemeColor(theme, 'titlebar.background', bg);
  const titleBorder = getThemeColor(theme, 'titlebar.border', selection);
  const toolBg = getThemeColor(theme, 'toolbar.background', bg);
  const toolBorder = getThemeColor(theme, 'toolbar.border', selection);
  const sideBg = getThemeColor(theme, 'sidebar.background', bg);
  const sideBorder = getThemeColor(theme, 'sidebar.border', selection);
  const labelFg = getThemeColor(theme, 'global.label.foreground', text);
  const termCursor = getThemeColor(theme, 'terminal.cursor', cursor);

  const headerBg = getThemeColor(theme, 'tabs.header.background', bg);
  const tabInactiveBg = getThemeColor(theme, 'tabs.tab.inactive.background', bg);
  const tabInactiveFg = getThemeColor(theme, 'tabs.tab.inactive.foreground', text);
  const tabActiveBg = getThemeColor(theme, 'tabs.tab.active.background', bg);
  const tabActiveFg = getThemeColor(theme, 'tabs.tab.active.foreground', cursor);
  const tabActiveBorder = getThemeColor(theme, 'tabs.tab.active.border', cursor);
  const tabHoverBg = getThemeColor(theme, 'tabs.tab.hover.background', selection);
  const plusFg = getThemeColor(theme, 'tabs.plus.foreground', text);
  const plusHoverBg = getThemeColor(theme, 'tabs.plus.hover.background', selection);
  const plusHoverFg = getThemeColor(theme, 'tabs.plus.hover.foreground', cursor);

  const pkgBg = getThemeColor(theme, 'dashboard.package.background', selection);
  const pkgBorder = getThemeColor(theme, 'dashboard.package.border', selection);
  const cardsListBg = getThemeColor(theme, 'cards.list.background', bg);
  const cardsListBorder = getThemeColor(theme, 'cards.list.border', selection);
  const cardsItemBg = getThemeColor(theme, 'cards.item.background', selection);
  const cardsItemBorder = getThemeColor(theme, 'cards.item.border', bg);
  const cardsItemTitle = getThemeColor(theme, 'cards.item.title', text);
  const cardsItemSub = getThemeColor(theme, 'cards.item.subtext', text);
  const cardsBadgeBg = getThemeColor(theme, 'cards.item.badge.background', cursor);
  const cardsBadgeFg = getThemeColor(theme, 'cards.item.badge.foreground', text);
  const cardsBadgeHoverBg = getThemeColor(theme, 'cards.item.badge.hover.background', selection);
  const cardsBadgeHoverFg = getThemeColor(theme, 'cards.item.badge.hover.foreground', cursor);
  const cardsBadgeSelectedBg = getThemeColor(theme, 'cards.item.badge.selected.background', bg);
  const cardsBadgeSelectedFg = getThemeColor(theme, 'cards.item.badge.selected.foreground', cursor);
  const cardsHoverBg = getThemeColor(theme, 'cards.item.hover.background', selection);
  const cardsHoverBorder = getThemeColor(theme, 'cards.item.hover.border', selection);
  const cardsSelectedBg = getThemeColor(theme, 'cards.item.selected.background', selection);
  const cardsSelectedBorder = getThemeColor(theme, 'cards.item.selected.border', cursor);
  const cardsSelectedGlow = getThemeColor(theme, 'cards.item.selected.glow', cursor);

  const btnBg = getThemeColor(theme, 'controls.button.background', selection);
  const btnBorder = getThemeColor(theme, 'controls.button.border', bg);
  const btnFg = getThemeColor(theme, 'controls.button.foreground', text);
  const btnHoverBg = getThemeColor(theme, 'controls.button.hover.background', selection);
  const btnHoverBorder = getThemeColor(theme, 'controls.button.hover.border', cursor);
  const btnHoverFg = getThemeColor(theme, 'controls.button.hover.foreground', bg);
  const btnIcon = getThemeColor(theme, 'controls.button.icon', text);
  const comboBg = getThemeColor(theme, 'controls.combo.background', selection);
  const comboBorder = getThemeColor(theme, 'controls.combo.border', bg);
  const comboFg = getThemeColor(theme, 'controls.combo.foreground', text);

  const zoomBg = getThemeColor(theme, 'controls.zoom.background', bg);
  const zoomBorder = getThemeColor(theme, 'controls.zoom.border', selection);
  const zoomFg = getThemeColor(theme, 'controls.zoom.foreground', text);
  const zoomHoverBg = getThemeColor(theme, 'controls.zoom.hover.background', selection);
  const zoomHoverBorder = getThemeColor(theme, 'controls.zoom.hover.border', cursor);
  const zoomHoverFg = getThemeColor(theme, 'controls.zoom.hover.foreground', text);
  const zoomActiveBg = getThemeColor(theme, 'controls.zoom.active.background', cursor);
  const zoomActiveBorder = getThemeColor(theme, 'controls.zoom.active.border', cursor);
  const zoomActiveFg = getThemeColor(theme, 'controls.zoom.active.foreground', bg);

  const toggleBg = getThemeColor(theme, 'controls.sidebar.toggle.background', bg);
  const toggleBorder = getThemeColor(theme, 'controls.sidebar.toggle.border', selection);
  const toggleFg = getThemeColor(theme, 'controls.sidebar.toggle.foreground', text);
  const toggleHoverBg = getThemeColor(theme, 'controls.sidebar.toggle.hover.background', selection);
  const toggleHoverBorder = getThemeColor(theme, 'controls.sidebar.toggle.hover.border', cursor);
  const toggleHoverFg = getThemeColor(theme, 'controls.sidebar.toggle.hover.foreground', text);
  const toggleActiveBg = getThemeColor(theme, 'controls.sidebar.toggle.active.background', cursor);
  const toggleActiveBorder = getThemeColor(theme, 'controls.sidebar.toggle.active.border', cursor);
  const toggleActiveFg = getThemeColor(theme, 'controls.sidebar.toggle.active.foreground', bg);

  const homeBg = getThemeColor(theme, 'controls.home.background', bg);
  const homeBorder = getThemeColor(theme, 'controls.home.border', selection);
  const homeFg = getThemeColor(theme, 'controls.home.foreground', text);
  const homeHoverBg = getThemeColor(theme, 'controls.home.hover.background', selection);
  const homeHoverBorder = getThemeColor(theme, 'controls.home.hover.border', cursor);
  const homeHoverFg = getThemeColor(theme, 'controls.home.hover.foreground', text);
  const homeActiveBg = getThemeColor(theme, 'controls.home.active.background', cursor);
  const homeActiveBorder = getThemeColor(theme, 'controls.home.active.border', cursor);
  const homeActiveFg = getThemeColor(theme, 'controls.home.active.foreground', bg);

  const settingsBg = getThemeColor(theme, 'controls.settings.background', bg);
  const settingsBorder = getThemeColor(theme, 'controls.settings.border', selection);
  const settingsFg = getThemeColor(theme, 'controls.settings.foreground', text);
  const settingsHoverBg = getThemeColor(theme, 'controls.settings.hover.background', selection);
  const settingsHoverBorder = getThemeColor(theme, 'controls.settings.hover.border', cursor);
  const settingsHoverFg = getThemeColor(theme, 'controls.settings.hover.foreground', text);
  const settingsActiveBg = getThemeColor(theme, 'controls.settings.active.background', cursor);
  const settingsActiveBorder = getThemeColor(theme, 'controls.settings.active.border', cursor);
  const settingsActiveFg = getThemeColor(theme, 'controls.settings.active.foreground', bg);

  const searchBg = getThemeColor(theme, 'search.bar.background', selection);
  const searchBorder = getThemeColor(theme, 'search.bar.border', bg);
  const searchFg = getThemeColor(theme, 'search.bar.foreground', text);
  const searchHoverBg = getThemeColor(theme, 'search.bar.hover.background', selection);
  const searchActiveBorder = getThemeColor(theme, 'search.bar.active.border', cursor);
  const searchActiveBg = getThemeColor(theme, 'search.bar.active.background', selection);

  const titleBtnFg = getThemeColor(theme, 'titlebar.button.foreground', bg);
  const titleBtnHoverBg = getThemeColor(theme, 'titlebar.button.hover.background', selection);
  const titleBtnHoverFg = getThemeColor(theme, 'titlebar.button.hover.foreground', cursor);
  const titleCloseHoverBg = getThemeColor(theme, 'titlebar.close.hover.background', '#ff5555');
  const titleCloseHoverFg = getThemeColor(theme, 'titlebar.close.hover.foreground', '#ffffff');

  const sideNavFg = getThemeColor(theme, 'sidebar.nav.foreground', text);
  const sideNavHoverBg = getThemeColor(theme, 'sidebar.nav.hover.background', selection);
  const sideNavSelectedBg = getThemeColor(theme, 'sidebar.nav.selected.background', selection);
  const sideNavSelectedBorder = getThemeColor(theme, 'sidebar.nav.selected.border', cursor);

  const dialogBg = getThemeColor(theme, 'dialog.background', selection);
  const dialogBorder = getThemeColor(theme, 'dialog.border', selection);
  const dialogHeaderBg = getThemeColor(theme, 'dialog.header.background', bg);
  const dialogHeaderFg = getThemeColor(theme, 'dialog.header.foreground', cursor);

  const splitDividerBg = getThemeColor(theme, 'terminal.splitpane.divider.background', selection);
  const splitDividerHover = getThemeColor(theme, 'terminal.splitpane.divider.hover', cursor);

  // Terminal workspace: tabs, panes, dividers, scrollbars
  const paneBg = getThemeColor(theme, 'terminal.pane.background', bg);
  const paneBorder = getThemeColor(theme, 'terminal.pane.border', selection);
  const paneHeaderBg = getThemeColor(theme, 'terminal.pane.header.background', selection);
  const paneHeaderBorder = getThemeColor(theme, 'terminal.pane.header.border', selection);
  const paneHeaderFg = getThemeColor(theme, 'terminal.pane.header.foreground', text);
  const scrollThumb = getThemeColor(theme, 'scrollbar.thumb', selection);
  const scrollThumbHover = getThemeColor(theme, 'scrollbar.thumb.hover', cursor);
  const paneBtnFg = getThemeColor(theme, 'terminal.pane.header.button.foreground', text);
  const paneBtnHoverBg = getThemeColor(theme, 'terminal.pane.header.button.hover.background', selection);
  const paneBtnHoverFg = getThemeColor(theme, 'terminal.pane.header.button.hover.foreground', cursor);

  // Toolbar / dropdown colors (mirrors ThemeApplicator.java opacities)
  const dropListBg = getThemeColor(theme, 'dropdown.list.background', bg);
  const dropListBorder = getThemeColor(theme, 'dropdown.list.border', selection);
  const dropItemBg = getThemeColor(theme, 'dropdown.item.background', bg);
  const dropItemFg = getThemeColor(theme, 'dropdown.item.foreground', text);
  const dropHoverBg = getThemeColor(theme, 'dropdown.item.hover.background', selection);
  const dropHoverFg = getThemeColor(theme, 'dropdown.item.hover.foreground', cursor);
  const dropScrollThumb = getThemeColor(theme, 'dropdown.scrollbar.thumb', selection);
  const dropScrollThumbHover = getThemeColor(theme, 'dropdown.scrollbar.thumb.hover', cursor);

  // Dialog (modal) colors - ThemeApplicator.java ".dialog-pane ..." rules
  const inputBorder = getThemeColor(theme, 'controls.input.border', bg);
  const inputFg = getThemeColor(theme, 'controls.input.foreground', text);
  const cpBg = getThemeColor(theme, 'controls.colorpicker.background', bg);
  const cpBorder = getThemeColor(theme, 'controls.colorpicker.border', selection);

  // Formatted backgrounds (solid or gradient)
  let hexWinBg = toRgba(winBg, appWinBgOpacity);
  if (gradientsEnabled) {
    const winBgStart = getThemeColor(theme, 'app.window.background.gradient.start', winBg);
    const winBgEnd = getThemeColor(theme, 'app.window.background.gradient.end', bg);
    hexWinBg = getGradientStyle(winBgStart, appWinBgOpacity, winBgEnd, appWinBgOpacity, 'to bottom', '10% 90%');
  }

  let hexSideBg = toRgba(sideBg, sidebarBgOpacity);
  if (gradientsEnabled) {
    const sideBgStart = getThemeColor(theme, 'sidebar.background.gradient.start', sideBg);
    const sideBgEnd = getThemeColor(theme, 'sidebar.background.gradient.end', bg);
    hexSideBg = getGradientStyle(sideBgStart, sidebarBgOpacity, sideBgEnd, sidebarBgOpacity, 'to bottom', '20% 80%');
  }

  let rgbaDialogBg = toRgba(dialogBg, 1.0);
  if (gradientsEnabled) {
    const dialogBgStart = getThemeColor(theme, 'dialog.background.gradient.start', dialogBg);
    const dialogBgEnd = getThemeColor(theme, 'dialog.background.gradient.end', bg);
    rgbaDialogBg = getGradientStyle(dialogBgStart, 1.0, dialogBgEnd, 1.0, 'to bottom', '100% 0%');
  }

  const css = `
    html, body, #root, .root, .dashboard-view {
      background: ${hexWinBg} !important;
      color: ${cardsItemTitle} !important;
    }
    .custom-title-bar {
      background-color: ${toRgba(titleBg, titleBgOpacity)} !important;
      border-bottom: 1px solid ${toRgba(titleBorder, titleBorderOpacity)} !important;
    }
    .title-btn {
      color: ${titleBtnFg} !important;
    }
    .title-btn:hover {
      background-color: ${toRgba(text, 0.15)} !important;
      color: ${text} !important;
    }
    .title-btn-close, .title-btn-close .codicon { color: ${text} !important; }
    .title-btn-close:hover { background-color: var(--accent-red) !important; }
    .title-btn-close:hover, .title-btn-close:hover .codicon { color: #ffffff !important; }
    .top-bar {
      background-color: ${toRgba(toolBg, toolbarBgOpacity)} !important;
      border-bottom: 1px solid ${toRgba(toolBorder, toolbarBorderOpacity)} !important;
    }
    .slim-nav-rail {
      background: ${hexSideBg} !important;
      border-right: 1px solid ${toRgba(sideBorder, sidebarBorderOpacity)} !important;
    }
    .nav-button {
      color: ${sideNavFg} !important;
    }
    .nav-button:hover {
      background-color: ${toRgba(sideNavHoverBg, 0.15)} !important;
      color: ${sideNavFg} !important;
    }
    .nav-button.selected {
      background-color: ${toRgba(sideNavSelectedBg, 0.15)} !important;
      color: ${sideNavSelectedBorder} !important;
      border-left: 3px solid ${sideNavSelectedBorder} !important;
    }
    .sidebar {
      background: ${hexSideBg} !important;
      border-right: 1px solid ${toRgba(sideBorder, sidebarBorderOpacity)} !important;
    }
    .button, button.button {
      background-color: ${toRgba(btnBg, 1.0)} !important;
      border: 1px solid ${toRgba(btnBorder, 1.0)} !important;
      color: ${btnFg} !important;
    }
    .button:hover, button.button:hover {
      background-color: ${toRgba(btnHoverBg, 0.15)} !important;
      border-color: ${toRgba(btnHoverBorder, 1.0)} !important;
      color: ${btnFg} !important;
    }
    .button.button-outlined:not(:hover), button.button.button-outlined:not(:hover) {
      border-color: ${blendOver(btnHoverBorder, btnBg, 0.55)} !important;
    }
    .sidebar-tab-button {
      background-color: ${toRgba(btnBg, 1.0)} !important;
      border: 1px solid ${toRgba(btnBorder, 1.0)} !important;
      color: ${btnFg} !important;
    }
    .sidebar-tab-button:hover {
      background-color: ${toRgba(btnHoverBg, 0.15)} !important;
      border-color: ${toRgba(btnHoverBorder, 1.0)} !important;
      color: ${btnHoverFg} !important;
    }
    .sidebar-tab-button.selected {
      background-color: ${toRgba(cardsSelectedBg, 1.0)} !important;
      border-color: ${sideNavSelectedBorder} !important;
      color: ${sideNavSelectedBorder} !important;
    }
    .dashboard-package-section {
      background-color: ${toRgba(pkgBg, 0.3)} !important;
      border: 1px solid ${toRgba(pkgBorder, 1.0)} !important;
    }
    /* The sidebar sits on a different background than the dashboard, so fill the card with the
       colour the dashboard card actually ends up as (package colour at 30% over the window background) */
    .sidebar-package-card {
      background-color: ${blendOver(pkgBg, winBg, 0.3)} !important;
      border: 1px solid ${toRgba(pkgBorder, 1.0)} !important;
    }
    .host-card, .snippet-card, .highlight-card, .session-cell {
      background-color: ${toRgba(cardsItemBg, 0.5)} !important;
      border: 1px solid ${toRgba(cardsItemBorder, 1.0)} !important;
    }
    .host-card:hover, .snippet-card:hover, .highlight-card:hover, .session-cell:hover {
      background-color: ${toRgba(cardsHoverBg, 0.15)} !important;
      border-color: ${toRgba(cardsHoverBorder, 1.0)} !important;
    }
    .host-card.selected, .snippet-card.selected, .highlight-card.selected, .session-cell.selected {
      background-color: ${toRgba(cardsSelectedBg, 1.0)} !important;
      border-color: ${toRgba(cardsSelectedBorder, 1.0)} !important;
      box-shadow: 0 0 8px ${toRgba(cardsSelectedGlow, 0.4)} !important;
    }
    .host-badge, .snippet-badge {
      background-color: ${toRgba(cardsBadgeBg, 0.15)} !important;
      color: ${cardsBadgeFg} !important;
    }
    .host-card:hover .host-badge, .snippet-card:hover .snippet-badge {
      background-color: ${toRgba(cardsBadgeHoverBg, 1.0)} !important;
      color: ${cardsBadgeHoverFg} !important;
    }
    .host-card.selected .host-badge, .snippet-card.selected .snippet-badge {
      background-color: ${toRgba(cardsBadgeSelectedBg, 1.0)} !important;
      color: ${cardsBadgeSelectedFg} !important;
    }
    .host-name, .snippet-title {
      color: ${cardsItemTitle} !important;
    }
    .host-username, .snippet-preview {
      color: ${cardsItemSub} !important;
    }
    .tab-pane .tab-header-area .tab-header-background, div[style*="backgroundColor: '#11172a'"], div[style*="background-color: #11172a"] {
      background-color: ${headerBg} !important;
    }
    .tab {
      background-color: ${tabInactiveBg} !important;
      color: ${tabInactiveFg} !important;
    }
    .tab:hover {
      background-color: ${tabHoverBg} !important;
    }
    .tab.selected, div[style*="borderTop: '2px solid #00adb5'"] {
      background-color: ${tabActiveBg} !important;
      border-top-color: ${tabActiveBorder} !important;
      color: ${tabActiveFg} !important;
    }
    .button.pane-header-btn, button.button.pane-header-btn {
      background-color: transparent !important;
      border-color: transparent !important;
      color: ${cursor} !important;
    }
    .button.pane-header-btn .codicon { color: inherit !important; }
    .button.pane-header-btn:hover, button.button.pane-header-btn:hover {
      background-color: ${toRgba(text, 0.18)} !important;
      color: ${cursor} !important;
    }
    .button.pane-header-btn:active, button.button.pane-header-btn:active {
      background-color: ${toRgba(text, 0.32)} !important;
      transform: scale(0.92);
    }
    ::-webkit-scrollbar-thumb {
      background: ${toRgba(scrollThumb, 0.3)} !important;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: ${toRgba(scrollThumbHover, 0.6)} !important;
    }
    input[type="text"], input[type="password"], select, textarea {
      background-color: ${toRgba(searchBg, 0.5)} !important;
      border: 1px solid ${searchBorder} !important;
      color: ${searchFg} !important;
    }
    input[type="text"]:focus, input[type="password"]:focus, select:focus, textarea:focus {
      background-color: ${searchActiveBg} !important;
      border-color: ${searchActiveBorder} !important;
    }
    input[type="text"]::placeholder, input[type="password"]::placeholder, textarea::placeholder {
      color: ${toRgba(text, 0.6)} !important;
    }
    .modal-content, .dialog-pane {
      background: ${rgbaDialogBg} !important;
      border: 1px solid ${toRgba(dialogBorder, 1.0)} !important;
    }
    .modal-header {
      background-color: ${toRgba(dialogHeaderBg, 0.5)} !important;
      color: ${dialogHeaderFg} !important;
    }
    .modal-overlay {
      background-color: rgba(0, 0, 0, 0.55) !important;
      backdrop-filter: none !important;
    }
    .modal-content {
      border-radius: 8px !important;
      box-shadow: 0 5px 20px rgba(0, 0, 0, 0.6) !important;
    }
    .modal-header {
      background-color: ${toRgba(dialogHeaderBg, 0.5)} !important;
      color: ${dialogHeaderFg} !important;
      border-bottom: none !important;
      border-radius: 8px 8px 0 0 !important;
      padding: 0 0 0 15px !important;
      height: 38px;
      box-sizing: border-box;
    }
    .modal-header > div, .modal-header > span {
      color: ${dialogHeaderFg} !important;
      font-size: 14px !important;
      font-weight: bold !important;
    }
    .modal-header .title-btn-close {
      width: 46px !important;
      height: 38px !important;
      border-radius: 0 8px 0 0 !important;
    }
    .modal-content label, .modal-content .form-group label {
      color: ${labelFg} !important;
      font-size: 12px !important;
      font-weight: normal !important;
      text-transform: none !important;
    }
    .modal-content input[type="text"], .modal-content input[type="password"],
    .modal-content input[type="number"], .modal-content textarea {
      background-color: ${inputBorder} !important;
      border: 1px solid ${inputBorder} !important;
      color: ${inputFg} !important;
    }
    .modal-content input[type="text"]:focus, .modal-content input[type="password"]:focus,
    .modal-content input[type="number"]:focus, .modal-content textarea:focus {
      background-color: ${inputBorder} !important;
      border-color: ${inputBorder} !important;
    }
    .modal-content input::placeholder, .modal-content textarea::placeholder {
      color: ${toRgba(inputFg, 0.45)} !important;
    }
    .modal-content input[type="checkbox"] {
      appearance: none;
      -webkit-appearance: none;
      position: relative;
      width: 16px;
      height: 16px;
      margin: 0;
      flex: none;
      background-color: ${inputBorder};
      border: 1px solid ${inputBorder};
      border-radius: 3px;
      cursor: pointer;
    }
    .modal-content input[type="checkbox"]:focus { border-color: ${termCursor}; outline: none; }
    .modal-content input[type="checkbox"]:checked::after {
      content: '';
      position: absolute;
      left: 4px;
      top: 0px;
      width: 4px;
      height: 9px;
      border: solid ${termCursor};
      border-width: 0 2px 2px 0;
      transform: rotate(45deg);
    }
    .modal-content input[type="color"] {
      background-color: ${cpBg} !important;
      border: 1px solid ${cpBorder} !important;
      border-radius: 4px;
    }
    .modal-footer {
      background-color: transparent !important;
      border-top: none !important;
      padding: 10px 15px !important;
      gap: 10px !important;
    }
    .app-title {
      color: #ffffff !important;
      text-shadow: 2px 2px 0px ${plusHoverFg} !important;
    }
  `;

  // Inject into document <head>
  let styleEl = document.getElementById('tinsider-dynamic-theme') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'tinsider-dynamic-theme';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;

  // Also set CSS variables for safety
  const root = document.documentElement;
  root.style.setProperty('--bg-primary', bg);
  root.style.setProperty('--bg-secondary', selection);
  root.style.setProperty('--bg-header', headerBg);
  root.style.setProperty('--bg-card', toRgba(cardsItemBg, 0.5));
  root.style.setProperty('--bg-card-hover', toRgba(cardsHoverBg, 0.15));
  root.style.setProperty('--border-color', toRgba(winBorder, 1.0));
  root.style.setProperty('--border-card', toRgba(cardsItemBorder, 1.0));
  root.style.setProperty('--border-accent', cursor);
  root.style.setProperty('--accent-cyan', cursor);
  // Use the theme's ANSI red, but only when it really is red (some themes use a non-red slot there)
  const ansiRed = theme.ansiColors && theme.ansiColors[1] ? toHex(theme.ansiColors[1], '#ff5555') : '';
  const redRgb = ansiRed ? hexToRgb(ansiRed) : null;
  const isRedish = !!redRgb && redRgb.r > 120 && redRgb.r > redRgb.g + 40 && redRgb.r > redRgb.b + 40;
  root.style.setProperty('--accent-red', isRedish ? ansiRed : '#ff5555');
  root.style.setProperty('--accent-cyan-glow', `${cursor}66`);
  root.style.setProperty('--text-primary', text);
  root.style.setProperty('--text-title', cardsItemTitle);
  root.style.setProperty('--text-secondary', cardsItemSub);
  root.style.setProperty('--tab-header-bg', headerBg);
  root.style.setProperty('--tab-header-border', winBorder);
  root.style.setProperty('--tab-inactive-bg', tabInactiveBg);
  root.style.setProperty('--tab-inactive-fg', tabInactiveFg);
  root.style.setProperty('--tab-active-bg', tabActiveBg);
  root.style.setProperty('--tab-active-fg', tabActiveFg);
  root.style.setProperty('--tab-active-border', tabActiveBorder);
  root.style.setProperty('--tab-hover-bg', tabHoverBg);
  root.style.setProperty('--tab-plus-bg', toolBg);
  root.style.setProperty('--tab-plus-fg', plusFg);
  root.style.setProperty('--empty-pane-bg', getThemeColor(theme, 'terminal.pane.empty.background', selection));
  root.style.setProperty('--empty-pane-border', getThemeColor(theme, 'terminal.pane.empty.border', cursor));
  root.style.setProperty('--empty-pane-title', getThemeColor(theme, 'terminal.pane.empty.title', cursor));
  root.style.setProperty('--empty-pane-desc', getThemeColor(theme, 'terminal.pane.empty.description', text));
  root.style.setProperty('--empty-pane-btn-bg', getThemeColor(theme, 'terminal.pane.empty.button.background', selection));
  root.style.setProperty('--empty-pane-btn-fg', getThemeColor(theme, 'terminal.pane.empty.button.foreground', text));
  root.style.setProperty('--empty-pane-btn-hover-bg', getThemeColor(theme, 'terminal.pane.empty.button.hover.background', cursor));
  root.style.setProperty('--empty-pane-btn-hover-fg', getThemeColor(theme, 'terminal.pane.empty.button.hover.foreground', bg));
  root.style.setProperty('--tab-plus-hover-bg', plusHoverBg);
  root.style.setProperty('--tab-plus-hover-fg', plusHoverFg);
  root.style.setProperty('--tab-plus-border', toolBorder);
  root.style.setProperty('--pane-bg', paneBg);
  root.style.setProperty('--pane-border', paneBorder);
  root.style.setProperty('--pane-header-bg', paneHeaderBg);
  root.style.setProperty('--pane-header-border', paneHeaderBorder);
  root.style.setProperty('--pane-header-fg', paneHeaderFg);
  root.style.setProperty('--pane-active-border', tabActiveBorder);
  root.style.setProperty('--pane-active-fg', tabActiveFg);
  root.style.setProperty('--split-pane-bg', toRgba(getThemeColor(theme, 'terminal.splitpane.background', bg), 1.0));
  root.style.setProperty('--divider-bg', splitDividerBg);
  root.style.setProperty('--divider-hover', splitDividerHover);
  root.style.setProperty('--scrollbar-thumb', toRgba(scrollThumb, 0.3));
  root.style.setProperty('--scrollbar-thumb-hover', toRgba(scrollThumbHover, 0.6));
  const setBtnVars = (n: string, bgC: string, bC: string, fg: string, hBg: string, hB: string, hFg: string, aBg: string, aB: string, aFg: string, o: number[]) => {
    root.style.setProperty('--' + n + '-bg', toRgba(bgC, o[0]));
    root.style.setProperty('--' + n + '-border', toRgba(bC, o[1]));
    root.style.setProperty('--' + n + '-fg', fg);
    root.style.setProperty('--' + n + '-hover-bg', toRgba(hBg, 1.0));
    root.style.setProperty('--' + n + '-hover-border', toRgba(hB, 1.0));
    root.style.setProperty('--' + n + '-hover-fg', hFg);
    root.style.setProperty('--' + n + '-active-bg', toRgba(aBg, 0.5));
    root.style.setProperty('--' + n + '-active-border', toRgba(aB, 0.5));
    root.style.setProperty('--' + n + '-active-fg', aFg);
  };
  setBtnVars('tbtoggle', toggleBg, toggleBorder, toggleFg, toggleHoverBg, toggleHoverBorder, toggleHoverFg, toggleActiveBg, toggleActiveBorder, toggleActiveFg, [0.5, 0.1]);
  setBtnVars('tbhome', homeBg, homeBorder, homeFg, homeHoverBg, homeHoverBorder, homeHoverFg, homeActiveBg, homeActiveBorder, homeActiveFg, [0.5, 0.1]);
  setBtnVars('tbsettings', settingsBg, settingsBorder, settingsFg, settingsHoverBg, settingsHoverBorder, settingsHoverFg, settingsActiveBg, settingsActiveBorder, settingsActiveFg, [0.5, 0.1]);
  setBtnVars('tbzoom', zoomBg, zoomBorder, zoomFg, zoomHoverBg, zoomHoverBorder, zoomHoverFg, zoomActiveBg, zoomActiveBorder, zoomActiveFg, [0.5, 0.5]);
  root.style.setProperty('--label-fg', labelFg);
  root.style.setProperty('--combo-bg', comboBg);
  root.style.setProperty('--combo-fg', comboFg);
  root.style.setProperty('--combo-hover-bg', toRgba(btnHoverBg, 0.15));
  root.style.setProperty('--drop-list-bg', dropListBg);
  root.style.setProperty('--drop-list-border', dropListBorder);
  root.style.setProperty('--drop-item-fg', dropItemFg);
  root.style.setProperty('--drop-item-bg', dropHoverBg);
  root.style.setProperty('--drop-item-hover-bg', toRgba(dropItemBg, 0.5));
  root.style.setProperty('--drop-hover-fg', dropHoverFg);
  root.style.setProperty('--drop-scroll-thumb', toRgba(dropScrollThumb, 0.4));
  root.style.setProperty('--drop-scroll-thumb-hover', toRgba(dropScrollThumbHover, 0.7));
  root.style.setProperty('--search-bg', toRgba(searchBg, 0.5));
  root.style.setProperty('--search-fg', searchFg);
  root.style.setProperty('--search-border', searchBorder);
  root.style.setProperty('--search-active-bg', searchActiveBg);
  root.style.setProperty('--search-active-border', searchActiveBorder);
  root.style.setProperty('--no-match-fg', cardsItemSub);
  root.style.setProperty('--menu-bg', winBg);
  root.style.setProperty('--menu-border', winBorder);
  root.style.setProperty('--menu-fg', plusFg);
  root.style.setProperty('--menu-hover-bg', tabHoverBg);
  root.style.setProperty('--menu-hover-fg', plusHoverFg);
  // Sidebar highlight packages / cards (ThemeApplicator.java: package-titled-pane, highlight-sidebar-card)
  const pkgBgActive = getThemeColor(theme, 'sidebar.package.background.active', selection);
  const pkgBgInactive = getThemeColor(theme, 'sidebar.package.background.inactive', bg);
  const sideContentBg = getThemeColor(theme, 'sidebar.package.content.background', bg);
  const hlBg = getThemeColor(theme, 'highlights.sidebar.toggle.background', bg);
  const hlFg = getThemeColor(theme, 'highlights.sidebar.toggle.foreground', text);
  const hlActiveFg = getThemeColor(theme, 'highlights.sidebar.toggle.active.foreground', cursor);
  const hlHoverBg = getThemeColor(theme, 'highlights.sidebar.toggle.hover.background', selection);
  const hlHoverBorder = getThemeColor(theme, 'highlights.sidebar.toggle.hover.border', cursor);
  const hlActiveBg = getThemeColor(theme, 'highlights.sidebar.toggle.active.background', selection);
  const hlActiveBorder = getThemeColor(theme, 'highlights.sidebar.toggle.active.border', selection);
  const setv = (n: string, v: string) => root.style.setProperty(n, v);
  setv('--pkg-hdr-bg', toRgba(pkgBgInactive, 0.3));
  setv('--pkg-hdr-bg-active', toRgba(pkgBgActive, 0.15));
  setv('--pkg-hdr-border', toRgba(cardsItemBorder, 1.0));
  setv('--pkg-hdr-hover-bg', toRgba(cardsHoverBg, 0.15));
  setv('--pkg-hdr-hover-border', toRgba(cardsHoverBorder, 1.0));
  setv('--pkg-icon', getThemeColor(theme, 'highlights.sidebar.package.icon', cursor));
  setv('--pkg-icon-hover', getThemeColor(theme, 'highlights.sidebar.package.icon.hover', cursor));
  setv('--pkg-icon-active', getThemeColor(theme, 'highlights.sidebar.package.icon.active', cursor));
  setv('--pkg-title', getThemeColor(theme, 'highlights.sidebar.package.title', text));
  setv('--pkg-title-hover', getThemeColor(theme, 'highlights.sidebar.package.title.hover', text));
  setv('--pkg-title-active', getThemeColor(theme, 'highlights.sidebar.package.title.active', text));
  setv('--pkg-eye-active', getThemeColor(theme, 'highlights.sidebar.package.eye.active', cursor));
  setv('--pkg-eye-inactive', getThemeColor(theme, 'highlights.sidebar.package.eye.inactive', selection));
  setv('--pkg-content-bg', toRgba(sideContentBg, 0.15));
  setv('--pkg-content-border', toRgba(sideBorder, 1.0));
  setv('--pkg-arrow', termCursor);
  setv('--hl-card-bg', toRgba(hlBg, 0.5));
  setv('--hl-card-border', toRgba(sideBorder, 1.0));
  setv('--hl-card-hover-bg', toRgba(hlHoverBg, 0.15));
  setv('--hl-card-hover-border', toRgba(hlHoverBorder, 1.0));
  setv('--hl-card-active-bg', toRgba(hlActiveBg, 0.25));
  setv('--hl-card-active-border', toRgba(hlActiveBorder, 0.75));
  setv('--hl-fg', hlFg);
  setv('--hl-active-fg', hlActiveFg);
  setv('--hl-eye-inactive', getThemeColor(theme, 'highlights.sidebar.toggle.eye.inactive', text));
  setv('--hl-eye-active', getThemeColor(theme, 'highlights.sidebar.toggle.eye.active', cursor));
  setv('--hl-btn-bg', toRgba(getThemeColor(theme, 'controls.snippet.hover.btn.background', bg), 1.0));
  setv('--hl-btn-border', toRgba(getThemeColor(theme, 'controls.snippet.hover.btn.border', selection), 0.3));
  setv('--hl-btn-on-bg', getThemeColor(theme, 'controls.snippet.hover.btn.hover.background', selection));
  setv('--snip-btn-fg', getThemeColor(theme, 'controls.snippet.hover.btn.foreground', text));
  setv('--snip-btn-hover-fg', getThemeColor(theme, 'controls.snippet.hover.btn.hover.foreground', cursor));
  setv('--hl-btn-on-border', getThemeColor(theme, 'controls.snippet.hover.btn.hover.border', cursor));
  setv('--hl-btn-on-fg', cursor);
}
