/* Context-aware Windows-first keyboard shortcut manager for TALK11 Studio. */
(function () {
  'use strict';

  const STORAGE_KEY = 'talk11.keyboardShortcuts.v1';
  const BUILT_IN_PRESETS = ['capcut', 'premiere', 'davinci'];
  const PRESET_LABELS = {
    capcut: 'CapCut',
    premiere: 'Adobe Premiere Pro',
    davinci: 'DaVinci Resolve',
    custom: 'Custom'
  };
  const COMMANDS = [
    { id: 'delete', label: 'Delete selected clip or object', category: 'Basic', context: 'global' },
    { id: 'copy', label: 'Copy selected timeline items', category: 'Basic', context: 'global' },
    { id: 'paste', label: 'Paste timeline items', category: 'Basic', context: 'global' },
    { id: 'cut', label: 'Cut selected timeline items', category: 'Basic', context: 'global' },
    { id: 'undo', label: 'Undo', category: 'Basic', context: 'global' },
    { id: 'redo', label: 'Redo', category: 'Basic', context: 'global' },
    { id: 'selectAll', label: 'Select all timeline items', category: 'Basic', context: 'global' },
    { id: 'save', label: 'Save project', category: 'Basic', context: 'global' },
    { id: 'cancel', label: 'Cancel / close current operation', category: 'Basic', context: 'global' },
    { id: 'confirm', label: 'Confirm current operation', category: 'Basic', context: 'modal' },
    { id: 'playPause', label: 'Play / Pause', category: 'Playback', context: 'global' },
    { id: 'bladeTool', label: 'Blade / Razor tool', category: 'Editing', context: 'global' },
    { id: 'selectionTool', label: 'Selection tool', category: 'Editing', context: 'global' },
    { id: 'rippleTool', label: 'Ripple Edit tool', category: 'Editing', context: 'global' },
    { id: 'rateTool', label: 'Rate Stretch / playback speed tool', category: 'Editing', context: 'global' },
    { id: 'trimTool', label: 'Trim tool', category: 'Editing', context: 'global' },
    { id: 'textTool', label: 'Text / Subtitle authoring tool', category: 'Editing', context: 'global' },
    { id: 'trackSelectTool', label: 'Track Select tool', category: 'Editing', context: 'global' },
    { id: 'rollingTool', label: 'Rolling Edit tool', category: 'Editing', context: 'global' },
    { id: 'slipTool', label: 'Slip tool', category: 'Editing', context: 'global' },
    { id: 'slideTool', label: 'Slide tool', category: 'Editing', context: 'global' },
    { id: 'handTool', label: 'Hand / Pan tool', category: 'Editing', context: 'global' },
    { id: 'zoomTool', label: 'Zoom tool', category: 'Editing', context: 'global' },
    { id: 'framePrev', label: 'Previous frame', category: 'Timeline', context: 'global' },
    { id: 'frameNext', label: 'Next frame', category: 'Timeline', context: 'global' },
    { id: 'editPrev', label: 'Previous edit point', category: 'Timeline', context: 'global' },
    { id: 'editNext', label: 'Next edit point', category: 'Timeline', context: 'global' },
    { id: 'timelineStart', label: 'Go to timeline start', category: 'Timeline', context: 'global' },
    { id: 'timelineEnd', label: 'Go to timeline end', category: 'Timeline', context: 'global' },
    { id: 'pagePrev', label: 'Navigate timeline backward', category: 'Timeline', context: 'global' },
    { id: 'pageNext', label: 'Navigate timeline forward', category: 'Timeline', context: 'global' },
    { id: 'zoomIn', label: 'Zoom timeline in', category: 'Timeline', context: 'global' },
    { id: 'zoomOut', label: 'Zoom timeline out', category: 'Timeline', context: 'global' },
    { id: 'zoomWheel', label: 'Zoom timeline with Ctrl + mouse wheel', category: 'Timeline', context: 'timeline', gesture: 'Ctrl + Mouse Wheel' },
    { id: 'scrollWheel', label: 'Scroll timeline with Shift + mouse wheel', category: 'Timeline', context: 'timeline', gesture: 'Shift + Mouse Wheel' },
    { id: 'playReverse', label: 'Play in reverse', category: 'Playback', context: 'global' },
    { id: 'playStop', label: 'Stop playback', category: 'Playback', context: 'global' },
    { id: 'playForward', label: 'Play forward', category: 'Playback', context: 'global' },
    { id: 'playSlower', label: 'Slow playback', category: 'Playback', context: 'global' },
    { id: 'playFaster', label: 'Increase playback speed', category: 'Playback', context: 'global' },
    { id: 'markIn', label: 'Mark In point', category: 'Playback', context: 'global' },
    { id: 'markOut', label: 'Mark Out point', category: 'Playback', context: 'global' },
    { id: 'split', label: 'Split clip at playhead', category: 'Clip', context: 'global' },
    { id: 'splitAll', label: 'Split media and subtitle clips at playhead', category: 'Clip', context: 'global' },
    { id: 'duplicate', label: 'Duplicate selected clip', category: 'Clip', context: 'global' },
    { id: 'rippleDelete', label: 'Ripple delete selected clip', category: 'Clip', context: 'global' },
    { id: 'speedDuration', label: 'Speed / duration', category: 'Clip', context: 'global' },
    { id: 'marker', label: 'Add / remove timeline marker', category: 'Clip', context: 'global' },
    { id: 'altDragDuplicate', label: 'Duplicate clip by Alt-dragging', category: 'Clip', context: 'timeline', gesture: 'Alt + Drag' },
    { id: 'snap', label: 'Toggle timeline snapping', category: 'Timeline', context: 'global' },
    { id: 'fitTimeline', label: 'Fit timeline to window', category: 'Timeline', context: 'global' },
    { id: 'trimLeft', label: 'Ripple trim left to playhead', category: 'Editing', context: 'global' },
    { id: 'trimRight', label: 'Ripple trim right to playhead', category: 'Editing', context: 'global' },
    { id: 'compound', label: 'Create compound clip', category: 'Clip', context: 'global' },
    { id: 'ungroup', label: 'Ungroup / distribute clips', category: 'Clip', context: 'global' },
    { id: 'restart', label: 'Restart timeline', category: 'Timeline', context: 'global' },
    { id: 'panelNext', label: 'Next panel', category: 'Navigation', context: 'global' },
    { id: 'panelPrev', label: 'Previous panel', category: 'Navigation', context: 'global' },
    { id: 'fullscreen', label: 'Match frame / Fullscreen viewer', category: 'Navigation', context: 'global' },
    { id: 'maximizePanel', label: 'Maximize panel under pointer', category: 'Navigation', context: 'global' },
    { id: 'uiZoomIn', label: 'UI / timeline zoom in', category: 'Navigation', context: 'global' },
    { id: 'uiZoomOut', label: 'UI / timeline zoom out', category: 'Navigation', context: 'global' },
    { id: 'textBold', label: 'Bold selected text', category: 'Text', context: 'text' },
    { id: 'textItalic', label: 'Italic selected text', category: 'Text', context: 'text' },
    { id: 'textLarger', label: 'Increase text size', category: 'Text', context: 'text' },
    { id: 'textSmaller', label: 'Decrease text size', category: 'Text', context: 'text' },
    { id: 'nudgeLeft', label: 'Nudge clip left', category: 'Precision', context: 'global' },
    { id: 'nudgeRight', label: 'Nudge clip right', category: 'Precision', context: 'global' },
    { id: 'nudgeManyLeft', label: 'Nudge clip left several frames', category: 'Precision', context: 'global' },
    { id: 'nudgeManyRight', label: 'Nudge clip right several frames', category: 'Precision', context: 'global' },
    { id: 'trackUp', label: 'Move clip to track above', category: 'Precision', context: 'global' },
    { id: 'trackDown', label: 'Move clip to track below', category: 'Precision', context: 'global' },
    { id: 'help', label: 'Open keyboard shortcuts settings', category: 'Navigation', context: 'global' },
    { id: 'export', label: 'Open export', category: 'Basic', context: 'global' }
  ];

  const DEFAULTS = {
    capcut: {
      delete: ['Backspace', 'Delete'], copy: ['Ctrl+C'], paste: ['Ctrl+V'], cut: ['Ctrl+X'],
      undo: ['Ctrl+Z'], redo: ['Ctrl+Shift+Z', 'Ctrl+Y'], selectAll: ['Ctrl+A'], save: ['Ctrl+S'],
      cancel: ['Escape'], confirm: ['Enter'], playPause: ['Space'],
      bladeTool: ['C', 'B'], selectionTool: ['V'], rippleTool: ['R'], rateTool: [], trimTool: [],
      textTool: ['T'], trackSelectTool: ['A'], rollingTool: ['N'], slipTool: ['Y'],
      slideTool: ['U'], handTool: ['H'], zoomTool: ['Z'],
      framePrev: ['ArrowLeft'], frameNext: ['ArrowRight'], editPrev: ['ArrowUp'],
      editNext: ['ArrowDown'], timelineStart: ['Home'], timelineEnd: ['End'],
      pagePrev: ['PageUp'], pageNext: ['PageDown'], zoomIn: ['Ctrl+Plus', 'Ctrl+Shift+Plus'],
      zoomOut: ['Ctrl+Minus'], zoomWheel: [], scrollWheel: [],
      playReverse: ['J'], playStop: ['K'], playForward: ['L'], playSlower: ['K J'],
      playFaster: ['J J', 'L L'], markIn: ['I'], markOut: ['O'],
      split: ['Ctrl+K', 'Ctrl+B'], splitAll: [], duplicate: ['Ctrl+D'],
      rippleDelete: ['Shift+Delete'], speedDuration: ['Ctrl+R'], marker: ['M'],
      altDragDuplicate: [], snap: ['S'], fitTimeline: ['Shift+Z'], trimLeft: ['Q'],
      trimRight: ['W'], compound: ['Alt+G'], ungroup: ['Alt+Shift+G'], restart: ['Shift+R'],
      panelNext: ['Tab'], panelPrev: ['Shift+Tab'], fullscreen: ['F'],
      maximizePanel: ['Backquote', 'Shift+Backquote'], uiZoomIn: [], uiZoomOut: [],
      textBold: ['Ctrl+B'], textItalic: ['Ctrl+I'], textLarger: ['Ctrl+Shift+>'],
      textSmaller: ['Ctrl+Shift+<'], nudgeLeft: ['Alt+ArrowLeft'], nudgeRight: ['Alt+ArrowRight'],
      nudgeManyLeft: ['Shift+ArrowLeft'], nudgeManyRight: ['Shift+ArrowRight'],
      trackUp: ['Alt+ArrowUp'], trackDown: ['Alt+ArrowDown'], help: ['Shift+?'], export: ['Ctrl+E']
    },
    premiere: {
      delete: ['Backspace', 'Delete'], copy: ['Ctrl+C'], paste: ['Ctrl+V'], cut: ['Ctrl+X'],
      undo: ['Ctrl+Z'], redo: ['Ctrl+Shift+Z'], selectAll: ['Ctrl+A'], save: ['Ctrl+S'],
      cancel: ['Escape'], confirm: ['Enter'], playPause: ['Space'],
      bladeTool: ['C'], selectionTool: ['V'], rippleTool: ['B'], rateTool: ['R'], trimTool: [],
      textTool: ['T'], trackSelectTool: ['A'], rollingTool: ['N'], slipTool: ['Y'],
      slideTool: ['U'], handTool: ['H'], zoomTool: ['Z'],
      framePrev: ['ArrowLeft'], frameNext: ['ArrowRight'], editPrev: ['ArrowUp'],
      editNext: ['ArrowDown'], timelineStart: ['Home'], timelineEnd: ['End'],
      pagePrev: ['PageUp'], pageNext: ['PageDown'], zoomIn: ['Ctrl+Plus', 'Ctrl+Shift+Plus'],
      zoomOut: ['Ctrl+Minus'], zoomWheel: [], scrollWheel: [],
      playReverse: ['J'], playStop: ['K'], playForward: ['L'], playSlower: ['K J'],
      playFaster: ['J J', 'L L'], markIn: ['I'], markOut: ['O'],
      split: ['Ctrl+K'], splitAll: ['Ctrl+Shift+K'], duplicate: ['Ctrl+D'],
      rippleDelete: ['Shift+Delete'], speedDuration: ['Ctrl+R'], marker: ['M'],
      altDragDuplicate: [], snap: [], fitTimeline: ['Shift+Z'], trimLeft: [],
      trimRight: [], compound: [], ungroup: [], restart: [],
      panelNext: ['Tab'], panelPrev: ['Shift+Tab'], fullscreen: ['F'],
      maximizePanel: ['Backquote', 'Shift+Backquote'], uiZoomIn: [], uiZoomOut: [],
      textBold: ['Ctrl+B'], textItalic: ['Ctrl+I'], textLarger: ['Ctrl+Shift+>'],
      textSmaller: ['Ctrl+Shift+<'], nudgeLeft: ['Alt+ArrowLeft'], nudgeRight: ['Alt+ArrowRight'],
      nudgeManyLeft: ['Shift+ArrowLeft'], nudgeManyRight: ['Shift+ArrowRight'],
      trackUp: ['Alt+ArrowUp'], trackDown: ['Alt+ArrowDown'], help: ['Shift+?'], export: ['Ctrl+M']
    },
    davinci: {
      delete: ['Backspace', 'Delete'], copy: ['Ctrl+C'], paste: ['Ctrl+V'], cut: ['Ctrl+X'],
      undo: ['Ctrl+Z'], redo: ['Ctrl+Shift+Z'], selectAll: ['Ctrl+A'], save: ['Ctrl+S'],
      cancel: ['Escape'], confirm: ['Enter'], playPause: ['Space'],
      bladeTool: ['B'], selectionTool: ['A'], rippleTool: ['R'], rateTool: [], trimTool: ['T'],
      textTool: [], trackSelectTool: [], rollingTool: ['N'], slipTool: ['Y'],
      slideTool: ['U'], handTool: ['H'], zoomTool: ['Z'],
      framePrev: ['ArrowLeft'], frameNext: ['ArrowRight'], editPrev: ['ArrowUp'],
      editNext: ['ArrowDown'], timelineStart: ['Home'], timelineEnd: ['End'],
      pagePrev: ['PageUp'], pageNext: ['PageDown'], zoomIn: ['Ctrl+Plus', 'Ctrl+Shift+Plus'],
      zoomOut: ['Ctrl+Minus'], zoomWheel: [], scrollWheel: [],
      playReverse: ['J'], playStop: ['K'], playForward: ['L'], playSlower: ['K J'],
      playFaster: ['J J', 'L L'], markIn: ['I'], markOut: ['O'],
      split: ['Ctrl+B'], splitAll: ['Ctrl+Shift+B'], duplicate: ['Ctrl+D'],
      rippleDelete: ['Shift+Delete'], speedDuration: ['Ctrl+R'], marker: ['M'],
      altDragDuplicate: [], snap: [], fitTimeline: ['Shift+Z'], trimLeft: [],
      trimRight: [], compound: [], ungroup: [], restart: [],
      panelNext: ['Tab'], panelPrev: ['Shift+Tab'], fullscreen: ['F'],
      maximizePanel: ['Backquote', 'Shift+Backquote'], uiZoomIn: [], uiZoomOut: [],
      textBold: ['Ctrl+B'], textItalic: ['Ctrl+I'], textLarger: ['Ctrl+Shift+>'],
      textSmaller: ['Ctrl+Shift+<'], nudgeLeft: ['Alt+ArrowLeft'], nudgeRight: ['Alt+ArrowRight'],
      nudgeManyLeft: ['Shift+ArrowLeft'], nudgeManyRight: ['Shift+ArrowRight'],
      trackUp: ['Alt+ArrowUp'], trackDown: ['Alt+ArrowDown'], help: ['Shift+?'], export: ['Ctrl+M']
    }
  };

  const COMMAND_BY_ID = new Map(COMMANDS.map(command => [command.id, command]));
  const clone = value => JSON.parse(JSON.stringify(value));
  const defaultMap = preset => Object.fromEntries(
    COMMANDS.map(command => [command.id, [...((DEFAULTS[preset] || {})[command.id] || [])]])
  );
  const state = {
    selectedPreset: 'capcut',
    maps: Object.fromEntries([...BUILT_IN_PRESETS, 'custom'].map(id => [id, defaultMap(id === 'custom' ? 'capcut' : id)])),
    customPresets: {}
  };
  const actions = Object.create(null);
  let modal;
  let captureCommandId = null;
  let lastPointerContext = 'global';
  let lastHoveredPanel = null;
  let sequence = [];
  let sequenceTimer = null;
  let pendingSequenceAction = null;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return;
      if (typeof saved.selectedPreset === 'string') state.selectedPreset = saved.selectedPreset;
      if (saved.maps && typeof saved.maps === 'object') {
        Object.keys(state.maps).forEach(id => {
          if (saved.maps[id] && typeof saved.maps[id] === 'object') {
            COMMANDS.forEach(command => {
              const keys = saved.maps[id][command.id];
              if (Array.isArray(keys)) {
                state.maps[id][command.id] = keys.filter(key => typeof key === 'string').slice(0, 4);
              }
            });
          }
        });
      }
      if (saved.customPresets && typeof saved.customPresets === 'object') {
        Object.entries(saved.customPresets).forEach(([id, profile]) => {
          if (/^custom-[a-z0-9-]+$/.test(id) && profile && typeof profile.name === 'string') {
            state.customPresets[id] = {
              name: profile.name.slice(0, 48),
              map: sanitizeMap(profile.map)
            };
          }
        });
      }
    } catch (error) {
      console.warn('Could not load keyboard shortcut settings:', error);
    }
    if (!getPresetIds().includes(state.selectedPreset)) state.selectedPreset = 'capcut';
  }

  function sanitizeMap(input) {
    const map = {};
    COMMANDS.forEach(command => {
      const keys = input && input[command.id];
      map[command.id] = Array.isArray(keys)
        ? keys.filter(key => typeof key === 'string' && key.length <= 64).slice(0, 4)
        : [];
    });
    return map;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error('Could not save keyboard shortcut settings:', error);
      if (typeof window.showToast === 'function') window.showToast('Không thể lưu cài đặt phím tắt.');
    }
  }

  function getPresetIds() {
    return [...BUILT_IN_PRESETS, 'custom', ...Object.keys(state.customPresets)];
  }

  function getPresetLabel(id) {
    return state.customPresets[id]?.name || PRESET_LABELS[id] || id;
  }

  function getCurrentMap() {
    return state.maps[state.selectedPreset] || state.customPresets[state.selectedPreset]?.map || state.maps.capcut;
  }

  function canonicalKey(value) {
    const aliases = {
      ' ': 'Space', Spacebar: 'Space', Esc: 'Escape', Del: 'Delete',
      Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp', Down: 'ArrowDown',
      '+': 'Plus', '=': 'Equal', '-': 'Minus', '_': 'Minus',
      '`': 'Backquote', '~': 'Backquote'
    };
    if (aliases[value]) return aliases[value];
    if (value.length === 1 && /[a-z]/i.test(value)) return value.toUpperCase();
    return value;
  }

  function normalizeShortcut(shortcut) {
    const parts = shortcut.split('+').filter(Boolean);
    const key = canonicalKey(parts.pop() || '');
    const modifiers = new Set(parts.map(part => {
      const lower = part.toLowerCase();
      if (lower === 'cmd' || lower === 'meta' || lower === 'command') return 'Meta';
      if (lower === 'ctrl' || lower === 'control') return 'Ctrl';
      if (lower === 'alt' || lower === 'option') return 'Alt';
      if (lower === 'shift') return 'Shift';
      return part;
    }));
    return [...['Ctrl', 'Alt', 'Shift', 'Meta'].filter(mod => modifiers.has(mod)), key].join('+');
  }

  function displayShortcut(shortcut) {
    return shortcut
      .replace(/\bCtrl\b/g, 'Ctrl')
      .replace(/\bArrowLeft\b/g, '←').replace(/\bArrowRight\b/g, '→')
      .replace(/\bArrowUp\b/g, '↑').replace(/\bArrowDown\b/g, '↓')
      .replace(/\bBackspace\b/g, 'Backspace').replace(/\bBackquote\b/g, '`')
      .replace(/\bPlus\b/g, '+').replace(/\bMinus\b/g, '-')
      .replace(/\bSpace\b/g, 'Space').replace(/\bEscape\b/g, 'Esc');
  }

  function eventKey(event) {
    if (event.code === 'Space') return 'Space';
    if (event.code === 'Backquote') return 'Backquote';
    const key = canonicalKey(event.key);
    return key;
  }

  function eventSignature(event) {
    const key = eventKey(event);
    if (!key || ['Control', 'Alt', 'Shift', 'Meta'].includes(key)) return '';
    const modifiers = [];
    if (event.ctrlKey) modifiers.push('Ctrl');
    if (event.altKey) modifiers.push('Alt');
    if (event.shiftKey) modifiers.push('Shift');
    if (event.metaKey) modifiers.push('Meta');
    return [...modifiers, key].join('+');
  }

  function shortcutContext(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('.modal-backdrop.show')) return 'modal';
    if (target?.closest('#timelineScrollArea, #bottomTimelinePanel, .timeline-track-content')) return 'timeline';
    return lastPointerContext;
  }

  function isEditableTarget(target) {
    if (!(target instanceof Element)) return false;
    return target.isContentEditable || Boolean(target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [data-shortcut-ignore]'));
  }

  function conflictsFor(map) {
    const bindings = new Map();
    COMMANDS.forEach(command => {
      (map[command.id] || []).forEach(key => {
        if (key.includes(' ')) return;
        const normalized = normalizeShortcut(key);
        const entries = bindings.get(normalized) || [];
        entries.push(command);
        bindings.set(normalized, entries);
      });
    });
    return Array.from(bindings.entries())
      .map(([key, commands]) => {
        const overlapping = [];
        commands.forEach(command => {
          if (commands.some(other => other !== command && (
            command.context === other.context ||
            (command.context === 'global' && other.context !== 'text') ||
            (other.context === 'global' && command.context !== 'text')
          ))) overlapping.push(command.id);
        });
        return overlapping.length > 1 ? { key, ids: Array.from(new Set(overlapping)) } : null;
      })
      .filter(Boolean);
  }

  function htmlEscape(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function ensureModal() {
    modal = document.getElementById('shortcutsModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'shortcutsModal';
      modal.className = 'modal-backdrop';
      document.body.appendChild(modal);
    }
    modal.classList.add('keyboard-shortcuts-modal');
    modal.innerHTML = `
      <section class="keyboard-shortcuts-card" role="dialog" aria-modal="true" aria-labelledby="keyboardShortcutsTitle">
        <header class="keyboard-shortcuts-header">
          <div>
            <p class="keyboard-shortcuts-eyebrow">SETTINGS / EDITOR</p>
            <h2 id="keyboardShortcutsTitle">Keyboard Shortcuts</h2>
            <p class="keyboard-shortcuts-subtitle">Windows layout · Chọn preset, tìm lệnh, remap và kiểm tra conflict.</p>
          </div>
          <button type="button" class="keyboard-shortcuts-close" data-shortcut-close aria-label="Close keyboard shortcuts">×</button>
        </header>
        <div class="keyboard-shortcuts-toolbar">
          <label>Preset
            <select id="keyboardShortcutPreset" aria-label="Keyboard shortcut preset"></select>
          </label>
          <button type="button" class="keyboard-shortcuts-btn" id="keyboardDuplicatePreset">Duplicate preset</button>
          <button type="button" class="keyboard-shortcuts-btn" id="keyboardResetPreset">Reset preset</button>
          <button type="button" class="keyboard-shortcuts-btn" id="keyboardImportPreset">Import</button>
          <button type="button" class="keyboard-shortcuts-btn" id="keyboardExportPreset">Export</button>
          <input type="file" id="keyboardImportFile" accept=".json,application/json" hidden>
        </div>
        <div class="keyboard-shortcuts-search">
          <input id="keyboardSearchCommand" type="search" placeholder="Search command…" aria-label="Search command">
          <input id="keyboardSearchShortcut" type="search" placeholder="Search shortcut…" aria-label="Search shortcut">
        </div>
        <div id="keyboardConflictSummary" class="keyboard-shortcut-conflicts" role="status" aria-live="polite"></div>
        <div class="keyboard-shortcuts-table-wrap">
          <table class="keyboard-shortcuts-table">
            <thead><tr><th>Function</th><th>Shortcut</th><th>Context</th><th></th></tr></thead>
            <tbody id="keyboardShortcutRows"></tbody>
          </table>
        </div>
        <footer class="keyboard-shortcuts-footer">
          <span>Shortcuts are ignored while typing in text, search, rename, caption, or numeric fields.</span>
          <button type="button" class="keyboard-shortcuts-btn primary" data-shortcut-close>Done</button>
        </footer>
      </section>`;

    modal.querySelectorAll('[data-shortcut-close]').forEach(button => {
      button.addEventListener('click', () => modal.classList.remove('show'));
    });
    modal.addEventListener('mousedown', event => {
      if (event.target === modal) modal.classList.remove('show');
    });
    const menuShortcutLabel = document.querySelector('#menuItemShortcuts span:first-child');
    if (menuShortcutLabel) menuShortcutLabel.textContent = '⌨️ Settings → Keyboard Shortcuts';
    modal.querySelector('#keyboardShortcutPreset').addEventListener('change', event => {
      state.selectedPreset = event.target.value;
      saveState();
      renderRows();
    });
    modal.querySelector('#keyboardSearchCommand').addEventListener('input', renderRows);
    modal.querySelector('#keyboardSearchShortcut').addEventListener('input', renderRows);
    modal.querySelector('#keyboardDuplicatePreset').addEventListener('click', duplicatePreset);
    modal.querySelector('#keyboardResetPreset').addEventListener('click', resetPreset);
    modal.querySelector('#keyboardImportPreset').addEventListener('click', () => modal.querySelector('#keyboardImportFile').click());
    modal.querySelector('#keyboardImportFile').addEventListener('change', importPreset);
    modal.querySelector('#keyboardExportPreset').addEventListener('click', exportPreset);
    renderRows();
  }

  function renderRows() {
    if (!modal) return;
    const presetSelect = modal.querySelector('#keyboardShortcutPreset');
    const selected = state.selectedPreset;
    presetSelect.innerHTML = getPresetIds().map(id =>
      `<option value="${htmlEscape(id)}">${htmlEscape(getPresetLabel(id))}</option>`
    ).join('');
    presetSelect.value = selected;

    const commandQuery = modal.querySelector('#keyboardSearchCommand').value.trim().toLowerCase();
    const shortcutQuery = modal.querySelector('#keyboardSearchShortcut').value.trim().toLowerCase();
    const map = getCurrentMap();
    const conflicts = conflictsFor(map);
    const conflictCommands = new Set(conflicts.flatMap(conflict => conflict.ids));
    const summary = modal.querySelector('#keyboardConflictSummary');
    summary.classList.toggle('has-conflicts', conflicts.length > 0);
    summary.textContent = conflicts.length
      ? `Shortcut conflict: ${conflicts.map(conflict => `${displayShortcut(conflict.key)} (${conflict.ids.map(id => COMMAND_BY_ID.get(id).label).join(', ')})`).join(' · ')}`
      : 'No shortcut conflicts.';

    const visible = COMMANDS.filter(command => {
      const keys = map[command.id] || [];
      const searchable = `${command.label} ${command.category} ${command.id}`.toLowerCase();
      const shortcutText = keys.map(displayShortcut).join(' ').toLowerCase();
      return searchable.includes(commandQuery) && shortcutText.includes(shortcutQuery);
    });
    modal.querySelector('#keyboardShortcutRows').innerHTML = visible.map(command => {
      const keys = map[command.id] || [];
      const shownKeys = [...keys.map(displayShortcut), ...(command.gesture ? [command.gesture] : [])];
      const keyMarkup = shownKeys.length
        ? shownKeys.map(key => `<kbd>${htmlEscape(key)}</kbd>`).join(' ')
        : '<span class="keyboard-shortcut-unassigned">Unassigned</span>';
      const conflictClass = conflictCommands.has(command.id) ? ' has-shortcut-conflict' : '';
      return `<tr class="${conflictClass}" data-shortcut-row="${htmlEscape(command.id)}">
        <td><strong>${htmlEscape(command.label)}</strong><small>${htmlEscape(command.category)}</small></td>
        <td><div class="keyboard-shortcut-keys">${keyMarkup}</div></td>
        <td><span class="keyboard-shortcut-context">${htmlEscape(command.context)}</span></td>
        <td class="keyboard-shortcut-actions">
          <button type="button" class="keyboard-shortcuts-btn capture" data-capture="${htmlEscape(command.id)}">${captureCommandId === command.id ? 'Press a key…' : 'Remap'}</button>
          <button type="button" class="keyboard-shortcuts-btn reset" data-reset="${htmlEscape(command.id)}" aria-label="Reset shortcut">Reset</button>
        </td>
      </tr>`;
    }).join('');

    modal.querySelectorAll('[data-capture]').forEach(button => {
      button.addEventListener('click', () => {
        captureCommandId = button.dataset.capture;
        renderRows();
        modal.querySelector(`[data-capture="${CSS.escape(captureCommandId)}"]`)?.focus();
      });
    });
    modal.querySelectorAll('[data-reset]').forEach(button => {
      button.addEventListener('click', () => resetShortcut(button.dataset.reset));
    });
  }

  function resetShortcut(commandId) {
    if (!COMMAND_BY_ID.has(commandId)) return;
    const preset = state.selectedPreset;
    const basePreset = BUILT_IN_PRESETS.includes(preset) ? preset : 'capcut';
    getCurrentMap()[commandId] = [...((DEFAULTS[basePreset] || {})[commandId] || [])];
    saveState();
    renderRows();
  }

  function resetPreset() {
    const preset = state.selectedPreset;
    if (BUILT_IN_PRESETS.includes(preset)) {
      state.maps[preset] = defaultMap(preset);
    } else if (preset === 'custom') {
      state.maps.custom = defaultMap('capcut');
    } else if (state.customPresets[preset]) {
      state.customPresets[preset].map = defaultMap('capcut');
    }
    captureCommandId = null;
    saveState();
    renderRows();
  }

  function duplicatePreset() {
    const name = window.prompt('Name for the duplicated preset:', `${getPresetLabel(state.selectedPreset)} Copy`);
    if (!name || !name.trim()) return;
    const id = `custom-${Date.now().toString(36)}`;
    state.customPresets[id] = { name: name.trim().slice(0, 48), map: clone(getCurrentMap()) };
    state.selectedPreset = id;
    saveState();
    renderRows();
  }

  function exportPreset() {
    const profile = {
      version: 1,
      platform: 'windows',
      preset: state.selectedPreset,
      name: getPresetLabel(state.selectedPreset),
      mappings: clone(getCurrentMap())
    };
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `talk11-shortcuts-${state.selectedPreset}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function importPreset(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result || ''));
        if (!imported || imported.version !== 1 || !imported.mappings || typeof imported.mappings !== 'object') {
          throw new Error('Unsupported shortcut file format.');
        }
        const map = sanitizeMap(imported.mappings);
        const conflicts = conflictsFor(map);
        if (conflicts.length && !window.confirm(`Imported preset has ${conflicts.length} conflict(s). Import anyway?`)) return;
        state.maps.custom = map;
        state.selectedPreset = 'custom';
        saveState();
        renderRows();
      } catch (error) {
        console.error('Could not import keyboard shortcuts:', error);
        window.alert(`Could not import shortcuts: ${error.message}`);
      }
    };
    reader.onerror = () => window.alert('Could not read the shortcut file.');
    reader.readAsText(file);
  }

  function captureShortcut(event) {
    if (!captureCommandId) return false;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      captureCommandId = null;
      renderRows();
      return true;
    }
    const shortcut = eventSignature(event);
    if (!shortcut) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return true;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    getCurrentMap()[captureCommandId] = [shortcut];
    captureCommandId = null;
    saveState();
    renderRows();
    return true;
  }

  function matchingCommand(shortcut, context) {
    const map = getCurrentMap();
    return COMMANDS.find(command => {
      if (context === 'text' ? command.context !== 'text' : !['global', context].includes(command.context)) return false;
      return (map[command.id] || []).some(key => !key.includes(' ') && normalizeShortcut(key) === shortcut);
    });
  }

  function dispatchCommand(command, event, shortcut) {
    const action = actions[command.id];
    if (typeof action !== 'function') return false;
    event.preventDefault();
    event.stopPropagation();
    try {
      action({ event, shortcut, preset: state.selectedPreset });
    } catch (error) {
      console.error(`Keyboard shortcut action "${command.id}" failed:`, error);
      if (typeof window.showToast === 'function') window.showToast(`Shortcut failed: ${command.label}`);
    }
    return true;
  }

  function handleKeydown(event) {
    if (captureShortcut(event)) return true;
    if (event.defaultPrevented) return false;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.isContentEditable) {
      const signature = eventSignature(event);
      const textCommand = signature && matchingCommand(signature, 'text');
      return textCommand ? dispatchCommand(textCommand, event, signature) : false;
    }
    if (isEditableTarget(event.target)) return false;
    if (event.repeat && eventKey(event).length === 1) return false;
    const signature = eventSignature(event);
    if (!signature) return false;

    const now = Date.now();
    if (sequenceTimer && now - sequenceTimer.time > 450) {
      if (sequenceTimer.timer) clearTimeout(sequenceTimer.timer);
      sequence = [];
      sequenceTimer = null;
      pendingSequenceAction = null;
    }
    const context = shortcutContext(event);
    const extendedSequence = [...sequence, signature].join(' ');
    const sequences = COMMANDS.flatMap(command =>
      (getCurrentMap()[command.id] || [])
        .filter(key => key.includes(' '))
        .map(key => ({ command, key }))
    );
    const exactSequence = sequences.find(entry => entry.key.split(' ').map(normalizeShortcut).join(' ') === extendedSequence);
    if (exactSequence) {
      if (sequenceTimer?.timer) clearTimeout(sequenceTimer.timer);
      sequence = [];
      sequenceTimer = null;
      pendingSequenceAction = null;
      return dispatchCommand(exactSequence.command, event, extendedSequence);
    }
    const possibleSequence = sequences.some(entry =>
      entry.key.split(' ').map(normalizeShortcut).join(' ').startsWith(`${extendedSequence} `)
    );
    if (possibleSequence) {
      if (sequenceTimer?.timer) clearTimeout(sequenceTimer.timer);
      sequence = [...sequence, signature];
      const firstCommand = matchingCommand(signature, context);
      sequenceTimer = {
        time: now,
        timer: setTimeout(() => {
          if (firstCommand) dispatchCommand(firstCommand, pendingSequenceAction || event, signature);
          sequence = [];
          sequenceTimer = null;
          pendingSequenceAction = null;
        }, 450)
      };
      pendingSequenceAction = event;
      return true;
    }

    if (sequence.length) {
      if (sequenceTimer?.timer) clearTimeout(sequenceTimer.timer);
      if (pendingSequenceAction) {
        const firstCommand = matchingCommand(sequence[0], context);
        if (firstCommand) dispatchCommand(firstCommand, pendingSequenceAction, sequence[0]);
      }
      sequence = [];
      sequenceTimer = null;
      pendingSequenceAction = null;
    }

    const command = matchingCommand(signature, context);
    return command ? dispatchCommand(command, event, signature) : false;
  }

  function updateTooltips() {
    const map = getCurrentMap();
    const buttons = {
      undo: ['#btnUndo', '#btnTimelineUndo'],
      redo: ['#btnRedo', '#btnTimelineRedo'],
      delete: ['#btnTimelineDelete'],
      split: ['#btnTimelineSplit'],
      playPause: ['#btnTimelinePlayPause'],
      save: ['#btnSaveProjectJSON'],
      zoomIn: ['#btnZoomIn'],
      zoomOut: ['#btnZoomOut']
    };
    Object.entries(buttons).forEach(([commandId, selectors]) => {
      const suffix = (map[commandId] || []).map(displayShortcut).join(' / ');
      selectors.forEach(selector => document.querySelectorAll(selector).forEach(button => {
        const original = button.dataset.shortcutBaseTitle || button.title || COMMAND_BY_ID.get(commandId).label;
        button.dataset.shortcutBaseTitle = original.replace(/\s*\[[^\]]+\]$/, '');
        button.title = `${button.dataset.shortcutBaseTitle} [${suffix}]`;
      }));
    });
    document.querySelectorAll('.btnTimelineShortcuts, #btnTimelineShortcuts').forEach(button => {
      button.title = `Keyboard Shortcuts [${(map.help || []).map(displayShortcut).join(' / ')}]`;
    });
  }

  function init() {
    loadState();
    ensureModal();
    window.addEventListener('keydown', handleKeydown, true);
    document.addEventListener('pointermove', event => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      lastPointerContext = target.closest('#timelineScrollArea, #bottomTimelinePanel, .timeline-track-content')
        ? 'timeline'
        : 'global';
      lastHoveredPanel = target.closest('#capcutPanelMedia, #capcutPanelPlayer, #capcutPanelInspector, #bottomTimelinePanel');
    }, { passive: true });

    document.addEventListener('wheel', event => {
      const target = event.target instanceof Element ? event.target : null;
      const timeline = target?.closest('#timelineScrollArea');
      if (!timeline) return;
      if (event.ctrlKey) {
        event.preventDefault();
        const button = document.getElementById(event.deltaY < 0 ? 'btnZoomIn' : 'btnZoomOut');
        button?.click();
      } else if (event.shiftKey) {
        event.preventDefault();
        timeline.scrollLeft += event.deltaY || event.deltaX;
      }
    }, { passive: false });

    document.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('#btnHomeShortcuts, #btnTimelineShortcuts, #menuItemShortcuts, #btnManageKeyboardShortcuts')) {
        modal.classList.add('show');
        renderRows();
      }
    });
    document.addEventListener('change', event => {
      const target = event.target;
      if (target instanceof HTMLSelectElement && target.matches('select')) {
        lastPointerContext = target.closest('#timelineScrollArea') ? 'timeline' : lastPointerContext;
      }
    });
    document.addEventListener('pointerover', event => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('#capcutPanelMedia, #capcutPanelPlayer, #capcutPanelInspector, #bottomTimelinePanel')) {
        lastHoveredPanel = target.closest('#capcutPanelMedia, #capcutPanelPlayer, #capcutPanelInspector, #bottomTimelinePanel');
      }
    }, { passive: true });

    modal.querySelector('#keyboardShortcutRows').addEventListener('keydown', event => {
      if (captureCommandId) captureShortcut(event);
    }, true);
    updateTooltips();
  }

  const api = {
    registerActions(registeredActions) {
      Object.assign(actions, registeredActions);
      updateTooltips();
    },
    open() {
      if (!modal) ensureModal();
      modal.classList.add('show');
      renderRows();
    },
    getState() {
      return clone(state);
    },
    getCurrentMap() {
      return clone(getCurrentMap());
    },
    getCommands() {
      return COMMANDS.map(command => ({ ...command }));
    },
    handleKeydown,
    setPointerContext(context) {
      lastPointerContext = context;
    },
    getHoveredPanel() {
      return lastHoveredPanel;
    }
  };
  window.Talk11KeyboardShortcuts = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
