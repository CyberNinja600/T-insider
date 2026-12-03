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
      background-color: ${titleBtnHoverBg} !important;
      color: ${titleBtnHoverFg} !important;
    }
    .title-btn-close:hover {
      background-color: ${titleCloseHoverBg} !important;
      color: ${titleCloseHoverFg} !important;
    }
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
    input[type="text"], input[type="password"], select, textarea {
      background-color: ${toRgba(searchBg, 0.5)} !important;
      border: 1px solid ${searchBorder} !important;
      color: ${searchFg} !important;
    }
    input[type="text"]:focus, input[type="password"]:focus, select:focus, textarea:focus {
      background-color: ${searchActiveBg} !important;
      border-color: ${searchActiveBorder} !important;
    }
    .modal-content, .dialog-pane {
      background: ${rgbaDialogBg} !important;
      border: 1px solid ${toRgba(dialogBorder, 1.0)} !important;
    }
    .modal-header {
      background-color: ${toRgba(dialogHeaderBg, 0.5)} !important;
      color: ${dialogHeaderFg} !important;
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
  root.style.setProperty('--accent-cyan-glow', `${cursor}66`);
  root.style.setProperty('--text-primary', text);
  root.style.setProperty('--text-title', cardsItemTitle);
  root.style.setProperty('--text-secondary', cardsItemSub);
}

