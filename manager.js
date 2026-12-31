(async () => {
  const api = window.stickyApi;
  await window.i18n.load(api);

  const $ = (id) => document.getElementById(id);
  const list = $('list');
  const empty = $('empty');
  const dlgFolder = $('dlgFolder');
  const folderName = $('folderName');
  const folderChoices = $('folderChoices');
  const DRAG_MIME = 'application/x-sticky-note-id';

  let menu = null;
  let view = 'all'; // all | starred | trash | none | folder:<ad>
  let settingsCache = {};
  let savedFolders = []; // ayarlardaki klasör adları (notsuz klasörler dahil)
  let folderColors = {};
  let folderTarget = null; // taşınacak notun id'si; null ise yeni klasör

  // ---------- Yardımcılar ----------
  function closeMenu() {
    if (menu) {
      menu.remove();
      menu = null;
    }
  }
  function clearDropTargets() {
    document.querySelectorAll('.drop-target').forEach((el) => el.classList.remove('drop-target'));
  }
  function menuItem(label, onPick, danger) {
    const b = document.createElement('button');
    b.className = 'ctxitem' + (danger ? ' danger' : '');
    b.setAttribute('role', 'menuitem');
    b.textContent = label;
    b.onclick = (e) => {
      e.stopPropagation();
      closeMenu();
      onPick();
    };
    return b;
  }
  function placeMenu(x, y) {
    document.body.append(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 4)) + 'px';
    menu.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 4)) + 'px';
  }
  function newMenu() {
    closeMenu();
    menu = document.createElement('div');
    menu.className = 'ctxmenu';
    menu.setAttribute('role', 'menu');
    return menu;
  }

  function displayTitle(n) {
    if (n.enc) return t('note.locked');
    const title = (n.title || '').trim();
    if (title) return title.slice(0, 80);
    return (n.text || '').trim().split('\n')[0].slice(0, 80) || t('note.empty');
  }

  function matchesQuery(n, q) {
    if (!q) return true;
    if ((n.folder || '').toLocaleLowerCase('tr-TR').includes(q)) return true;
    if (n.enc) return false; // kilitli notların içeriği aranmaz
    return ((n.title || '') + ' ' + (n.text || '')).toLocaleLowerCase('tr-TR').includes(q);
  }

  function findRanges(text, q) {
    const lower = text.toLocaleLowerCase('tr-TR');
    if (!q || lower.length !== text.length) return [];
    const ranges = [];
    let i = lower.indexOf(q);
    while (i !== -1) {
      ranges.push([i, i + q.length]);
      i = lower.indexOf(q, i + q.length);
    }
    return ranges;
  }

  function appendHighlighted(parent, text, q) {
    let pos = 0;
    for (const [s, e] of findRanges(text, q)) {
      if (s > pos) parent.append(document.createTextNode(text.slice(pos, s)));
      const mark = document.createElement('mark');
      mark.textContent = text.slice(s, e);
      parent.append(mark);
      pos = e;
    }
    if (pos < text.length) parent.append(document.createTextNode(text.slice(pos)));
  }

  function snippetFor(n, q) {
    const flat = ((n.title || '') + ' ' + (n.text || '')).replace(/\s+/g, ' ');
    const lower = flat.toLocaleLowerCase('tr-TR');
    if (lower.length !== flat.length) return displayTitle(n);
    const idx = lower.indexOf(q);
    if (idx === -1) return displayTitle(n);
    const start = Math.max(0, idx - 25);
    const end = Math.min(flat.length, start + Math.max(60, q.length));
    return (start > 0 ? '...' : '') + flat.slice(start, end).trim() + (end < flat.length ? '...' : '');
  }

  function sortFolderNames(names) {
    return names.slice().sort((a, b) => a.localeCompare(b, 'tr'));
  }

  function formatDate(ms) {
    return ms ? new Date(ms).toLocaleString(window.i18n.locale()) : '';
  }

  // ---------- Ayarlar, klasörler ----------
  async function loadSettings() {
    const s = await api.getSettings();
    settingsCache = s || {};
    savedFolders = Array.isArray(settingsCache.folders) ? settingsCache.folders : [];
    folderColors = settingsCache.folderColors && typeof settingsCache.folderColors === 'object' ? settingsCache.folderColors : {};
    return settingsCache;
  }

  async function addFolder(name) {
    await loadSettings();
    if (name && !savedFolders.includes(name)) {
      savedFolders = [...savedFolders, name];
      await api.setSettings({ folders: savedFolders });
    }
  }

  async function applyFolder(folder) {
    if (folderTarget) await api.update(folderTarget, { folder });
    if (folder) await addFolder(folder);
    folderTarget = null;
    dlgFolder.close();
    render();
  }

  async function openFolderDialog(noteId) {
    folderTarget = noteId || null;
    const notes = await api.list();
    await loadSettings();
    const current = noteId ? notes.find((n) => n.id === noteId)?.folder || '' : null;
    const names = sortFolderNames([
      ...new Set([...notes.filter((n) => !n.trashed).map((n) => n.folder || ''), ...savedFolders].filter(Boolean)),
    ]);
    $('folderTitle').textContent = noteId ? t('folder.move') : t('folder.new');
    folderChoices.textContent = '';
    folderChoices.hidden = !noteId;
    if (noteId) {
      const choices = [{ label: t('folder.none'), value: '' }, ...names.map((f) => ({ label: f, value: f }))];
      for (const c of choices) {
        const b = document.createElement('button');
        b.className = 'fchoice' + (c.value === current ? ' current' : '');
        b.textContent = c.label;
        b.onclick = () => applyFolder(c.value);
        folderChoices.append(b);
      }
    }
    folderName.value = '';
    folderName.placeholder = t('folder.namePrompt');
    dlgFolder.showModal();
    folderName.focus();
  }

  function saveFolderName() {
    const name = folderName.value.trim().slice(0, 40);
    if (!name) {
      folderName.focus();
      return;
    }
    applyFolder(name);
  }

  async function setFolderColor(name, color) {
    await loadSettings();
    await api.setSettings({ folderColors: { ...folderColors, [name]: color } });
    render();
  }

  function openColorMenu(name, current, x, y) {
    newMenu();
    const row = document.createElement('div');
    row.className = 'swgrid';
    for (const c of api.palette) {
      const b = document.createElement('button');
      b.className = 'swatch color-' + c.id + (c.id === current ? ' sel' : '');
      b.title = t('color.' + c.id);
      b.setAttribute('aria-label', t('color.' + c.id));
      b.onclick = (e) => {
        e.stopPropagation();
        closeMenu();
        setFolderColor(name, c.id);
      };
      row.append(b);
    }
    menu.append(row);
    placeMenu(x, y);
  }

  // Klasörü listeden kaldırır; içindeki notlar klasörsüz olur
  async function deleteFolder(name) {
    if (!confirm(t('confirm.deleteFolder'))) return;
    const notes = await api.list();
    for (const n of notes) if ((n.folder || '') === name) await api.update(n.id, { folder: '' });
    await loadSettings();
    const colors = { ...folderColors };
    delete colors[name];
    await api.setSettings({ folders: savedFolders.filter((f) => f !== name), folderColors: colors });
    if (view === 'folder:' + name) view = 'all';
    render();
  }

  // ---------- Menüler ----------
  function openNoteMenu(n, x, y) {
    newMenu();
    const sep = () => {
      const hr = document.createElement('hr');
      hr.className = 'sep';
      return hr;
    };
    if (n.trashed) {
      menu.append(
        menuItem(t('trash.restore'), () => api.restoreNote(n.id)),
        menuItem(t('trash.purge'), () => {
          if (confirm(t('trash.purgeConfirm'))) api.purgeNote(n.id);
        }, true)
      );
      placeMenu(x, y);
      return;
    }
    const items = [
      menuItem(t('menu.openNote'), () => api.open(n.id)),
      menuItem(n.starred ? t('menu.unstar') : t('menu.star'), () => api.update(n.id, { starred: !n.starred })),
      menuItem(t('menu.deleteNote'), () => {
        if (confirm(t('confirm.deleteNote'))) api.remove(n.id);
      }, true),
      menuItem(t('menu.duplicate'), () => api.duplicate(n.id)),
      menuItem(t('folder.move'), () => openFolderDialog(n.id)),
      sep(),
    ];
    if (!n.enc) {
      items.push(
        menuItem(n.hideTitle ? t('menu.showTitle') : t('menu.hideTitle'), () => api.update(n.id, { hideTitle: !n.hideTitle })),
        menuItem(n.hideContent ? t('menu.showContent') : t('menu.hideContent'), () => api.update(n.id, { hideContent: !n.hideContent }))
      );
    }
    items.push(
      menuItem(n.below ? t('menu.showAbove') : t('menu.showBelow'), () =>
        n.below ? api.update(n.id, { below: false, alwaysOnTop: true }) : api.update(n.id, { below: true })
      )
    );
    if ((n.opacity ?? 1) < 1) items.push(menuItem(t('menu.makeOpaque'), () => api.update(n.id, { opacity: 1 })));
    menu.append(...items);
    placeMenu(x, y);
  }

  document.addEventListener('mousedown', (e) => {
    if (menu && !menu.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
  window.addEventListener('blur', closeMenu);

  // ---------- Görünümler ----------
  function inView(n) {
    if (view === 'trash') return !!n.trashed;
    if (n.trashed) return false;
    if (view === 'all') return true;
    if (view === 'starred') return !!n.starred;
    if (view === 'none') return !n.folder;
    if (view.startsWith('folder:')) return (n.folder || '') === view.slice(7);
    return true;
  }

  function viewLabel() {
    if (view === 'all') return t('nav.all');
    if (view === 'starred') return t('nav.starred');
    if (view === 'trash') return t('nav.trash');
    if (view === 'none') return t('folder.none');
    return view.slice(7);
  }

  function sortNotes(arr) {
    const dir = settingsCache.sortDir === 'asc' ? 1 : -1;
    const by = settingsCache.sortBy || 'updated';
    const keyOf = {
      updated: (n) => n.updatedAt || 0,
      created: (n) => n.createdAt || 0,
      title: (n) => displayTitle(n).toLocaleLowerCase('tr-TR'),
      text: (n) => (n.enc ? '' : n.text || '').toLocaleLowerCase('tr-TR'),
      starred: (n) => (n.starred ? 1 : 0),
      color: (n) => String(n.color || ''),
    }[by] || ((n) => n.updatedAt || 0);
    return arr.slice().sort((a, b) => {
      const ka = keyOf(a);
      const kb = keyOf(b);
      if (ka !== kb) return (ka < kb ? -1 : 1) * dir;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  function navButton(label, onClick, active) {
    return { label, onClick, active };
  }

  function renderSidebar(active, trashCount) {
    document.querySelectorAll('.nav[data-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === view);
    });
    $('cntAll').textContent = active.length;
    $('cntStarred').textContent = active.filter((n) => n.starred).length;
    $('cntTrash').textContent = trashCount;

    const box = $('notebooks');
    box.textContent = '';
    const names = sortFolderNames([...new Set([...active.map((n) => n.folder || ''), ...savedFolders].filter(Boolean))]);
    const rows = names.map((f) => ({ key: 'folder:' + f, name: f, folder: f }));
    rows.push({ key: 'none', name: t('folder.none'), folder: '' });
    for (const r of rows) {
      const count = active.filter((n) => (n.folder || '') === r.folder).length;
      const row = document.createElement('div');
      row.className = 'nb' + (view === r.key ? ' active' : '');
      const color = r.folder ? folderColors[r.folder] || '' : '';
      const dot = document.createElement('button');
      dot.className = 'folder-dot' + (color ? ' color-' + color : ' none');
      dot.setAttribute('aria-label', r.name);
      dot.onclick = (e) => {
        e.stopPropagation();
        if (!r.folder) return;
        const rect = dot.getBoundingClientRect();
        openColorMenu(r.folder, color, rect.left, rect.bottom + 4);
      };
      const label = document.createElement('button');
      label.className = 'nb-label';
      label.textContent = r.name;
      label.onclick = () => {
        view = r.key;
        render();
      };
      const cnt = document.createElement('em');
      cnt.className = 'cnt';
      cnt.textContent = count;
      row.append(dot, label, cnt);
      if (r.folder) {
        const del = document.createElement('button');
        del.className = 'folder-del';
        del.textContent = '×';
        del.title = t('folder.delete');
        del.setAttribute('aria-label', t('folder.delete'));
        del.onclick = (e) => {
          e.stopPropagation();
          deleteFolder(r.folder);
        };
        row.append(del);
      }
      // Notu bu defterin üstüne bırakınca klasörü değişir
      row.addEventListener('dragover', (e) => {
        if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes(DRAG_MIME)) return;
        e.preventDefault();
        row.classList.add('drop-target');
      });
      row.addEventListener('dragleave', (e) => {
        if (!row.contains(e.relatedTarget)) row.classList.remove('drop-target');
      });
      row.addEventListener('drop', (e) => {
        if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes(DRAG_MIME)) return;
        e.preventDefault();
        const id = e.dataTransfer.getData(DRAG_MIME);
        clearDropTargets();
        if (id) api.update(id, { folder: r.folder });
      });
      box.append(row);
    }
  }

  function renderItem(n, q, inTrash) {
    const li = document.createElement('li');
    li.className = 'item color-' + n.color;
    const info = document.createElement('div');
    info.className = 'info';

    const preview = document.createElement('div');
    preview.className = 'preview';
    const title = displayTitle(n);
    if (q && findRanges(title, q).length === 0) appendHighlighted(preview, snippetFor(n, q), q);
    else appendHighlighted(preview, title, q);

    const meta = document.createElement('div');
    meta.className = 'meta';
    const loc = window.i18n.locale();
    const parts = [];
    if (n.starred) parts.push('★');
    if (inTrash) {
      parts.push(t('nav.trash'));
      parts.push(formatDate(n.trashedAt));
    } else {
      parts.push(t('color.' + n.color));
      parts.push(n.open ? t('state.open') : t('state.closed'));
      if (n.below) parts.push(t('state.below'));
      if (n.alarm) parts.push(t('state.alarm') + ' ' + new Date(n.alarm).toLocaleString(loc));
      parts.push(formatDate(n.updatedAt));
    }
    meta.textContent = parts.filter(Boolean).join(' · ');
    info.append(preview, meta);
    li.append(info);

    const more = document.createElement('button');
    more.className = 'more';
    more.textContent = '⋯';
    more.title = t('common.options');
    more.setAttribute('aria-label', t('common.options'));
    more.onclick = (e) => {
      e.stopPropagation();
      const r = more.getBoundingClientRect();
      openNoteMenu(n, r.right - 170, r.bottom + 4);
    };
    li.append(more);

    if (!inTrash) {
      li.addEventListener('dblclick', () => api.open(n.id));
      li.draggable = true;
      li.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData(DRAG_MIME, n.id);
        e.dataTransfer.effectAllowed = 'move';
        li.classList.add('dragging');
      });
      li.addEventListener('dragend', () => {
        li.classList.remove('dragging');
        clearDropTargets();
      });
    }
    li.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      openNoteMenu(n, e.clientX, e.clientY);
    });
    return li;
  }

  async function render() {
    api.setView(view);
    await loadSettings();
    const notes = await api.list();
    closeMenu();
    const q = $('search').value.trim().toLocaleLowerCase('tr-TR');
    const active = notes.filter((n) => !n.trashed);
    const trashCount = notes.length - active.length;

    renderSidebar(active, trashCount);

    const candidates = q
      ? notes.filter((n) => (view === 'trash' ? !!n.trashed : !n.trashed) && matchesQuery(n, q))
      : notes.filter(inView);
    const shown = sortNotes(candidates);

    $('viewTitle').textContent = q ? t('nav.search') : viewLabel();
    $('emptyTrash').hidden = view !== 'trash' || trashCount === 0;
    $('trashHint').hidden = view !== 'trash';
    $('sortBy').value = settingsCache.sortBy || 'updated';
    $('sortDir').textContent = settingsCache.sortDir === 'asc' ? '↑' : '↓';
    $('sortDir').title = settingsCache.sortDir === 'asc' ? t('sort.asc') : t('sort.desc');

    list.textContent = '';
    empty.hidden = notes.length > 0;
    $('noResults').hidden = !(notes.length > 0 && shown.length === 0);
    for (const n of shown) list.append(renderItem(n, q, !!n.trashed));
  }

  // ---------- Olaylar ----------
  document.querySelectorAll('.nav[data-view]').forEach((b) => {
    b.addEventListener('click', () => {
      view = b.dataset.view;
      render();
    });
  });
  $('newFolder').onclick = () => openFolderDialog(null);
  $('folderSave').onclick = saveFolderName;
  $('folderCancel').onclick = () => {
    folderTarget = null;
    dlgFolder.close();
  };
  folderName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveFolderName();
    }
  });
  $('new').onclick = () => api.create('yellow');
  $('settings').onclick = () => api.openSettings();
  $('about').onclick = () => alert(t('about.text'));
  $('search').addEventListener('input', render);
  $('sortBy').addEventListener('change', async () => {
    await api.setSettings({ sortBy: $('sortBy').value });
    render();
  });
  $('sortDir').onclick = async () => {
    await loadSettings();
    await api.setSettings({ sortDir: settingsCache.sortDir === 'asc' ? 'desc' : 'asc' });
    render();
  };
  $('emptyTrash').onclick = () => {
    if (confirm(t('trash.emptyConfirm'))) api.emptyTrash();
  };
  $('importAll').onclick = async () => {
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
  $('exportAll').onclick = async () => {
    const r = await api.exportAll();
    if (r && r.ok) alert(t('alert.exported', { count: r.count }));
  };
  document.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      api.create('yellow');
    }
  });
  api.onChanged(render);
  api.onOpenView((v) => {
    view = v;
    render();
  });
  api.onNewFolder(() => openFolderDialog(null));
  render();
})();
