(() => {
  const api = window.stickyApi;
  const id = new URLSearchParams(location.search).get('id');
  const $ = (elId) => document.getElementById(elId);

  const noteEl = $('note');
  const titleEl = $('title');
  const ta = $('text');
  const pin = $('pin');
  const layerBtn = $('layer');
  const moreBtn = $('more');
  const menuEl = $('menu');
  const lockPanel = $('lockPanel');
  const unlockPw = $('unlockPw');
  const unlockErr = $('unlockErr');
  const dlgAlarm = $('dlgAlarm');
  const alarmAt = $('alarmAt');
  const alarmErr = $('alarmErr');
  const dlgLock = $('dlgLock');
  const lockPw1 = $('lockPw1');
  const lockPw2 = $('lockPw2');
  const lockErr = $('lockErr');

  const OPACITIES = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10];
  let state = null;
  let titleTimer = null;
  let textTimer = null;
  let menuOpen = false;
  let expanded = null; // 'color' | 'opacity' | null

  const isLocked = () => !!(state && state.enc);
  const isLockedView = () => isLocked() && !state.unlocked;

  // Yazı tipi ayarları (yeni not varsayılanlarından gelir)
  function applyFont() {
    const f = (state && state.font) || {};
    const size = f.size || 15;
    const family = f.family || 'Segoe UI';
    const style = f.italic ? 'italic' : 'normal';
    ta.style.fontFamily = family;
    ta.style.fontSize = size + 'px';
    ta.style.fontWeight = f.bold ? '700' : '400';
    ta.style.fontStyle = style;
    titleEl.style.fontFamily = family;
    titleEl.style.fontSize = size + 1 + 'px';
    titleEl.style.fontWeight = f.bold ? '700' : '600';
    titleEl.style.fontStyle = style;
  }

  function applyState() {
    applyFont();
    noteEl.className = 'note color-' + state.color;
    pin.classList.toggle('on', !!state.alwaysOnTop);
    pin.setAttribute('aria-pressed', String(!!state.alwaysOnTop));
    layerBtn.classList.toggle('on', !!state.below);
    layerBtn.title = state.below ? t('menu.showAbove') : t('menu.showBelow');
    layerBtn.setAttribute('aria-label', layerBtn.title);
    const lv = isLockedView();
    lockPanel.hidden = !lv;
    titleEl.hidden = lv || !!state.hideTitle;
    ta.hidden = lv || !!state.hideContent;
  }

  function save(patch) {
    if (!state) return;
    Object.assign(state, patch);
    api.update(id, patch);
  }

  // Bekleyen kayıtları hemen gönderir
  function flushTitle() {
    if (titleTimer) {
      clearTimeout(titleTimer);
      titleTimer = null;
      api.update(id, { title: titleEl.value });
    }
  }
  function flushText() {
    if (textTimer) {
      clearTimeout(textTimer);
      textTimer = null;
      api.update(id, { text: ta.value });
    }
  }
  function flush() {
    flushTitle();
    flushText();
  }

  titleEl.addEventListener('input', () => {
    clearTimeout(titleTimer);
    titleTimer = setTimeout(() => {
      titleTimer = null;
      api.update(id, { title: titleEl.value });
    }, 300);
  });
  titleEl.addEventListener('blur', flushTitle);
  titleEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!ta.hidden) ta.focus();
    }
  });

  ta.addEventListener('input', () => {
    clearTimeout(textTimer);
    textTimer = setTimeout(() => {
      textTimer = null;
      api.update(id, { text: ta.value });
    }, 300);
  });
  ta.addEventListener('blur', flushText);
  window.addEventListener('beforeunload', flush);

  // Satır başındaki ☐ / ☑ kutusuna tıklanınca yalnızca o kutuyu değiştirir
  ta.addEventListener('click', () => {
    if (!state || ta.hidden || (state.enc && !state.unlocked)) return;
    const v = ta.value;
    const pos = ta.selectionStart;
    const lineStart = pos === 0 ? 0 : v.lastIndexOf('\n', pos - 1) + 1;
    if (pos - lineStart > 1) return;
    const head = v.slice(lineStart, lineStart + 2);
    let box;
    if (head === '\u2610 ') box = '\u2611';
    else if (head === '\u2611 ') box = '\u2610';
    else return;
    ta.value = v.slice(0, lineStart) + box + v.slice(lineStart + 1);
    ta.selectionStart = ta.selectionEnd = pos;
    ta.dispatchEvent(new Event('input'));
  });

  // Manager'dan gelen başlık/içerik gizleme değişiklikleri
  api.onFlags((flags) => {
    if (!state) return;
    Object.assign(state, flags);
    applyState();
  });

  // ---------- Pin / Altında / Gizleme ----------

  function togglePin() {
    if (!state) return;
    save({ alwaysOnTop: !state.alwaysOnTop });
    applyState();
  }

  function toggleBelow() {
    if (!state) return;
    if (state.below) save({ below: false, alwaysOnTop: true });
    else save({ below: true });
    applyState();
  }

  layerBtn.onclick = toggleBelow;
  pin.onclick = togglePin;
  $('add').onclick = () => {
    flush();
    api.create(state ? state.color : 'yellow');
  };
  $('close').onclick = () => {
    flush();
    api.close();
  };

  // ---------- Menü ----------

  function sep() {
    const h = document.createElement('div');
    h.className = 'msep';
    return h;
  }

  function item(label, opts = {}) {
    const b = document.createElement('button');
    b.className = 'mi' + (opts.danger ? ' danger' : '');
    b.setAttribute('role', 'menuitem');
    const mk = document.createElement('span');
    mk.className = 'mk';
    mk.textContent = opts.checked ? '●' : '';
    const lb = document.createElement('span');
    lb.className = 'lbl';
    lb.textContent = label;
    const rt = document.createElement('span');
    rt.className = 'rt';
    if (opts.expand) rt.textContent = (opts.kbd ? opts.kbd + '  ' : '') + (expanded === opts.expandKey ? '⌄' : '›');
    else rt.textContent = opts.kbd || '';
    b.append(mk, lb, rt);
    b.onclick = (e) => {
      e.stopPropagation();
      opts.onClick();
    };
    return b;
  }

  // Alt+C: palet sırasında bir sonraki rengi seçer (sona gelince başa döner)
  function cycleColor() {
    if (!state) return;
    const ids = api.palette.map((c) => c.id);
    const i = ids.indexOf(state.color);
    save({ color: ids[(i + 1) % ids.length] });
    applyState();
  }

  function colorGrid() {
    const g = document.createElement('div');
    g.className = 'swgrid';
    for (const c of api.palette) {
      const label = t('color.' + c.id);
      const b = document.createElement('button');
      b.className = 'swatch color-' + c.id + (c.id === state.color ? ' sel' : '');
      b.title = label;
      b.setAttribute('aria-label', label);
      b.onclick = (e) => {
        e.stopPropagation();
        save({ color: c.id });
        applyState();
        closeMenu();
      };
      g.append(b);
    }
    return g;
  }

  function opacityList() {
    const wrap = document.createElement('div');
    wrap.className = 'sub';
    const cur = Math.round((state.opacity ?? 1) * 100);
    for (const v of OPACITIES) {
      wrap.append(
        item(v + '%', {
          checked: v === cur,
          onClick: () => {
            save({ opacity: v / 100 });
            closeMenu();
          },
        })
      );
    }
    return wrap;
  }

  function toggleExpand(kind) {
    expanded = expanded === kind ? null : kind;
    renderMenu();
    fitMenu();
  }

  let folderNames = [];
  // Menü açılınca yıldız ve klasör bilgisi ana süreçten yeniden okunur (manager'dan değişmiş olabilir)
  function loadFolderNames() {
    api.get(id).then((n) => {
      if (n && state) {
        state.starred = !!n.starred;
        state.folder = n.folder || '';
      }
      if (menuOpen) renderMenu();
    });
    api.getSettings().then((st) => {
      folderNames = Array.isArray(st.folders) ? st.folders : [];
      if (menuOpen) renderMenu();
    });
  }
  function subList(list) {
    const wrap = document.createElement('div');
    wrap.className = 'sub';
    for (const it of list) wrap.append(item(it.label, { checked: !!it.checked, onClick: it.onClick }));
    return wrap;
  }
  // Detayı gizle: içeriği gizleyip pencereyi yalnızca başlık çubuğu kalacak kadar küçültür; tekrar basınca açar
  let expandedH = null;
  function toggleDetail() {
    const bar = document.querySelector('header.bar');
    const barH = bar ? bar.offsetHeight + 2 : 40;
    if (!state.hideContent) {
      expandedH = window.innerHeight;
      save({ hideContent: true });
      applyState();
      api.setSize(id, window.innerWidth, barH);
    } else {
      save({ hideContent: false });
      applyState();
      api.setSize(id, window.innerWidth, expandedH || 280);
    }
  }
  function resizeNote(mode) {
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    let w = cw;
    let h = ch;
    if (mode === 'smaller') {
      w = Math.round(cw * 0.8);
      h = Math.round(ch * 0.8);
    } else if (mode === 'larger') {
      w = Math.round(cw * 1.25);
      h = Math.round(ch * 1.25);
    } else if (mode === 'default') {
      w = 280;
      h = 280;
    } else if (mode === 'fit') {
      h = Math.max(120, ch - ta.clientHeight + ta.scrollHeight);
    }
    api.setSize(id, w, h);
  }
  function printNote() {
    flush();
    api.print({ title: titleEl.value, text: ta.value });
  }
  function sizeList() {
    return subList([
      { label: t('menu.smaller'), onClick: () => { closeMenu(); resizeNote('smaller'); } },
      { label: t('menu.larger'), onClick: () => { closeMenu(); resizeNote('larger'); } },
      { label: t('menu.defaultSize'), onClick: () => { closeMenu(); resizeNote('default'); } },
      { label: t('menu.fitContent'), onClick: () => { closeMenu(); resizeNote('fit'); } },
    ]);
  }
  function shareList() {
    return subList([
      { label: t('menu.copyText'), onClick: () => { closeMenu(); api.copyText(ta.value); } },
      { label: t('menu.sendMail'), onClick: () => { closeMenu(); api.mail(titleEl.value, ta.value); } },
    ]);
  }
  function folderList() {
    const cur = state.folder || '';
    const names = ['', ...folderNames.filter((f) => f && f !== '')];
    return subList(
      names.map((f) => ({
        label: f === '' ? t('folder.none') : f,
        checked: f === cur,
        onClick: () => {
          closeMenu();
          save({ folder: f });
        },
      }))
    );
  }
  function renderMenu() {
    menuEl.textContent = '';

    if (isLockedView()) {
      menuEl.append(
        item(t('menu.unlock'), {
          onClick: () => {
            closeMenu();
            unlockPw.focus();
          },
        }),
        sep(),
        item(t('menu.deleteNote'), {
          danger: true,
          onClick: () => {
            closeMenu();
            deleteNote();
          },
        })
      );
      return;
    }

    menuEl.append(
      item(t('menu.newNote'), {
        kbd: 'Alt+N',
        onClick: () => {
          closeMenu();
          flush();
          api.create(state.color);
        },
      }),
      item(t('menu.color'), { kbd: 'Alt+C', expand: true, expandKey: 'color', onClick: () => toggleExpand('color') })
    );
    if (expanded === 'color') menuEl.append(colorGrid());

    menuEl.append(item(t('menu.opacity'), { expand: true, expandKey: 'opacity', onClick: () => toggleExpand('opacity') }));
    if (expanded === 'opacity') menuEl.append(opacityList());

    menuEl.append(
      sep(),
      item(t('menu.setAlarm'), {
        kbd: 'Alt+A',
        onClick: () => {
          closeMenu();
          openAlarm();
        },
      }),
      item(t('menu.duplicate'), {
        kbd: 'Alt+D',
        onClick: () => {
          closeMenu();
          duplicate();
        },
      }),
      item(t('menu.alwaysOnTop'), {
        kbd: 'Alt+T',
        checked: !!state.alwaysOnTop,
        onClick: () => {
          closeMenu();
          togglePin();
        },
      }),
      item(isLocked() ? t('menu.removeLock') : t('menu.lock'), {
        kbd: 'Alt+L',
        onClick: () => {
          closeMenu();
          lockToggle();
        },
      }),
      item(t('menu.export'), {
        onClick: () => {
          closeMenu();
          exportNote();
        },
      }),
      sep(),
      item(t('menu.size'), { expand: true, expandKey: 'size', onClick: () => toggleExpand('size') })
    );
    if (expanded === 'size') menuEl.append(sizeList());

    menuEl.append(
      item(state.starred ? t('menu.unstar') : t('menu.star'), {
        checked: !!state.starred,
        onClick: () => {
          closeMenu();
          save({ starred: !state.starred });
        },
      }),
      item(t('menu.share'), { expand: true, expandKey: 'share', onClick: () => toggleExpand('share') })
    );
    if (expanded === 'share') menuEl.append(shareList());

    menuEl.append(item(t('folder.move'), { expand: true, expandKey: 'folder', onClick: () => toggleExpand('folder') }));
    if (expanded === 'folder') menuEl.append(folderList());

    menuEl.append(
      item(t('menu.print'), {
        kbd: 'Ctrl+P',
        onClick: () => {
          closeMenu();
          printNote();
        },
      }),
      item(t('menu.openDataFolder'), {
        onClick: () => {
          closeMenu();
          api.openDataFolder();
        },
      }),
      sep(),
      item(t('format.bold'), {
        kbd: 'Ctrl+B',
        checked: !!curFont().bold,
        onClick: () => {
          closeMenu();
          changeFont({ bold: !curFont().bold });
        },
      }),
      item(t('format.italic'), {
        kbd: 'Ctrl+I',
        checked: !!curFont().italic,
        onClick: () => {
          closeMenu();
          changeFont({ italic: !curFont().italic });
        },
      }),
      item(t('menu.biggerText'), {
        onClick: () => {
          closeMenu();
          changeFont({ size: curFont().size + 1 });
        },
      }),
      item(t('menu.smallerText'), {
        onClick: () => {
          closeMenu();
          changeFont({ size: curFont().size - 1 });
        },
      }),
      item(t('menu.checklist'), {
        kbd: 'Alt+K',
        onClick: () => {
          closeMenu();
          checklistToggle();
        },
      }),
      sep(),
      item(state.below ? t('menu.showAbove') : t('menu.showBelow'), {
        onClick: () => {
          closeMenu();
          toggleBelow();
        },
      }),
      item(state.hideContent ? t('menu.showDetail') : t('menu.minimize'), {
        kbd: 'Alt+M',
        onClick: () => {
          closeMenu();
          toggleDetail();
        },
      }),
      item(state.hideTitle ? t('menu.showTitle') : t('menu.hideTitle'), {
        onClick: () => {
          closeMenu();
          save({ hideTitle: !state.hideTitle });
          applyState();
        },
      }),
      item(state.hideContent ? t('menu.showContent') : t('menu.hideContent'), {
        onClick: () => {
          closeMenu();
          save({ hideContent: !state.hideContent });
          applyState();
        },
      }),
      sep(),
      item(t('menu.deleteNote'), {
        danger: true,
        kbd: 'Alt+Del',
        onClick: () => {
          closeMenu();
          deleteNote();
        },
      })
    );
  }

  // Menü açıkken pencere, menü sığsın diye geçici olarak uzar
  function fitMenu() {
    if (!menuOpen) return;
    const needed = menuEl.offsetTop + menuEl.offsetHeight + 8;
    api.fit(Math.max(window.innerHeight, needed));
  }

  function openMenu() {
    menuOpen = true;
    expanded = null;
    renderMenu();
    loadFolderNames();
    menuEl.hidden = false;
    moreBtn.setAttribute('aria-expanded', 'true');
    fitMenu();
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    expanded = null;
    menuEl.hidden = true;
    menuEl.textContent = '';
    moreBtn.setAttribute('aria-expanded', 'false');
    api.fit(null);
  }

  moreBtn.onclick = (e) => {
    e.stopPropagation();
    if (menuOpen) closeMenu();
    else openMenu();
  };
  document.addEventListener('mousedown', (e) => {
    if (menuOpen && !menuEl.contains(e.target) && e.target !== moreBtn) closeMenu();
  });
  window.addEventListener('blur', closeMenu);

  // ---------- Çoğalt / sil / dışa aktar ----------

  function duplicate() {
    flush();
    api.duplicate(id);
  }

  function deleteNote() {
    if (confirm(t('confirm.deleteNote'))) api.remove(id);
  }

  async function exportNote() {
    flush();
    const r = await api.exportNote(id);
    if (r && r.error) alert(r.error);
  }

  // ---------- Biçim ve kontrol listesi ----------

  const curFont = () => ({ family: 'Segoe UI', size: 15, bold: false, italic: false, ...((state && state.font) || {}) });

  function changeFont(p) {
    if (!state) return;
    const f = { ...curFont(), ...p };
    f.size = Math.min(28, Math.max(10, f.size));
    save({ font: f });
    applyState();
  }

  // Imleçin bulunduğu satırı ☐ / ☑ kontrol listesi satırına çevirir veya işaretini değiştirir
  function checklistToggle() {
    if (!state || ta.hidden) return;
    const v = ta.value;
    const pos = ta.selectionStart;
    const lineStart = pos === 0 ? 0 : v.lastIndexOf('\n', pos - 1) + 1;
    let lineEnd = v.indexOf('\n', pos);
    if (lineEnd === -1) lineEnd = v.length;
    const line = v.slice(lineStart, lineEnd);
    let next;
    if (line.startsWith('☐ ')) next = '☑ ' + line.slice(2);
    else if (line.startsWith('☑ ')) next = '☐ ' + line.slice(2);
    else next = '☐ ' + line;
    ta.value = v.slice(0, lineStart) + next + v.slice(lineEnd);
    const newPos = Math.max(lineStart, pos + (next.length - line.length));
    ta.selectionStart = ta.selectionEnd = newPos;
    ta.dispatchEvent(new Event('input'));
    ta.focus();
  }

  // ---------- Alarm ----------

  function toLocalInput(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function openAlarm() {
    if (isLockedView()) {
      unlockPw.focus();
      return;
    }
    alarmErr.hidden = true;
    const now = new Date();
    now.setSeconds(0, 0);
    alarmAt.min = toLocalInput(now);
    const base = state.alarm ? new Date(state.alarm) : new Date(Date.now() + 10 * 60000);
    alarmAt.value = toLocalInput(base);
    dlgAlarm.showModal();
    alarmAt.focus();
  }

  $('alarmSave').onclick = () => {
    const t0 = Date.parse(alarmAt.value);
    if (!alarmAt.value || Number.isNaN(t0)) {
      alarmErr.textContent = t('alarm.invalid');
      alarmErr.hidden = false;
      return;
    }
    if (t0 <= Date.now()) {
      alarmErr.textContent = t('alarm.past');
      alarmErr.hidden = false;
      return;
    }
    const iso = new Date(t0).toISOString();
    api.setAlarm(id, iso);
    state.alarm = iso;
    dlgAlarm.close();
  };
  $('alarmRemove').onclick = () => {
    api.setAlarm(id, null);
    if (state) state.alarm = null;
    dlgAlarm.close();
  };
  $('alarmCancel').onclick = () => dlgAlarm.close();

  // ---------- Kilit ----------

  function lockToggle() {
    if (isLocked()) {
      if (!state.unlocked) {
        unlockPw.focus();
        return;
      }
      removeLock();
      return;
    }
    lockPw1.value = '';
    lockPw2.value = '';
    lockErr.hidden = true;
    dlgLock.showModal();
    lockPw1.focus();
  }

  async function removeLock() {
    flush();
    const r = await api.removeLock(id);
    if (!r.ok) {
      alert(r.error);
      return;
    }
    state.enc = null;
    state.unlocked = false;
    applyState();
  }

  $('lockSave').onclick = async () => {
    const a = lockPw1.value;
    const b = lockPw2.value;
    let err = '';
    if (a.length < 4) err = t('lock.minLength');
    else if (a !== b) err = t('lock.mismatch');
    if (err) {
      lockErr.textContent = err;
      lockErr.hidden = false;
      return;
    }
    flush();
    const r = await api.lock(id, a);
    if (!r.ok) {
      lockErr.textContent = r.error;
      lockErr.hidden = false;
      return;
    }
    lockPw1.value = '';
    lockPw2.value = '';
    state.enc = true; // yerel işaret; gerçek veri ana süreçte şifreli
    state.unlocked = true;
    dlgLock.close();
    applyState();
  };
  $('lockCancel').onclick = () => dlgLock.close();

  async function doUnlock() {
    unlockErr.hidden = true;
    const r = await api.unlock(id, unlockPw.value);
    if (!r.ok) {
      unlockErr.textContent = r.error;
      unlockErr.hidden = false;
      unlockPw.select();
      return;
    }
    unlockPw.value = '';
    state.unlocked = true;
    titleEl.value = r.title;
    ta.value = r.text;
    applyState();
    ta.focus();
  }
  $('unlockBtn').onclick = doUnlock;
  unlockPw.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doUnlock();
  });

  // ---------- Klavye kısayolları ----------

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (menuOpen) closeMenu();
      return;
    }
    if (!state) return;
    if (e.ctrlKey && !e.altKey && (e.key === 'n' || e.key === 'N')) {
      e.preventDefault();
      flush();
      api.create(state.color);
      return;
    }
    if (e.ctrlKey && !e.altKey && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      changeFont({ bold: !curFont().bold });
      return;
    }
    if (e.ctrlKey && !e.altKey && (e.key === 'i' || e.key === 'I')) {
      e.preventDefault();
      changeFont({ italic: !curFont().italic });
      return;
    }
    if (e.key === 'F2') {
      e.preventDefault();
      if (state.hideTitle) {
        save({ hideTitle: false });
        applyState();
      }
      titleEl.focus();
      return;
    }
    if (e.altKey && e.key === 'Delete') {
      e.preventDefault();
      closeMenu();
      deleteNote();
      return;
    }
    if (e.ctrlKey && !e.altKey && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      printNote();
      return;
    }
    if (!e.altKey || e.ctrlKey) return;
    const actions = {
      n: () => {
        flush();
        api.create(state.color);
      },
      t: togglePin,
      a: openAlarm,
      d: duplicate,
      l: lockToggle,
      k: checklistToggle,
      c: cycleColor,
      m: () => toggleDetail(),
    };
    const act = actions[e.key.toLowerCase()];
    if (act) {
      e.preventDefault();
      closeMenu();
      act();
    }
  });

  // ---------- Açılış ----------

  (async () => {
    await window.i18n.load(api);
    state = id ? await api.get(id) : null;
    if (!state) {
      document.body.textContent = t('note.notFound');
      return;
    }
    state.unlocked = false;
    // Not modu: koyu ise arka plan koyu olur; otomatik ise uygulama temasını izler
    const mode = state.mode || 'auto';
    document.body.classList.toggle('note-dark', mode === 'dark' || (mode === 'auto' && document.body.classList.contains('theme-dark')));
    // Alarm çalındığında seçili ses bu pencerede çalınır
    api.onRing((sound) => window.stickyAudio.play(sound));
    titleEl.value = state.title || '';
    ta.value = state.text || '';
    applyState();
    if (isLockedView()) unlockPw.focus();
    else if (!ta.hidden) ta.focus();
    else if (!titleEl.hidden) titleEl.focus();
  })();
})();
