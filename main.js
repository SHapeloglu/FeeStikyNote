const { app, BrowserWindow, ipcMain, screen, Notification, dialog, globalShortcut, shell, clipboard, Tray, Menu, nativeImage } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const COLORS = [
  'yellow', 'blue', 'green', 'pink', 'purple', 'gray', 'white', 'dark',
  'red', 'orange', 'gold', 'mint', 'azure', 'tan', 'lightgray',
];
const MIN_OPACITY = 0.1;
const LANGS = ['tr', 'en'];
// Veri klasörü: userData içindeki location.json işaretçisine göre (boşsa varsayılan klasör)
const POINTER_FILE = () => path.join(app.getPath('userData'), 'location.json');
let dataDirCache = null;
const defaultDataDir = () => app.getPath('userData');
// Tanılama günlüğü: uygulamanın açılış, tepsi ve kapanış olaylarını veri klasöründeki log.txt'ye yazar
function logLine(text) {
  try {
    const file = path.join(dataDir(), 'log.txt');
    let old = '';
    try {
      old = fs.readFileSync(file, 'utf8');
    } catch {
      old = '';
    }
    if (old.length > 200000) old = old.slice(-100000);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${old}${new Date().toISOString()} ${text}\n`, 'utf8');
  } catch {
    // günlük yazılamazsa uygulama çalışmaya devam eder
  }
}
process.on('uncaughtException', (err) => logLine('yakalanmayan hata: ' + (err && err.stack ? err.stack : err)));
process.on('exit', (code) => logLine('süreç çıktı, kod=' + code));

function dataDir() {
  if (dataDirCache) return dataDirCache;
  let dir = '';
  try {
    const p = JSON.parse(fs.readFileSync(POINTER_FILE(), 'utf8'));
    if (p && typeof p.dir === 'string' && p.dir && isDir(p.dir)) dir = p.dir;
  } catch {
    dir = '';
  }
  dataDirCache = dir || defaultDataDir();
  return dataDirCache;
}
const notesFile = () => path.join(dataDir(), 'notes.json');

// main.js tarafında gösterilen metinler (bildirim, hata, dosya penceresi). Türkçe varsayılandır.
const MSG = {
  tr: {
    'win.note': 'Not',
    'backup.missing': 'Otomatik yedek klasörü bulunamadı. Ayarlardan klasörü kontrol edin.',
    'win.manager': 'Notlarım',
    'tray.tip': 'Fee Stiky Note',
    'tray.show': 'Notları göster',
    'tray.newNote': 'Yeni not',
    'tray.paste': 'Panodan yeni not',
    'tray.showAll': 'Tüm notları göster',
    'tray.hideAll': 'Tüm notları gizle',
    'tray.sort': 'Sıralama ölçütü',
    'tray.sort.title': 'Başlık',
    'tray.sort.text': 'Not',
    'tray.sort.color': 'Renk',
    'tray.sort.starred': 'Yıldızlı',
    'tray.sort.created': 'Oluşturulma tarihi',
    'tray.notebooks': 'Not defterleri',
    'tray.noNotebooks': 'Henüz not defteri yok',
    'tray.newNotebook': 'Yeni not defteri',
    'tray.explorer': 'Veri klasörünü aç',
    'tray.settings': 'Ayarlar',
    'tray.about': 'Hakkında',
    'tray.help': 'Yardım',
    'tray.helpText': 'Alt+N yeni not, Alt+V panodan yeni not, Alt+S tüm notları göster, Alt+H tüm notları gizle, Alt+G sonraki nota geç, Alt+X veri klasörünü aç.',
    'tray.version': 'Sürüm 1.0.0',
    'tray.quit': 'Çıkış',
    'win.settings': 'Yeni not varsayılanları',
    'notif.title': 'Not hatırlatıcısı',
    'notif.locked': 'Kilitli not',
    'notif.untitled': 'Not',
    'copy.suffix': ' (kopya)',
    'lock.alreadyLocked': 'Bu not zaten kilitli veya bulunamadı.',
    'lock.minLength': 'Parola en az 4 karakter olmalı.',
    'lock.notLocked': 'Bu not kilitli değil.',
    'lock.unlockFirst': 'Önce notun kilidini açın.',
    'lock.wrong': 'Parola yanlış.',
    'export.notFound': 'Not bulunamadı.',
    'export.locked': 'Kilitli not dışa aktarılamaz. Önce kilidini kaldırın.',
    'export.filter': 'Metin dosyası',
    'import.readError': 'Dosya okunamadı veya geçerli bir JSON değil.',
    'import.notBackup': 'Bu dosya bir Fee Stiky Note yedeği değil.',
  },
  en: {
    'win.note': 'Note',
    'backup.missing': 'A backup folder was not found. Check the folder in Settings.',
    'win.manager': 'My Notes',
    'tray.tip': 'Fee Stiky Note',
    'tray.show': 'Show notes',
    'tray.newNote': 'New note',
    'tray.paste': 'New note from clipboard',
    'tray.showAll': 'Show all notes',
    'tray.hideAll': 'Hide all notes',
    'tray.sort': 'Sort by',
    'tray.sort.title': 'Title',
    'tray.sort.text': 'Note',
    'tray.sort.color': 'Color',
    'tray.sort.starred': 'Starred',
    'tray.sort.created': 'Created date',
    'tray.notebooks': 'Notebooks',
    'tray.noNotebooks': 'No notebooks yet',
    'tray.newNotebook': 'New notebook',
    'tray.explorer': 'Open data folder',
    'tray.settings': 'Settings',
    'tray.about': 'About',
    'tray.help': 'Help',
    'tray.helpText': 'Alt+N new note, Alt+V new note from clipboard, Alt+S show all notes, Alt+H hide all notes, Alt+G next note, Alt+X open data folder.',
    'tray.version': 'Version 1.0.0',
    'tray.quit': 'Exit',
    'win.settings': 'New note defaults',
    'notif.title': 'Note reminder',
    'notif.locked': 'Locked note',
    'notif.untitled': 'Note',
    'copy.suffix': ' (copy)',
    'lock.alreadyLocked': 'This note is already locked or was not found.',
    'lock.minLength': 'Password must be at least 4 characters.',
    'lock.notLocked': 'This note is not locked.',
    'lock.unlockFirst': 'Unlock the note first.',
    'lock.wrong': 'Wrong password.',
    'export.notFound': 'Note not found.',
    'export.locked': 'A locked note cannot be exported. Remove its lock first.',
    'export.filter': 'Text file',
    'import.readError': 'Could not read the file or it is not valid JSON.',
    'import.notBackup': 'This file is not a Fee Stiky Note backup.',
  },
};

// Seçili dile göre MSG metnini döndürür
function msg(key) {
  const lang = settings && LANGS.includes(settings.language) ? settings.language : 'tr';
  return (MSG[lang] && MSG[lang][key]) || MSG.tr[key] || key;
}

let notes = [];
const noteWins = new Map(); // id -> BrowserWindow
const sessions = new Map(); // id -> { key, salt, title, text } (kilidi açık notlar)
const fitState = new Map(); // BrowserWindow id -> menü için büyütülmeden önceki içerik boyutu
let manager = null;
let saveTimer = null;
let alarmTimer = null;
let backupTimer = null;
let quitting = false;

// ---------- Yeni not varsayılanları ----------
const FONTS = ['Segoe UI', 'Calibri', 'Arial', 'Georgia', 'Consolas', 'Verdana'];
const THEMES = ['light', 'dark', 'system'];
const SORTS = ['updated', 'created', 'title', 'text', 'starred', 'color'];
const NOTE_MODES = ['light', 'dark', 'auto'];
const PALETTES = ['standard', 'pastel', 'classic'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_SHORTCUTS = {
  newNote: 'Alt+N',
  pasteNote: 'Alt+V',
  showAll: 'Alt+S',
  hideAll: 'Alt+H',
  nextNote: 'Alt+G',
  explorer: 'Alt+X',
};
const SHORTCUT_ACTIONS = Object.keys(DEFAULT_SHORTCUTS);
const ACCEL_RE = /^((Ctrl|Alt|Shift)\+)+([A-Z0-9]|F([1-9]|1[0-2])|Delete|Space)$|^F([1-9]|1[0-2])$/;
const shortcutStatus = {};
const BACKUP_PREFIX = 'sticky-notes-yedek-';
const BACKUP_RE = /^sticky-notes-yedek-\d{4}-\d{2}-\d{2}\.json$/;
const BACKUP_KEEP = 30;
const BACKUP_INTERVAL_MS = 60 * 60 * 1000;
const DEFAULT_SETTINGS = {
  color: 'yellow',
  opacity: 1,
  alwaysOnTop: false,
  font: { family: 'Segoe UI', size: 15, bold: false, italic: false },
  theme: 'light',
  sortBy: 'updated',
  sortDir: 'desc',
  accent: '',
  noteMode: 'auto',
  palette: 'standard',
  alarmSound: 'bip',
  customSounds: [],
  shortcuts: { ...DEFAULT_SHORTCUTS },
  language: 'tr',
  startWithWindows: true,
  startupDefaultV2: false,
  showAllOnStart: false,
  alwaysShowTitle: false,
  autoBackup: { enabled: false, folder: '', folder2: '', lastRun: '' },
  folders: [], // notsuz da olsa oluşturulan klasör adları
  folderColors: {}, // klasör adı -> renk kimliği (COLORS içinden)
};
const settingsFile = () => path.join(dataDir(), 'settings.json');
let settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
let settingsWin = null;

app.setName('Fee Stiky Note');
// Veri klasörü eski adda (%APPDATA%\Sticky Notes) kalsın: notlar ve ayarlar adla birlikte kaybolmasın
app.setPath('userData', path.join(app.getPath('appData'), 'Sticky Notes'));
app.setAppUserModelId('com.example.stickynotes');
app.on('will-quit', () => globalShortcut.unregisterAll());

function loadNotes() {
  try {
    const data = JSON.parse(fs.readFileSync(notesFile(), 'utf8'));
    notes = Array.isArray(data) ? data : [];
    // Eski notes.json dosyalarında folder alanı yok: varsayılan ''
    for (const n of notes) {
      if (n && typeof n === 'object') n.folder = typeof n.folder === 'string' ? n.folder : '';
    }
  } catch {
    notes = [];
  }
}

function writeNotes() {
  const file = notesFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(notes, null, 2), 'utf8');
  fs.renameSync(file + '.tmp', file);
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      writeNotes();
    } catch (err) {
      console.error('Kayıt hatası:', err);
    }
  }, 150);
}

function findNote(id) {
  return notes.find((n) => n.id === id);
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function notifyManager() {
  if (manager && !manager.isDestroyed()) manager.webContents.send('notes:changed');
  rebuildTrayMenu();
}

// ---------- Şifreleme (kilitli notlar) ----------

function deriveKey(password, saltB64) {
  return crypto.scryptSync(password, Buffer.from(saltB64, 'base64'), 32);
}

function encryptPayload(key, payload) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
}

function decryptPayload(key, enc) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(enc.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(enc.tag, 'base64'));
  const out = Buffer.concat([decipher.update(Buffer.from(enc.data, 'base64')), decipher.final()]);
  return JSON.parse(out.toString('utf8'));
}

// Açık oturumdaki kilitli notu şifreli olarak diske yazar
function persistSession(id) {
  const n = findNote(id);
  const s = sessions.get(id);
  if (!n || !s) return;
  n.enc = { salt: s.salt, ...encryptPayload(s.key, { title: s.title, text: s.text }) };
  scheduleSave();
}

function lockNote(id, password) {
  const n = findNote(id);
  if (!n || n.enc) return { ok: false, error: msg('lock.alreadyLocked') };
  if (typeof password !== 'string' || password.length < 4) {
    return { ok: false, error: msg('lock.minLength') };
  }
  const salt = crypto.randomBytes(16).toString('base64');
  const key = deriveKey(password, salt);
  sessions.set(id, { key, salt, title: n.title || '', text: n.text || '' });
  n.title = '';
  n.text = '';
  persistSession(id);
  notifyManager();
  return { ok: true };
}

function unlockNote(id, password) {
  const n = findNote(id);
  if (!n || !n.enc) return { ok: false, error: msg('lock.notLocked') };
  try {
    const key = deriveKey(String(password ?? ''), n.enc.salt);
    const payload = decryptPayload(key, n.enc);
    const title = payload.title || '';
    const text = payload.text || '';
    sessions.set(id, { key, salt: n.enc.salt, title, text });
    return { ok: true, title, text };
  } catch {
    return { ok: false, error: msg('lock.wrong') };
  }
}

function removeLock(id) {
  const n = findNote(id);
  const s = sessions.get(id);
  if (!n || !n.enc) return { ok: false, error: msg('lock.notLocked') };
  if (!s) return { ok: false, error: msg('lock.unlockFirst') };
  n.title = s.title;
  n.text = s.text;
  n.updatedAt = Date.now();
  delete n.enc;
  sessions.delete(id);
  scheduleSave();
  notifyManager();
  return { ok: true };
}

// ---------- Pencere yönetimi ----------

// Üstte / altında gösterme durumunu pencereye uygular.
// Altında: pencere üst sıralamada değildir ve tıklamalar altındaki pencereye/masaüstüne geçer.
function applyStacking(id) {
  const n = findNote(id);
  const w = noteWins.get(id);
  if (!n || !w || w.isDestroyed()) return;
  if (n.below) {
    w.setAlwaysOnTop(false);
    w.setIgnoreMouseEvents(true, { forward: true });
  } else {
    w.setIgnoreMouseEvents(false);
    w.setAlwaysOnTop(!!n.alwaysOnTop, 'floating');
  }
}

// Başlık/içerik gizleme durumunu açık not penceresine iletir
function sendFlags(id) {
  const w = noteWins.get(id);
  const n = findNote(id);
  if (w && !w.isDestroyed() && n) {
    w.webContents.send('note:flags', { hideTitle: !!n.hideTitle && !settings.alwaysShowTitle, hideContent: !!n.hideContent });
  }
}

const FOLDER_NAME_MAX = 40;
const FOLDER_MAX_COUNT = 100;

// Klasör renklerini temizler: yalnızca geçerli renk kimliği olan metin değerler; en fazla FOLDER_MAX_COUNT adet
function sanitizeFolderColors(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
  const out = new Map();
  for (const [k, v] of Object.entries(map)) {
    if (typeof v !== 'string' || !COLORS.includes(v)) continue;
    const name = k.trim().slice(0, FOLDER_NAME_MAX);
    if (!name || out.has(name)) continue;
    out.set(name, v);
    if (out.size >= FOLDER_MAX_COUNT) break;
  }
  return Object.fromEntries(out);
}

// Klasör adlarını temizler: metin, kırpılmış, boş olmayan, tekil; en fazla FOLDER_MAX_COUNT adet
function sanitizeFolders(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const v of list) {
    if (typeof v !== 'string') continue;
    const name = v.trim().slice(0, FOLDER_NAME_MAX);
    if (!name || out.includes(name)) continue;
    out.push(name);
    if (out.length >= FOLDER_MAX_COUNT) break;
  }
  return out;
}

function sanitizeShortcuts(input, cur) {
  const out = { ...cur };
  if (!input || typeof input !== 'object') return out;
  for (const k of SHORTCUT_ACTIONS) {
    const v = input[k];
    if (v === '') out[k] = '';
    else if (typeof v === 'string' && ACCEL_RE.test(v)) out[k] = v;
  }
  return out;
}

function normalizeSettings(input) {
  const src = input && typeof input === 'object' ? input : {};
  const f = src.font && typeof src.font === 'object' ? src.font : {};
  const ab = src.autoBackup && typeof src.autoBackup === 'object' ? src.autoBackup : {};
  const cur = settings;
  const size = Number(f.size);
  return {
    color: COLORS.includes(src.color) ? src.color : cur.color,
    opacity:
      typeof src.opacity === 'number' && Number.isFinite(src.opacity)
        ? Math.min(1, Math.max(MIN_OPACITY, src.opacity))
        : cur.opacity,
    alwaysOnTop: typeof src.alwaysOnTop === 'boolean' ? src.alwaysOnTop : cur.alwaysOnTop,
    font: {
      family: FONTS.includes(f.family) ? f.family : cur.font.family,
      size: Number.isFinite(size) ? Math.min(28, Math.max(10, Math.round(size))) : cur.font.size,
      bold: typeof f.bold === 'boolean' ? f.bold : cur.font.bold,
      italic: typeof f.italic === 'boolean' ? f.italic : cur.font.italic,
    },
    theme: THEMES.includes(src.theme) ? src.theme : cur.theme,
    sortBy: SORTS.includes(src.sortBy) ? src.sortBy : cur.sortBy,
    sortDir: src.sortDir === 'asc' || src.sortDir === 'desc' ? src.sortDir : cur.sortDir,
    accent: src.accent === '' ? '' : typeof src.accent === 'string' && HEX.test(src.accent) ? src.accent : cur.accent,
    noteMode: NOTE_MODES.includes(src.noteMode) ? src.noteMode : cur.noteMode,
    palette: PALETTES.includes(src.palette) ? src.palette : cur.palette,
    alarmSound:
      typeof src.alarmSound === 'string' && src.alarmSound.length > 0 && src.alarmSound.length <= 120
        ? src.alarmSound
        : cur.alarmSound,
    customSounds: Array.isArray(src.customSounds)
      ? src.customSounds
          .filter((x) => typeof x === 'string' && /^[^\\/:*?"<>|]{1,120}$/.test(x))
          .slice(0, 50)
      : cur.customSounds,
    shortcuts: sanitizeShortcuts(src.shortcuts, cur.shortcuts),
    folders: sanitizeFolders(src.folders) ?? cur.folders,
    folderColors: sanitizeFolderColors(src.folderColors) ?? cur.folderColors,
    language: LANGS.includes(src.language) ? src.language : cur.language,
    startWithWindows:
      typeof src.startWithWindows === 'boolean' ? src.startWithWindows : cur.startWithWindows,
    startupDefaultV2: src.startupDefaultV2 === true,
    showAllOnStart:
      typeof src.showAllOnStart === 'boolean' ? src.showAllOnStart : cur.showAllOnStart,
    alwaysShowTitle:
      typeof src.alwaysShowTitle === 'boolean' ? src.alwaysShowTitle : cur.alwaysShowTitle,
    autoBackup: {
      enabled: typeof ab.enabled === 'boolean' ? ab.enabled : cur.autoBackup.enabled,
      folder: typeof ab.folder === 'string' ? ab.folder.slice(0, 1000) : cur.autoBackup.folder,
      folder2: typeof ab.folder2 === 'string' ? ab.folder2.slice(0, 1000) : cur.autoBackup.folder2,
      lastRun:
        typeof ab.lastRun === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ab.lastRun)
          ? ab.lastRun
          : cur.autoBackup.lastRun,
    },
  };
}

// Windows açılışında başlatma ayarını işletim sistemine uygular
function applyLoginItem() {
  try {
    app.setLoginItemSettings({ openAtLogin: !!settings.startWithWindows, name: 'Fee Stiky Note' });
  } catch (err) {
    console.error('Açılışta başlatma ayarı hatası:', err);
  }
}

function loadSettings() {
  let raw = null;
  try {
    raw = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
  } catch {
    raw = null;
  }
  settings = normalizeSettings(raw);
  if (!settings.startupDefaultV2) {
    // Bir kerelik geçiş: eski kurulumlarda da Windows açılışında başlatma varsayılan olarak açılır.
    // Kullanıcı ayarlardan istediği zaman kapatabilir; bu geçiş bir daha uygulanmaz.
    settings.startWithWindows = true;
    settings.startupDefaultV2 = true;
    try {
      fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
      fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2), 'utf8');
    } catch (err) {
      console.error('Ayar geçişi kaydedilemedi:', err);
    }
  }
  applyLoginItem();
}

// Dil ya da tema değişince açık tüm pencereleri yeniden yükler
function reloadAllWindows() {
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.reload();
  }
}

function setSettings(patch) {
  const before = settings;
  settings = normalizeSettings(patch);
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2), 'utf8');
  } catch (err) {
    console.error('Ayar kayıt hatası:', err);
  }
  applyLoginItem();
  notifyManager();
  if (JSON.stringify(before.shortcuts) !== JSON.stringify(settings.shortcuts)) registerGlobalShortcuts();
  if (
    before.language !== settings.language ||
    before.theme !== settings.theme ||
    before.palette !== settings.palette ||
    before.accent !== settings.accent ||
    before.noteMode !== settings.noteMode ||
    before.alwaysShowTitle !== settings.alwaysShowTitle
  ) {
    reloadAllWindows();
  }
  return settings;
}

// ---------- Günlük otomatik yedek ----------

// Yerel saate göre YYYY-MM-DD
function localDateString(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Klasördeki yedek dosyalarından en yenileri (BACKUP_KEEP adet) dışındakileri siler
function pruneBackups(folder) {
  try {
    // Dosya adları tarih içerdiğinden alfabetik sıra = kronolojik sıra
    const files = fs.readdirSync(folder).filter((f) => BACKUP_RE.test(f)).sort();
    const extra = files.length - BACKUP_KEEP;
    for (const f of files.slice(0, Math.max(0, extra))) {
      try {
        fs.unlinkSync(path.join(folder, f));
      } catch (err) {
        console.error('Eski yedek silinemedi:', err);
      }
    }
  } catch (err) {
    console.error('Yedek klasörü okunamadı:', err);
  }
}

// Bugün için yedek alınmadıysa yedek dosyasını yazar
function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

// Ayarda seçili ama bulunamayan yedek klasörleri ("primary" / "secondary")
function missingBackupFolders() {
  const ab = settings.autoBackup || {};
  const out = [];
  if (ab.folder && !isDir(ab.folder)) out.push('primary');
  if (ab.folder2 && !isDir(ab.folder2)) out.push('secondary');
  return out;
}

let backupWarnedDay = '';

function runAutoBackup() {
  try {
    const ab = settings.autoBackup;
    if (!ab || !ab.enabled) return;
    const missing = missingBackupFolders();
    if (missing.length && backupWarnedDay !== localDateString() && Notification.isSupported()) {
      backupWarnedDay = localDateString();
      new Notification({ title: 'Fee Stiky Note', body: msg('backup.missing') }).show();
    }
    const today = localDateString();
    if (ab.lastRun === today) return;
    // Birincil ve ikinci klasör (ör. bulut klasörü); var olan klasörlere yazılır
    const folders = [ab.folder, ab.folder2].filter(
      (f) => f && fs.existsSync(f) && fs.statSync(f).isDirectory()
    );
    if (folders.length === 0) return;
    const body = JSON.stringify({ exportedAt: new Date().toISOString(), notes }, null, 2);
    for (const folder of folders) {
      try {
        fs.writeFileSync(path.join(folder, `${BACKUP_PREFIX}${today}.json`), body, 'utf8');
        pruneBackups(folder);
      } catch (err) {
        console.error('Yedek yazılamadı:', err);
      }
    }
    setSettings({ autoBackup: { lastRun: today } });
  } catch (err) {
    console.error('Otomatik yedek hatası:', err);
  }
}

function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  settingsWin = new BrowserWindow({
    width: 420,
    height: 620,
    minWidth: 360,
    minHeight: 480,
    title: msg('win.settings'),
    autoHideMenuBar: true,
    backgroundColor: '#f3f3f3',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  settingsWin.once('ready-to-show', () => settingsWin.show());
  settingsWin.on('closed', () => {
    settingsWin = null;
  });
  settingsWin.loadFile(path.join(__dirname, 'settings.html'));
}

// Yeni notlar varsayılan ayarlarla oluşturulur
function createNote(opts) {
  const wa = screen.getPrimaryDisplay().workArea;
  const offset = (notes.length % 10) * 28;
  const note = {
    id: newId(),
    folder: '',
    title: '',
    text: typeof opts?.text === 'string' ? opts.text : '',
    starred: false,
    mode: settings.noteMode,
    hideTitle: false,
    hideContent: false,
    opacity: settings.opacity,
    below: false,
    alarm: null,
    color: settings.color,
    alwaysOnTop: settings.alwaysOnTop,
    font: { ...settings.font },
    open: true,
    bounds: { x: wa.x + 120 + offset, y: wa.y + 120 + offset, width: 280, height: 280 },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  notes.push(note);
  scheduleSave();
  openNote(note.id);
  notifyManager();
  return note;
}

function duplicateNote(id) {
  const src = findNote(id);
  if (!src) return;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = newId();
  if (!copy.enc && copy.title) copy.title = copy.title + msg('copy.suffix');
  copy.alarm = null;
  copy.open = true;
  copy.below = false;
  copy.bounds = { ...src.bounds, x: src.bounds.x + 24, y: src.bounds.y + 24 };
  copy.createdAt = Date.now();
  copy.updatedAt = Date.now();
  notes.push(copy);
  scheduleSave();
  openNote(copy.id);
  notifyManager();
}

// Kayıtlı konum hiçbir ekranda görünmüyorsa (ör. başka monitör düzeni) pencereyi ana ekranın içine taşır
function visibleBounds(b) {
  const ok = b && [b.x, b.y, b.width, b.height].every((v) => Number.isFinite(v));
  if (ok) {
    const onScreen = screen.getAllDisplays().some((d) => {
      const wa = d.workArea;
      const ix = Math.min(b.x + b.width, wa.x + wa.width) - Math.max(b.x, wa.x);
      const iy = Math.min(b.y + b.height, wa.y + wa.height) - Math.max(b.y, wa.y);
      return ix >= 60 && iy >= 60;
    });
    if (onScreen) return b;
  }
  const wa = screen.getPrimaryDisplay().workArea;
  const width = ok ? Math.min(b.width, wa.width) : 280;
  const height = ok ? Math.min(b.height, wa.height) : 280;
  return { x: wa.x + 120, y: wa.y + 120, width, height };
}

function openNote(id) {
  const note = findNote(id);
  if (!note || note.trashed) return;
  note.open = true;
  const fixed = visibleBounds(note.bounds);
  if (fixed !== note.bounds) {
    logLine('not ekran dışındaydı, taşındı: ' + id);
    note.bounds = fixed;
  }
  scheduleSave();

  const existing = noteWins.get(id);
  if (existing && !existing.isDestroyed()) {
    existing.show();
    existing.focus();
    notifyManager();
    return;
  }

  const win = new BrowserWindow({
    x: note.bounds.x,
    y: note.bounds.y,
    width: note.bounds.width,
    height: note.bounds.height,
    minWidth: 240,
    minHeight: note.hideContent ? 30 : 140,
    frame: false,
    resizable: true,
    show: false,
    alwaysOnTop: note.alwaysOnTop,
    backgroundColor: '#FFF68F',
    title: msg('win.note'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const winId = win.id;
  noteWins.set(id, win);
  applyStacking(id);

  const remember = () => {
    const n = findNote(id);
    if (!n || win.isDestroyed() || win.isMinimized() || win.isMaximized()) return;
    if (fitState.has(winId)) return; // menü için geçici büyütme: konumu kaydetme
    n.bounds = win.getBounds();
    scheduleSave();
  };
  win.on('move', remember);
  win.on('resize', remember);

  win.setOpacity(Math.max(MIN_OPACITY, note.opacity ?? 1));
  win.once('ready-to-show', () => win.show());

  win.on('closed', () => {
    noteWins.delete(id);
    fitState.delete(winId);
    const n = findNote(id);
    if (n && !quitting) {
      n.open = false; // Liste üzerinden tekrar açılabilir
      scheduleSave();
    }
    notifyManager();
  });

  win.loadFile(path.join(__dirname, 'note.html'), { query: { id } });
  notifyManager();
}

// Silme: not çöp kutusuna taşınır, kalıcı silme ayrıca yapılır
function deleteNote(id) {
  const n = findNote(id);
  if (!n) return;
  n.trashed = true;
  n.trashedAt = Date.now();
  n.open = false;
  n.alarm = null;
  sessions.delete(id);
  scheduleSave();
  const w = noteWins.get(id);
  noteWins.delete(id);
  if (w && !w.isDestroyed()) w.close();
  notifyManager();
}

function restoreNote(id) {
  const n = findNote(id);
  if (!n || !n.trashed) return;
  delete n.trashed;
  delete n.trashedAt;
  n.updatedAt = Date.now();
  scheduleSave();
  notifyManager();
}

function purgeNote(id) {
  const before = notes.length;
  notes = notes.filter((n) => !(n.id === id && n.trashed));
  if (notes.length !== before) {
    sessions.delete(id);
    scheduleSave();
    notifyManager();
  }
}

function emptyTrash() {
  const ids = notes.filter((n) => n.trashed).map((n) => n.id);
  notes = notes.filter((n) => !n.trashed);
  for (const id of ids) sessions.delete(id);
  scheduleSave();
  notifyManager();
}

// Alarm çalınca not penceresine ses bilgisi gönderilir (hazır ses kimliği ya da dosya verisi)
function soundPayload(id) {
  const name = settings.alarmSound || 'bip';
  if (!name.startsWith('custom:')) return { id: name, dataUrl: null };
  const file = name.slice(7);
  if (!settings.customSounds.includes(file)) return { id: 'bip', dataUrl: null };
  try {
    const buf = fs.readFileSync(path.join(dataDir(), 'sounds', file));
    const ext = path.extname(file).toLowerCase();
    const mime = ext === '.mp3' ? 'audio/mpeg' : ext === '.ogg' ? 'audio/ogg' : 'audio/wav';
    return { id: name, dataUrl: 'data:' + mime + ';base64,' + buf.toString('base64') };
  } catch {
    return { id: 'bip', dataUrl: null };
  }
}

function ringNote(id) {
  const w = noteWins.get(id);
  if (!w || w.isDestroyed()) return;
  const send = () => {
    if (!w.isDestroyed()) w.webContents.send('alarm:ring', soundPayload(id));
  };
  if (w.webContents.isLoading()) w.webContents.once('did-finish-load', send);
  else send();
}

// Ana süreç: veriyi yeni klasöre kopyalar, doğrular, sonra işaretçiyi değiştirir
function moveDataDir(target) {
  const from = dataDir();
  const to = path.resolve(target);
  const isDefault = to === path.resolve(defaultDataDir());
  if (to === path.resolve(from)) return { ok: true, dir: from };
  fs.mkdirSync(to, { recursive: true });
  writeNotes();
  for (const name of ['notes.json', 'settings.json']) {
    const src = path.join(from, name);
    if (!fs.existsSync(src)) continue;
    const dst = path.join(to, name);
    fs.copyFileSync(src, dst);
    if (fs.statSync(dst).size !== fs.statSync(src).size) throw new Error('Kopya doğrulanamadı: ' + name);
  }
  // Kopyalanan not dosyası okunabiliyor ve not sayısı aynı olmalı
  const check = JSON.parse(fs.readFileSync(path.join(to, 'notes.json'), 'utf8'));
  if (!Array.isArray(check) || check.length !== notes.length) throw new Error('Not sayısı eşleşmedi');
  const ptr = POINTER_FILE();
  fs.mkdirSync(path.dirname(ptr), { recursive: true });
  fs.writeFileSync(ptr, JSON.stringify({ dir: isDefault ? '' : to }), 'utf8');
  dataDirCache = isDefault ? defaultDataDir() : to;
  fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2), 'utf8');
  notifyManager();
  return { ok: true, dir: dataDirCache };
}

function runShortcut(action) {
  if (action === 'newNote') return createNote();
  if (action === 'pasteNote') return createNote({ text: clipboard.readText().slice(0, 200000) });
  if (action === 'showAll') {
    for (const n of notes) if (!n.trashed) openNote(n.id);
    return;
  }
  if (action === 'hideAll') {
    for (const w of noteWins.values()) if (!w.isDestroyed()) w.hide();
    return;
  }
  if (action === 'nextNote') {
    const wins = [...noteWins.values()].filter((w) => !w.isDestroyed() && w.isVisible());
    if (!wins.length) return;
    const cur = wins.findIndex((w) => w.isFocused());
    wins[(cur + 1) % wins.length].focus();
    return;
  }
  if (action === 'explorer') return shell.openPath(dataDir());
}

function registerGlobalShortcuts() {
  globalShortcut.unregisterAll();
  for (const action of SHORTCUT_ACTIONS) {
    const acc = settings.shortcuts[action];
    if (!acc) {
      shortcutStatus[action] = 'off';
      continue;
    }
    let ok = false;
    try {
      ok = globalShortcut.register(acc, () => runShortcut(action));
    } catch {
      ok = false;
    }
    shortcutStatus[action] = ok ? 'ok' : 'failed';
  }
}

function showManager() {
  if (manager && !manager.isDestroyed()) {
    manager.show();
    manager.focus();
    return;
  }
  manager = new BrowserWindow({
    width: 720,
    height: 600,
    minWidth: 560,
    minHeight: 300,
    title: msg('win.manager'),
    autoHideMenuBar: true,
    backgroundColor: '#f3f3f3',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  manager.once('ready-to-show', () => manager.show());
  manager.on('closed', () => {
    manager = null;
  });
  manager.loadFile(path.join(__dirname, 'manager.html'));
}

// ---------- Çöp kutusu otomatik temizlik ----------

const TRASH_KEEP_MS = 30 * 24 * 60 * 60 * 1000;

// 30 günden eski çöp notlarını kalıcı olarak siler. trashedAt yoksa not yeni sayılır.
function purgeOldTrash() {
  const cutoff = Date.now() - TRASH_KEEP_MS;
  const old = notes.filter((n) => n.trashed && (n.trashedAt || Date.now()) < cutoff);
  if (!old.length) return;
  notes = notes.filter((n) => !old.includes(n));
  for (const n of old) sessions.delete(n.id);
  scheduleSave();
  notifyManager();
}

// ---------- Sistem tepsisi ----------

const TRAY_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAOUlEQVR4nO3OMQEAIAgAMDLYy9MUFrYNtBCOHfsX96zsFGMC+fZXAgICAgICAgICAgICAvMCXdoDBX49T8bfLaXVAAAAAElFTkSuQmCC';
let tray = null;

// Tepsi simgesi uygulamayı arka planda canlı tutar: alarmlar ve kısayollar pencereler kapansa da çalışır.
let trayView = 'all'; // yöneticide açık olan görünüm: all | starred | trash | none | folder:<ad>

function accelOf(action) {
  const a = settings && settings.shortcuts ? settings.shortcuts[action] : '';
  return a ? a : undefined;
}

// Yönetici penceresini açıp ona bir mesaj gönderir (pencere henüz yüklenmediyse yüklenince)
function sendToManager(channel, arg) {
  showManager();
  const w = manager;
  if (!w || w.isDestroyed()) return;
  const send = () => {
    if (!w.isDestroyed()) w.webContents.send(channel, arg);
  };
  if (w.webContents.isLoading()) w.webContents.once('did-finish-load', send);
  else send();
}

function showHelpDialog() {
  dialog.showMessageBox({ type: 'info', title: msg('tray.help'), message: msg('tray.helpText') });
}

function showAboutDialog() {
  dialog.showMessageBox({
    type: 'info',
    title: msg('tray.about'),
    message: 'Fee Stiky Note',
    detail: msg('tray.version'),
  });
}

function trayMenuTemplate() {
  const sortKeys = ['title', 'text', 'color', 'starred', 'created'];
  const current = settings.sortBy || 'updated';
  const folders = Array.isArray(settings.folders) ? settings.folders : [];
  const currentName = trayView.startsWith('folder:') ? trayView.slice(7) : '';
  return [
    { label: msg('tray.newNote'), accelerator: accelOf('newNote'), click: () => runShortcut('newNote') },
    { label: msg('tray.paste'), accelerator: accelOf('pasteNote'), click: () => runShortcut('pasteNote') },
    { type: 'separator' },
    { label: msg('tray.showAll'), accelerator: accelOf('showAll'), click: () => runShortcut('showAll') },
    { label: msg('tray.hideAll'), accelerator: accelOf('hideAll'), click: () => runShortcut('hideAll') },
    { type: 'separator' },
    {
      label: msg('tray.sort'),
      submenu: sortKeys.map((k) => ({
        label: msg('tray.sort.' + k),
        type: 'radio',
        checked: current === k,
        click: () => {
          setSettings({ sortBy: k });
          notifyManager();
        },
      })),
    },
    {
      label: msg('tray.notebooks') + (currentName ? ': ' + currentName : ''),
      submenu: [
        ...(folders.length
          ? folders.map((name) => ({
              label: name,
              type: 'radio',
              checked: currentName === name,
              click: () => sendToManager('view:open', 'folder:' + name),
            }))
          : [{ label: msg('tray.noNotebooks'), enabled: false }]),
        { type: 'separator' },
        { label: msg('tray.newNotebook'), click: () => sendToManager('ui:newFolder') },
      ],
    },
    { type: 'separator' },
    { label: msg('tray.explorer'), accelerator: accelOf('explorer'), click: () => runShortcut('explorer') },
    { type: 'separator' },
    { label: msg('tray.settings'), click: () => openSettings() },
    { label: msg('tray.about'), click: () => showAboutDialog() },
    { label: msg('tray.help'), click: () => showHelpDialog() },
    { type: 'separator' },
    { label: msg('tray.quit'), click: () => app.quit() },
  ];
}

function rebuildTrayMenu() {
  if (!tray) return;
  try {
    tray.setToolTip(msg('tray.tip'));
    tray.setContextMenu(Menu.buildFromTemplate(trayMenuTemplate()));
  } catch (err) {
    logLine('tepsi menüsü hatası: ' + err);
  }
}

function createTray() {
  if (tray) return;
  try {
    tray = new Tray(nativeImage.createFromDataURL(TRAY_ICON));
  } catch (err) {
    console.error('Tepsi simgesi oluşturulamadı:', err);
    logLine('tepsi simgesi oluşturulamadı: ' + err);
    tray = null;
    return;
  }
  logLine('tepsi simgesi oluşturuldu');
  tray.on('click', () => showManager());
  tray.on('double-click', () => showManager());
  rebuildTrayMenu();
}

// ---------- Alarm ----------

function setAlarm(id, iso) {
  const n = findNote(id);
  if (!n) return;
  const t = iso ? Date.parse(iso) : NaN;
  n.alarm = Number.isNaN(t) ? null : new Date(t).toISOString();
  n.updatedAt = Date.now();
  scheduleSave();
  notifyManager();
}

function checkAlarms() {
  const now = Date.now();
  let changed = false;
  for (const n of notes) {
    if (!n.alarm || n.trashed || Date.parse(n.alarm) > now) continue;
    n.alarm = null;
    changed = true;
    const body = n.enc
      ? msg('notif.locked')
      : (n.title || n.text || '').trim().split('\n')[0].slice(0, 120) || msg('notif.untitled');
    if (Notification.isSupported()) {
      const note = new Notification({ title: msg('notif.title'), body });
      const id = n.id;
      note.on('click', () => openNote(id));
      note.show();
    }
    openNote(n.id);
    ringNote(n.id);
  }
  if (changed) {
    scheduleSave();
    notifyManager();
  }
}

// ---------- Dışa aktarma ----------

async function exportNote(id, win) {
  const n = findNote(id);
  if (!n) return { ok: false, error: msg('export.notFound') };
  if (n.enc) return { ok: false, error: msg('export.locked') };
  const base = (n.title || 'not').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) || 'not';
  const r = await dialog.showSaveDialog(win, {
    defaultPath: base + '.txt',
    filters: [{ name: msg('export.filter'), extensions: ['txt'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  fs.writeFileSync(r.filePath, (n.title ? n.title + '\n\n' : '') + (n.text || ''), 'utf8');
  return { ok: true };
}

async function exportAll(win) {
  const r = await dialog.showSaveDialog(win, {
    defaultPath: 'sticky-notes-yedek.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  fs.writeFileSync(
    r.filePath,
    JSON.stringify({ exportedAt: new Date().toISOString(), notes }, null, 2),
    'utf8'
  );
  return { ok: true, count: notes.length };
}

// Yedek dosyasından notları geri yükler. Geri yüklenen notlar kapalı gelir.
function readBackupList(file) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return { error: msg('import.readError') };
  }
  const list = Array.isArray(data) ? data : data && Array.isArray(data.notes) ? data.notes : null;
  if (!list) return { error: msg('import.notBackup') };
  return { list };
}

// Yedek dosyasını seçtirir ve özetini döndürür. Henüz içe aktarmaz.
let pendingBackup = null;
async function pickBackup(win) {
  const r = await dialog.showOpenDialog(win, {
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  const { list, error } = readBackupList(r.filePaths[0]);
  if (error) return { ok: false, error };
  pendingBackup = r.filePaths[0];
  const titles = list.slice(0, 10).map((item) => {
    const o = item && typeof item === 'object' ? item : {};
    const t = typeof o.title === 'string' ? o.title.trim() : '';
    const x = typeof o.text === 'string' ? o.text.trim().split('\n')[0].trim() : '';
    return (t || x).slice(0, 60);
  });
  return { ok: true, count: list.length, titles };
}

// Son seçilen yedeği içe aktarır. Geri yüklenen notlar kapalı gelir.
async function importBackup() {
  if (!pendingBackup) return { ok: false, error: msg('import.readError') };
  const file = pendingBackup;
  pendingBackup = null;
  const { list, error } = readBackupList(file);
  if (error) return { ok: false, error };

  const used = new Set(notes.map((n) => n.id));
  let count = 0;
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const n = { ...item };
    if (!n.id || used.has(n.id)) n.id = newId();
    used.add(n.id);
    n.color = COLORS.includes(n.color) ? n.color : 'yellow';
    n.title = typeof n.title === 'string' ? n.title : '';
    n.text = typeof n.text === 'string' ? n.text : '';
    n.folder = typeof n.folder === 'string' ? n.folder.trim().slice(0, 40) : '';
    n.open = false;
    n.below = false;
    n.alarm = null;
    n.opacity = typeof n.opacity === 'number' ? Math.min(1, Math.max(MIN_OPACITY, n.opacity)) : 1;
    n.bounds =
      n.bounds && typeof n.bounds === 'object'
        ? n.bounds
        : { x: 200, y: 200, width: 280, height: 280 };
    n.updatedAt = Number(n.updatedAt) || Date.now();
    n.createdAt = Number(n.createdAt) || Date.now();
    notes.push(n);
    count++;
  }
  scheduleSave();
  notifyManager();
  return { ok: true, count };
}

// ---------- IPC ----------

function registerIpc() {
  ipcMain.handle('notes:list', () => notes);
  ipcMain.handle('note:get', (_e, id) => findNote(id) ?? null);

  ipcMain.on('note:update', (_e, id, patch) => {
    const n = findNote(id);
    if (!n || !patch || typeof patch !== 'object') return;

    let structural = false;
    if (typeof patch.title === 'string') structural = true;
    if (typeof patch.hideTitle === 'boolean' && patch.hideTitle !== n.hideTitle) {
      n.hideTitle = patch.hideTitle;
      structural = true;
      sendFlags(id);
    }
    if (typeof patch.hideContent === 'boolean' && patch.hideContent !== n.hideContent) {
      n.hideContent = patch.hideContent;
      structural = true;
      sendFlags(id);
    }
    if (typeof patch.opacity === 'number' && Number.isFinite(patch.opacity)) {
      n.opacity = Math.min(1, Math.max(MIN_OPACITY, patch.opacity));
      const w = noteWins.get(id);
      if (w && !w.isDestroyed()) w.setOpacity(n.opacity);
    }
    // Not yazı biçimi (kalın, italik, boyut)
    if (patch.font && typeof patch.font === 'object') {
      const f = patch.font;
      const cur = n.font || { ...settings.font };
      const size = Number(f.size);
      n.font = {
        family: FONTS.includes(f.family) ? f.family : cur.family,
        size: Number.isFinite(size) ? Math.min(28, Math.max(10, Math.round(size))) : cur.size,
        bold: typeof f.bold === 'boolean' ? f.bold : cur.bold,
        italic: typeof f.italic === 'boolean' ? f.italic : cur.italic,
      };
      scheduleSave();
    }
    if (typeof patch.starred === 'boolean' && patch.starred !== !!n.starred) {
      n.starred = patch.starred;
      structural = true;
    }

    // Klasör adı: kırpılır, en fazla 40 karakter
    if (typeof patch.folder === 'string') {
      const folder = patch.folder.trim().slice(0, 40);
      if (folder !== (n.folder || '')) {
        n.folder = folder;
        structural = true;
      }
    }
    if (typeof patch.below === 'boolean' && patch.below !== n.below) {
      n.below = patch.below;
      applyStacking(id);
      structural = true;
    }

    // Başlık ve metin: kilitli notta yalnızca şifreli hale yazılır
    if (typeof patch.title === 'string' || typeof patch.text === 'string') {
      if (n.enc) {
        const s = sessions.get(id);
        if (s) {
          if (typeof patch.title === 'string') s.title = patch.title.slice(0, 200);
          if (typeof patch.text === 'string') s.text = patch.text.slice(0, 200000);
          persistSession(id);
        }
      } else {
        if (typeof patch.title === 'string') n.title = patch.title.slice(0, 200);
        if (typeof patch.text === 'string') n.text = patch.text.slice(0, 200000);
      }
      n.updatedAt = Date.now();
    }

    if (COLORS.includes(patch.color) && patch.color !== n.color) {
      n.color = patch.color;
      structural = true;
    }
    if (typeof patch.alwaysOnTop === 'boolean' && patch.alwaysOnTop !== n.alwaysOnTop) {
      n.alwaysOnTop = patch.alwaysOnTop;
      applyStacking(id);
      structural = true;
    }
    scheduleSave();
    if (structural) notifyManager();
  });

  ipcMain.on('note:create', (_e, color) => createNote(color));
  ipcMain.on('note:open', (_e, id) => openNote(id));
  ipcMain.on('note:delete', (_e, id) => deleteNote(id));
  ipcMain.on('note:duplicate', (_e, id) => duplicateNote(id));
  ipcMain.on('note:alarm', (_e, id, iso) => setAlarm(id, iso));

  ipcMain.handle('note:lock', (_e, id, pw) => lockNote(id, pw));
  ipcMain.handle('note:unlock', (_e, id, pw) => unlockNote(id, pw));
  ipcMain.handle('note:removeLock', (_e, id) => removeLock(id));

  ipcMain.handle('note:export', (e, id) => exportNote(id, BrowserWindow.fromWebContents(e.sender)));
  ipcMain.handle('notes:exportAll', (e) => exportAll(BrowserWindow.fromWebContents(e.sender)));
  ipcMain.handle('notes:pickBackup', (e) => pickBackup(BrowserWindow.fromWebContents(e.sender)));
  ipcMain.handle('notes:importBackup', () => importBackup());

  // Menü açıkken pencereyi geçici olarak yükseltir; null ile eski boyuta döner
  ipcMain.on('note:fit', (e, height) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (!w || w.isDestroyed()) return;
    if (height === null || height === undefined) {
      const prior = fitState.get(w.id);
      if (prior) {
        fitState.delete(w.id);
        w.setContentSize(prior[0], prior[1]);
      }
      return;
    }
    if (!fitState.has(w.id)) fitState.set(w.id, w.getContentSize());
    const [cw, ch] = fitState.get(w.id);
    const want = Math.round(Number(height)) || ch;
    w.setContentSize(cw, Math.min(720, Math.max(ch, want)));
  });

  ipcMain.handle('settings:get', () => settings);
  ipcMain.handle('settings:set', (_e, patch) => setSettings(patch));
  ipcMain.on('settings:open', () => openSettings());

  // Otomatik yedek klasörü seçimi
  ipcMain.handle('settings:pickBackupFolder', async (e, which) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showOpenDialog(win, {
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths.length) return settings;
    const key = which === 'secondary' ? 'folder2' : 'folder';
    return setSettings({ autoBackup: { [key]: r.filePaths[0] } });
  });

  // Otomatik yedek dosyaları: ayarda tanımlı klasörler (primary / secondary)
  const configuredBackupFolders = () =>
    [
      { folder: 'primary', dir: settings.autoBackup?.folder },
      { folder: 'secondary', dir: settings.autoBackup?.folder2 },
    ].filter((x) => typeof x.dir === 'string' && x.dir);

  // Var olan klasörlerdeki yedekleri listeler (en yeni önce)
  ipcMain.handle('settings:backupStatus', () => ({
    lastRun: settings.autoBackup?.lastRun || '',
    missing: missingBackupFolders(),
  }));

  ipcMain.handle('settings:listBackups', async () => {
    const out = [];
    for (const { folder, dir } of configuredBackupFolders()) {
      let names;
      try {
        names = (await fs.promises.readdir(dir)).filter((f) => BACKUP_RE.test(f));
      } catch {
        continue; // klasör yok veya okunamıyor
      }
      for (const file of names) {
        const fullPath = path.join(dir, file);
        try {
          const st = await fs.promises.stat(fullPath);
          if (!st.isFile()) continue;
          const m = file.match(/\d{4}-\d{2}-\d{2}/);
          out.push({ folder, file, fullPath, date: m ? m[0] : '', size: st.size });
        } catch (err) {
          console.error('Yedek bilgisi okunamadı:', err);
        }
      }
    }
    out.sort((a, b) => (a.date === b.date ? (a.file < b.file ? 1 : -1) : a.date < b.date ? 1 : -1));
    return out;
  });

  // Yalnızca ayarlı yedek klasörlerindeki yedek dosyasını siler
  ipcMain.handle('settings:deleteBackup', async (_e, req) => {
    const fullPath = req && typeof req.fullPath === 'string' ? req.fullPath : '';
    if (!fullPath) return { ok: false };
    const dir = path.resolve(path.dirname(fullPath));
    const inFolder = configuredBackupFolders().some((x) => path.resolve(x.dir) === dir);
    if (!inFolder || !BACKUP_RE.test(path.basename(fullPath))) return { ok: false };
    try {
      await fs.promises.unlink(path.join(dir, path.basename(fullPath)));
      return { ok: true };
    } catch (err) {
      console.error('Yedek silinemedi:', err);
      return { ok: false };
    }
  });

  ipcMain.on('note:close', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (w && !w.isDestroyed()) w.close();
  });

  ipcMain.handle('note:setSize', (_e, id, w, h) => {
    const win = noteWins.get(id);
    if (!win || win.isDestroyed()) return;
    const wa = screen.getDisplayMatching(win.getBounds()).workArea;
    const cw = Math.min(wa.width, Math.max(160, Math.round(Number(w) || 280)));
    // Detayı gizle ile daraltılmış not (yalnızca başlık çubuğu) için düşük minimum yükseklik
    const collapsed = Number(h) > 0 && Number(h) <= 80;
    const ch = Math.min(wa.height, Math.max(collapsed ? 30 : 120, Math.round(Number(h) || 280)));
    win.setMinimumSize(240, collapsed ? 30 : 140);
    win.setSize(cw, ch);
  });

  ipcMain.handle('note:print', (_e, payload) => {
    const esc = (s) =>
      String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const title = esc(String(payload?.title || '').slice(0, 200));
    const text = esc(String(payload?.text || '').slice(0, 200000));
    const html =
      '<!doctype html><html><head><meta charset="utf-8"><title>' + title + '</title>' +
      "<style>body{font-family:'Segoe UI',sans-serif;margin:24px}h2{margin:0 0 12px}pre{white-space:pre-wrap;font-family:inherit;font-size:12pt;margin:0}</style>" +
      '</head><body><h2>' + title + '</h2><pre>' + text + '</pre></body></html>';
    const pw = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
    const done = () => {
      if (!pw.isDestroyed()) pw.close();
    };
    pw.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
      .then(() => pw.webContents.print({}, () => done()))
      .catch(done);
  });

  ipcMain.handle('note:copyText', (_e, text) => {
    require('electron').clipboard.writeText(String(text || '').slice(0, 200000));
    return { ok: true };
  });

  // E-posta bağlantısında uzunluk sınırı nedeniyle metin 1500 karakterle kesilir
  ipcMain.handle('note:mail', async (_e, subject, body) => {
    const url =
      'mailto:?subject=' + encodeURIComponent(String(subject || '').slice(0, 200)) +
      '&body=' + encodeURIComponent(String(body || '').slice(0, 1500));
    try {
      await require('electron').shell.openExternal(url);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });

  ipcMain.handle('app:openDataFolder', () => shell.openPath(dataDir()));

  ipcMain.handle('data:get', () => ({ dir: dataDir(), defaultDir: defaultDataDir() }));
  ipcMain.handle('data:choose', async (e) => {
    const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), {
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    try {
      return moveDataDir(r.filePaths[0]);
    } catch (err) {
      return { ok: false, error: String(err.message || err) };
    }
  });
  ipcMain.handle('data:reset', () => {
    try {
      return moveDataDir(defaultDataDir());
    } catch (err) {
      return { ok: false, error: String(err.message || err) };
    }
  });

  ipcMain.on('note:restore', (_e, id) => restoreNote(id));
  ipcMain.on('note:purge', (_e, id) => purgeNote(id));
  ipcMain.on('notes:emptyTrash', () => emptyTrash());

  ipcMain.handle('shortcuts:status', () => ({ ...shortcutStatus }));

  ipcMain.handle('sounds:add', async (e) => {
    const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), {
      properties: ['openFile'],
      filters: [{ name: 'Ses', extensions: ['wav', 'mp3', 'ogg'] }],
    });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    try {
      const dir = path.join(dataDir(), 'sounds');
      fs.mkdirSync(dir, { recursive: true });
      const base = path.basename(r.filePaths[0]).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
      const ext = path.extname(base).toLowerCase();
      if (!['.wav', '.mp3', '.ogg'].includes(ext)) return { ok: false, error: 'Desteklenmeyen dosya' };
      fs.copyFileSync(r.filePaths[0], path.join(dir, base));
      if (!settings.customSounds.includes(base)) {
        setSettings({ customSounds: [...settings.customSounds, base] });
      }
      return { ok: true, name: base };
    } catch (err) {
      return { ok: false, error: String(err.message || err) };
    }
  });
  ipcMain.handle('sounds:remove', (_e, name) => {
    if (typeof name !== 'string' || !settings.customSounds.includes(name)) return { ok: false };
    try {
      fs.unlinkSync(path.join(dataDir(), 'sounds', name));
    } catch {
      /* dosya yoksa da listeden çıkar */
    }
    const patch = { customSounds: settings.customSounds.filter((x) => x !== name) };
    if (settings.alarmSound === 'custom:' + name) patch.alarmSound = 'bip';
    setSettings(patch);
    return { ok: true };
  });
  ipcMain.handle('sounds:data', (_e, id) => {
    if (typeof id !== 'string' || !id.startsWith('custom:')) return null;
    const file = id.slice(7);
    if (!settings.customSounds.includes(file)) return null;
    try {
      const buf = fs.readFileSync(path.join(dataDir(), 'sounds', file));
      const ext = path.extname(file).toLowerCase();
      const mime = ext === '.mp3' ? 'audio/mpeg' : ext === '.ogg' ? 'audio/ogg' : 'audio/wav';
      return 'data:' + mime + ';base64,' + buf.toString('base64');
    } catch {
      return null;
    }
  });

  ipcMain.on('view:set', (_e, v) => {
    trayView = typeof v === 'string' ? v.slice(0, 200) : 'all';
    rebuildTrayMenu();
  });
  ipcMain.handle('note:minimize', (_e, id) => {
    const w = noteWins.get(id);
    if (w && !w.isDestroyed()) w.minimize();
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showManager());

  app.on('before-quit', () => {
    logLine('kapanıyor (before-quit)');
    quitting = true;
    clearTimeout(saveTimer);
    clearInterval(alarmTimer);
    clearInterval(backupTimer);
    try {
      writeNotes();
    } catch (err) {
      console.error('Kayıt hatası:', err);
    }
  });

  // Tepsi simgesi varken pencereler kapansa da uygulama çalışmaya devam eder.
  app.on('window-all-closed', () => {
    logLine('tüm pencereler kapandı, tepsi var mı: ' + !!tray);
    if (!tray) app.quit();
  });

  app.whenReady().then(() => {
    logLine('uygulama başladı, sürüm ' + app.getVersion());
    // Eski "Sticky Notes" adıyla kalmış açılış kaydını kaldır, yenisini ayara göre kur
    app.setLoginItemSettings({ openAtLogin: false, name: 'Sticky Notes' });
    registerIpc();
    loadNotes();
    loadSettings();
    runAutoBackup();
    backupTimer = setInterval(runAutoBackup, BACKUP_INTERVAL_MS);
    purgeOldTrash();
    setInterval(purgeOldTrash, 60 * 60 * 1000);
    createTray();
    showManager();
    for (const n of notes) {
      if ((settings.showAllOnStart || n.open) && !n.trashed) openNote(n.id);
    }
    registerGlobalShortcuts();
    alarmTimer = setInterval(checkAlarms, 15000);
    checkAlarms();
  });
}
