(() => {
  const api = window.stickyApi;
  const $ = (id) => document.getElementById(id);
  const FONTS = ['Segoe UI', 'Calibri', 'Arial', 'Georgia', 'Consolas', 'Verdana'];
  const OPS = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10];
  const ACCENTS = ['#FFB900', '#FF8C00', '#F7630C', '#CA5010', '#DA3B01', '#EF6950', '#D13438', '#FF4343', '#E74856', '#E81123', '#EA005E', '#C30052', '#E3008C', '#BF0077', '#C239B3', '#9A0089', '#0078D4', '#0063B1', '#8E8CD8', '#6B69D6', '#8764B8', '#744DA9', '#B146C2', '#881798', '#0099BC', '#2D7D9A', '#00B7C3', '#038387', '#00B294', '#018574', '#00CC6A', '#10893E', '#7A7574', '#5D5A58', '#68768A', '#515C6B', '#567C73', '#486860', '#498205', '#107C10', '#767676', '#4C4A48', '#69797E', '#4A5459', '#647C64', '#525E54', '#847545', '#7E735F'];
  const DEFAULTS = {
    color: 'yellow',
    opacity: 1,
    alwaysOnTop: false,
    font: { family: 'Segoe UI', size: 15, bold: false, italic: false },
  };
  const DEFAULT_SHORTCUTS = { newNote: 'Alt+N', pasteNote: 'Alt+V', showAll: 'Alt+S', hideAll: 'Alt+H', nextNote: 'Alt+G', explorer: 'Alt+X' };
  const GLOBAL_ACTIONS = Object.keys(DEFAULT_SHORTCUTS);
  // Eski ayar dosyalarında olmayabilecek alanlar için varsayılanlar (sıfırlama bunları değiştirmez)
  const FALLBACK = {
    theme: 'light',
    language: 'tr',
    startWithWindows: true,
    showAllOnStart: false,
    alwaysShowTitle: false,
    autoBackup: { enabled: false, folder: '', folder2: '', lastRun: '' },
    accent: '',
    noteMode: 'auto',
    palette: 'standard',
    alarmSound: 'bip',
    customSounds: [],
    shortcuts: { ...DEFAULT_SHORTCUTS },
  };
  let s = null;

  function withDefaults(x) {
    const src = x && typeof x === 'object' ? x : {};
    return {
      ...DEFAULTS,
      ...FALLBACK,
      ...src,
      font: { ...DEFAULTS.font, ...(src.font || {}) },
      autoBackup: { ...FALLBACK.autoBackup, ...(src.autoBackup || {}) },
      shortcuts: { ...DEFAULT_SHORTCUTS, ...(src.shortcuts || {}) },
      customSounds: Array.isArray(src.customSounds) ? src.customSounds : [],
    };
  }

  // Uygulama içi kısayollar: note.js ve manager.js içindeki gerçek kısayollar (uydurma yok)
  const SHORTCUTS = [
    { keys: 'Alt+N', name: 'newNote' },
    { keys: 'Ctrl+N', name: 'newNoteCtrl' },
    { keys: 'Ctrl+B', name: 'bold' },
    { keys: 'Ctrl+I', name: 'italic' },
    { keys: 'Ctrl+P', name: 'print' },
    { keys: 'Alt+C', name: 'color' },
    { keys: 'Alt+A', name: 'alarm' },
    { keys: 'Alt+D', name: 'duplicate' },
    { keys: 'Alt+T', name: 'pin' },
    { keys: 'Alt+L', name: 'lock' },
    { keys: 'Alt+K', name: 'checklist' },
    { keys: 'Alt+M', name: 'minimize' },
    { keys: 'Alt+Del', name: 'deleteKey' },
    { keys: 'F2', name: 'renameKey' },
    { keys: 'Escape', name: 'escape' },
  ];

  function renderShortcuts() {
    const table = $('shortcutList');
    table.replaceChildren();
    for (const sc of SHORTCUTS) {
      const tr = document.createElement('tr');
      const tdKeys = document.createElement('td');
      const kbd = document.createElement('kbd');
      kbd.textContent = sc.keys;
      tdKeys.append(kbd);
      const tdDesc = document.createElement('td');
      tdDesc.textContent = t('shortcuts.' + sc.name);
      tr.append(tdKeys, tdDesc);
      table.append(tr);
    }
  }

  function fillControls() {
    const op = $('opacity');
    for (const v of OPS) {
      const o = document.createElement('option');
      o.value = String(v / 100);
      o.textContent = v + '%';
      op.append(o);
    }
    const fam = $('family');
    for (const f of FONTS) {
      const o = document.createElement('option');
      o.value = f;
      o.textContent = f;
      o.style.fontFamily = f;
      fam.append(o);
    }
    const sw = $('swatches');
    for (const c of api.palette) {
      const label = t('color.' + c.id);
      const b = document.createElement('button');
      b.className = 'swatch color-' + c.id;
      b.dataset.color = c.id;
      b.title = label;
      b.setAttribute('aria-label', label);
      sw.append(b);
    }
    const ag = $('accentGrid');
    for (const hex of ACCENTS) {
      const b = document.createElement('button');
      b.className = 'swatch accent';
      b.style.background = hex;
      b.dataset.accent = hex;
      b.title = hex;
      b.setAttribute('aria-label', hex);
      ag.append(b);
    }
    const auto = document.createElement('button');
    auto.className = 'btn small';
    auto.dataset.accent = '';
    auto.textContent = t('settings.accentAuto');
    ag.append(auto);
  }

  // Otomatik yedek listesi: iki klasördeki yedekler; her satırda Sil düğmesi
  async function refreshBackups() {
    const st = await api.backupStatus();
    const status = $('backupStatus');
    const parts = [];
    if (st.missing.length) {
      parts.push(t('backups.missing', { list: st.missing.map((f) => t('backups.' + f)).join(', ') }));
    }
    parts.push(st.lastRun ? t('backups.last', { date: st.lastRun }) : t('backups.never'));
    status.textContent = parts.join(' · ');
    status.classList.toggle('warn', st.missing.length > 0);
    const list = $('backupList');
    const items = await api.listBackups();
    list.replaceChildren();
    for (const b of items) {
      const li = document.createElement('li');
      const info = document.createElement('span');
      info.textContent = b.date + ' · ' + t('backups.' + b.folder);
      const del = document.createElement('button');
      del.className = 'btn small';
      del.textContent = t('backups.delete');
      del.onclick = async () => {
        if (!confirm(t('backups.confirm'))) return;
        await api.deleteBackup(b.fullPath);
        refreshBackups();
      };
      li.append(info, del);
      list.append(li);
    }
    $('backupEmpty').hidden = items.length > 0;
  }

  function renderSounds() {
    const sel = $('alarmSound');
    sel.replaceChildren();
    const addOpt = (value, label) => {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = label;
      sel.append(o);
    };
    for (const id of ['bip', 'can', 'yumusak']) addOpt(id, t('sound.' + id));
    for (const f of s.customSounds) addOpt('custom:' + f, f);
    sel.value = [...sel.options].some((o) => o.value === s.alarmSound) ? s.alarmSound : 'bip';

    const ul = $('soundList');
    ul.replaceChildren();
    for (const f of s.customSounds) {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = f;
      const rm = document.createElement('button');
      rm.className = 'btn small';
      rm.textContent = t('settings.removeSound');
      rm.onclick = async () => {
        await api.removeSound(f);
        await refreshSettings();
      };
      li.append(name, rm);
      ul.append(li);
    }
  }

  function setShortcutStatus(text, warn) {
    const el = $('shortcutStatus');
    el.textContent = text || '';
    el.classList.toggle('warn', !!warn);
  }

  // Genel kısayollar: değiştir, sıfırla, kaldır; başka uygulama tarafından alınmışsa uyarı
  function renderGlobal(statusMap) {
    const table = $('globalList');
    table.replaceChildren();
    for (const action of GLOBAL_ACTIONS) {
      const tr = document.createElement('tr');
      const tdName = document.createElement('td');
      tdName.textContent = t('gs.' + action);
      const tdKey = document.createElement('td');
      const kbd = document.createElement('kbd');
      const acc = s.shortcuts[action];
      kbd.textContent = acc || '—';
      tdKey.append(kbd);
      const tdAct = document.createElement('td');
      const edit = document.createElement('button');
      edit.className = 'btn small';
      edit.textContent = t('gs.edit');
      edit.onclick = () => captureKey(action, kbd);
      const reset = document.createElement('button');
      reset.className = 'btn small';
      reset.textContent = t('gs.reset');
      reset.onclick = () => update({ shortcuts: { [action]: DEFAULT_SHORTCUTS[action] } }).then(checkStatus);
      const remove = document.createElement('button');
      remove.className = 'btn small';
      remove.textContent = t('gs.remove');
      remove.onclick = () => update({ shortcuts: { [action]: '' } }).then(checkStatus);
      tdAct.append(edit, reset, remove);
      if (statusMap && statusMap[action] === 'failed') {
        tr.classList.add('failed');
      }
      tr.append(tdName, tdKey, tdAct);
      table.append(tr);
    }
  }

  async function checkStatus() {
    const st = (await api.shortcutStatus()) || {};
    const failed = GLOBAL_ACTIONS.filter((a) => st[a] === 'failed');
    if (failed.length) setShortcutStatus(t('gs.failed') + ' (' + failed.map((a) => t('gs.' + a)).join(', ') + ')', true);
    else setShortcutStatus('', false);
    renderGlobal(st);
  }

  // Bir sonraki tuş bileşimi kaydedilir; Escape iptal eder
  function captureKey(action, kbd) {
    kbd.textContent = t('gs.press');
    kbd.classList.add('capturing');
    const finish = () => {
      window.removeEventListener('keydown', onKey, true);
      kbd.classList.remove('capturing');
    };
    const onKey = async (e) => {
      if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        finish();
        renderGlobal();
        return;
      }
      const mods = [];
      if (e.ctrlKey) mods.push('Ctrl');
      if (e.altKey) mods.push('Alt');
      if (e.shiftKey) mods.push('Shift');
      const isF = /^F([1-9]|1[0-2])$/.test(e.key);
      let k = e.key;
      if (k === ' ') k = 'Space';
      else if (k === 'Delete') k = 'Delete';
      else if (k.length === 1) k = k.toUpperCase();
      else if (!isF) {
        finish();
        setShortcutStatus(t('gs.badKey'), true);
        renderGlobal();
        return;
      }
      if (!isF && mods.length === 0) {
        finish();
        setShortcutStatus(t('gs.needModifier'), true);
        renderGlobal();
        return;
      }
      finish();
      await update({ shortcuts: { [action]: [...mods, k].join('+') } });
      checkStatus();
    };
    window.addEventListener('keydown', onKey, true);
  }

  // Veri konumu: taşınınca notlar yeni klasöre kopyalanır, eskisi silinmez
  async function renderData() {
    const d = await api.getData();
    const isDefault = d.dir === d.defaultDir;
    $('dataDir').textContent = d.dir + (isDefault ? ' (' + t('data.isDefault') + ')' : '');
  }

  function showMoveResult(r) {
    if (!r) return;
    if (r.ok) alert(t('data.moved', { dir: r.dir }));
    else if (r.error) alert(t('data.failed', { error: r.error }));
  }

  // Canlı önizleme: seçilen ayarlar aynen uygulanır
  function render() {
    const f = s.font;
    const preview = $('preview');
    window.i18n.applyTheme(s);
    $('theme').value = ['light', 'dark', 'system'].includes(s.theme) ? s.theme : 'light';
    $('language').value = s.language === 'en' ? 'en' : 'tr';
    $('startWithWindows').checked = !!s.startWithWindows;
    $('showAllOnStart').checked = !!s.showAllOnStart;
    $('alwaysShowTitle').checked = !!s.alwaysShowTitle;
    $('autoBackup').checked = !!s.autoBackup.enabled;
    $('backupFolder').textContent = s.autoBackup.folder || t('settings.notSelected');
    $('backupFolder2').textContent = s.autoBackup.folder2 || t('settings.notSelected');
    $('palette').value = s.palette;
    $('noteMode').value = s.noteMode;
    $('accentChip').style.background = s.accent || '#0067c0';
    for (const b of $('accentGrid').children) {
      b.classList.toggle('sel', (b.dataset.accent || '') === (s.accent || ''));
    }
    renderSounds();
    renderGlobal();
    renderData();
    refreshBackups();

    preview.className = 'note-preview color-' + s.color;
    preview.style.opacity = String(s.opacity);
    const style = f.italic ? 'italic' : 'normal';
    const pTitle = $('pTitle');
    const pText = $('pText');
    pTitle.style.fontFamily = f.family;
    pTitle.style.fontSize = f.size + 1 + 'px';
    pTitle.style.fontWeight = f.bold ? '700' : '600';
    pTitle.style.fontStyle = style;
    pText.style.fontFamily = f.family;
    pText.style.fontSize = f.size + 'px';
    pText.style.fontWeight = f.bold ? '700' : '400';
    pText.style.fontStyle = style;

    for (const b of $('swatches').children) {
      b.classList.toggle('sel', b.dataset.color === s.color);
    }
    $('opacity').value = String(s.opacity);
    $('family').value = f.family;
    $('size').value = String(f.size);
    $('bold').checked = !!f.bold;
    $('italic').checked = !!f.italic;
    $('alwaysOnTop').checked = !!s.alwaysOnTop;
  }

  async function update(patch) {
    s = withDefaults(await api.setSettings(patch));
    render();
    return s;
  }

  async function refreshSettings() {
    s = withDefaults(await api.getSettings());
    render();
  }

  $('swatches').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) update({ color: b.dataset.color });
  });
  $('accentGrid').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) update({ accent: b.dataset.accent || '' });
  });
  $('opacity').addEventListener('change', () => update({ opacity: Number($('opacity').value) }));
  $('family').addEventListener('change', () => update({ font: { family: $('family').value } }));
  $('size').addEventListener('change', () => update({ font: { size: Number($('size').value) } }));
  $('bold').addEventListener('change', () => update({ font: { bold: $('bold').checked } }));
  $('italic').addEventListener('change', () => update({ font: { italic: $('italic').checked } }));
  $('alwaysOnTop').addEventListener('change', () => update({ alwaysOnTop: $('alwaysOnTop').checked }));
  $('reset').onclick = () => update(DEFAULTS);
  $('theme').addEventListener('change', () => update({ theme: $('theme').value }));
  $('palette').addEventListener('change', () => update({ palette: $('palette').value }));
  $('noteMode').addEventListener('change', () => update({ noteMode: $('noteMode').value }));
  // Dil değişince tüm pencereler yeni dili alsın diye bu sayfa yeniden yüklenir
  $('language').addEventListener('change', async () => {
    await update({ language: $('language').value });
    location.reload();
  });
  $('startWithWindows').addEventListener('change', () =>
    update({ startWithWindows: $('startWithWindows').checked })
  );
  $('showAllOnStart').addEventListener('change', () =>
    update({ showAllOnStart: $('showAllOnStart').checked })
  );
  $('alwaysShowTitle').addEventListener('change', () =>
    update({ alwaysShowTitle: $('alwaysShowTitle').checked })
  );
  $('autoBackup').addEventListener('change', () =>
    update({ autoBackup: { enabled: $('autoBackup').checked } })
  );
  $('pickFolder').onclick = async () => {
    s = withDefaults(await api.pickBackupFolder('primary'));
    render();
  };
  $('pickFolder2').onclick = async () => {
    s = withDefaults(await api.pickBackupFolder('secondary'));
    render();
  };

  // Sesler
  $('alarmSound').addEventListener('change', () => update({ alarmSound: $('alarmSound').value }));
  $('playSound').onclick = async () => {
    const id = $('alarmSound').value;
    if (id.startsWith('custom:')) {
      const dataUrl = await api.soundData(id);
      window.stickyAudio.play({ id, dataUrl });
    } else {
      window.stickyAudio.play({ id });
    }
  };
  $('addSound').onclick = async () => {
    const r = await api.addSound();
    if (r && r.ok) await refreshSettings();
    else if (r && r.error) alert(r.error);
  };

  // Veritabanı ve yedekleme
  $('chooseData').onclick = async () => {
    const r = await api.chooseData();
    if (r && r.canceled) return;
    showMoveResult(r);
    renderData();
  };
  $('resetData').onclick = async () => {
    const r = await api.resetData();
    showMoveResult(r);
    renderData();
  };
  $('openData').onclick = () => api.openDataFolder();
  $('exportBtn').onclick = async () => {
    const r = await api.exportAll();
    if (r && r.ok) alert(t('alert.exported', { count: r.count }));
  };
  $('restoreBtn').onclick = async () => {
    const pick = await api.pickBackup();
    if (!pick || !pick.ok) {
      if (pick && pick.error) alert(pick.error);
      return;
    }
    const lines = pick.titles.map((x) => '• ' + (x || t('import.emptyTitle')));
    if (pick.count > pick.titles.length) lines.push('…');
    if (!confirm(t('import.confirm', { count: pick.count, list: lines.join('\n') }))) return;
    const r = await api.importBackup();
    if (r && r.ok) alert(t('alert.imported', { count: r.count }));
    else if (r && r.error) alert(r.error);
  };
  $('helpBtn').onclick = () => alert(t('help.text'));

  (async () => {
    await window.i18n.load(api);
    fillControls();
    renderShortcuts();
    s = withDefaults(await api.getSettings());
    render();
    checkStatus();
  })();
})();
