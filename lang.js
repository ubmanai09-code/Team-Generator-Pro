// ─────────────────────────────────────────────
// lang.js  —  Edit this file to fix translations
// Supported languages: 'en' (English), 'mn' (Mongolian)
// ─────────────────────────────────────────────
const LANG = {
  en: {
    // App
    appTitle:        'Team Generator',
    langToggle:      'МН',

    // Nav
    navPlayers:      'Players',
    navGenerate:     'Generate',
    navLists:        'Lists',
    navScore:        'Score',

    // Players tab
    playerNamePh:    'Player name',
    scorePh:         'Score',
    addPlayerBar:    'Add player',
    btnAdd:          'Add',
    useScores:       'Use scores',
    scoreHint:       '(any number, e.g. bowling avg)',
    bulkTogBtn:      '+ Add multiple players at once',
    bulkPh:          'One name per line\n\nAlice\nBob\nCharlie',
    btnAddAll:       'Add All',
    noPlayers:       'No players',
    emptyPlayers:    'Add players above to get started',
    clearAll:        'Clear all',
    titleExclude:    'Exclude',
    titleInclude:    'Include',
    titleRemove:     'Remove',

    // Generate tab
    distMode:        'Distribution mode',
    modeRandom:      'Random',
    modeRandomDesc:  'Shuffle randomly',
    modeBalanced:    'Balanced',
    modeBalancedDesc:'Equal scores per team',
    numTeams:        'Number of teams',
    teamsLabel:      'teams',
    sumPlayers:      'Players',
    sumPerTeam:      'Per team',
    alertWarn:       'Not enough players. Add more or reduce teams.',
    alertInfo:       'Some players will be listed as substitutes.',
    btnGenerate:     'Generate Teams',
    resTitle:        'Teams',
    btnRedo:         'Redo',
    btnCopy:         'Copy',
    unassignedHdr:   'Unassigned',
    pickTeam:        '— pick a team to assign',
    tapToMove:       'Tap',
    teamDropdown:    'Team\u2026',
    emptyTeam:       'Empty \u2014 drag or assign here',
    teamAvg:         'Avg',
    teamTotal:       'Total',
    teamPlayers:     'players',
    teamPlayer:      'player',

    // Lists tab
    saveAsList:      'Save current players as a list',
    listNamePh:      'List name (e.g. Friday League)',
    btnSave:         'Save',
    savedLists:      'Saved lists',
    noSavedLists:    'No saved lists yet',
    btnLoad:         'Load',
    btnDelete:       'Delete',
    importExport:    'Import & Export',
    btnImportCsv:    'Import CSV',
    btnExportCsv:    'Export CSV',
    cloudLists:      'Cloud lists',
    cloudNote:       'Lists sync to cloud when saved. Anyone can load by name.',
    cloudLoading:    'Loading\u2026',
    cloudError:      'Could not load cloud lists',
    cloudEmpty:      'No cloud lists yet. Save a list to share it.',
    btnCloudLoad:    'Load',

    // Toasts & confirms
    toastEnterName:    'Enter a list name',
    toastNoPlayers:    'No players to save',
    confirmOverwrite:  name => `Overwrite "${name}"?`,
    toastSaved:        name => `Saved "${name}"`,
    toastLoaded:       name => `Loaded "${name}"`,
    toastDeleted:      'Deleted',
    confirmReplace:    'Replace current players?',
    confirmClearAll:   n => `Clear all ${n} players?`,
    toastCleared:      'Cleared',
    toastPlayersAdded: n => `${n} players added`,
    toastAdded:        name => `"${name}" added`,
    toastRemoved:      name => `Removed "${name}"`,
    toastImported:     n => `Imported ${n} players`,
    toastExportedCsv:  'Exported players.csv',
    toastNoExport:     'No players',
    toastCopied:       'Copied to clipboard!',
    toastCopyFail:     'Copy failed',
    toastNeedPlayers:  n => `Need at least ${n} active players`,
    toastPickTeam:     'Pick a team first',
    promptPin:         name => `Protect "${name}" with a PIN? (Leave blank for public)`,
    promptEnterPin:    name => `Enter PIN for "${name}":`,
    toastWrongPin:     'Wrong PIN',
    toastWrongPinSync: name => `Wrong PIN for "${name}" — not synced to cloud`,
    toastCloudLoaded:  name => `Loaded "${name}" from cloud`,
    toastCloudFail:    msg => 'Cloud sync failed: ' + msg,
    toastLoadFail:     msg => 'Load failed: ' + msg,
    confirmCloudLoad:  (name, n) => `Load "${name}" (${n} players)?\n(Cancel to append)`,
    hCountPlayer:      '1 player',
    hCountPlayers:     n => `${n} players`,

    // Score tab
    scoreTitle:      'Match Score',
    noTeamsScore:    'No teams yet. Go to Generate and create teams first.',
    resetScores:     'Reset',
    addGame:         'Add Game',
    noGamesYet:      'No games yet — tap Add Game to start',
    totalScore:      'Total',
  },

  mn: {
    // App
    appTitle:        'Team Generator',
    langToggle:      'EN',

    // Nav
    navPlayers:      'Тоглогчид',
    navGenerate:     'Үүсгэх',
    navLists:        'Жагсаалт',
    navScore:        'Оноо',

    // Players tab
    playerNamePh:    'Тоглогчдын нэрс',
    scorePh:         'Оноо',    addPlayerBar:    'Тоглогч нэмэх',    btnAdd:          'Нэмэх',
    useScores:       'Оноог ашиглах',
    scoreHint:       '(тоо, жишээ нь боулингийн дундаж оноо)',
    bulkTogBtn:      '+ Хэсэг тоглогчдыг нэгэн зэрэг нэмэх',
    bulkPh:          'Мөр бүрт нэг нэр\n\nАлис\nБоб\nЧарли',
    btnAddAll:       'Бүгдийг нэмэх',
    noPlayers:       'Тоглогч байхгүй',
    emptyPlayers:    'Эхлэхийн тулд тоглогч нэмэх',
    clearAll:        'Арилгах',
    titleExclude:    'Алгасах',
    titleInclude:    'Оруулах',
    titleRemove:     'Хасах',

    // Generate tab
    distMode:        'Хуваарилалтын горим',
    modeRandom:      'Санамсаргүй',
    modeRandomDesc:  'Санамсаргүй байдлаар',
    modeBalanced:    'Тэнцвэртэй',
    modeBalancedDesc:'Ижил үзүүлэлтээр хуваарилах',
    numTeams:        'Багуудын тоо',
    teamsLabel:      'баг',
    sumPlayers:      'Тоглолгчид',
    sumPerTeam:      'Баг бүрт',
    alertWarn:       'Тоглогч хүрэлцэхгүй байна. Тоглогч нэмэх эсвэл багийн тоог бууруулах.',
    alertInfo:       'Зарим тоглогч нарыг орлуулагчаар үзэх.',
    btnGenerate:     'Багуудыг үүсгэх',
    resTitle:        'Багууд',
    btnRedo:         'Дахин',
    btnCopy:         'Хуулах',
    unassignedHdr:   'Хүлээлгийн хэсэг',
    pickTeam:        '— баг сонгоно уу',
    tapToMove:       'Дарах',
    teamDropdown:    'Баг\u2026',
    emptyTeam:       'Хоосон \u2014 чирэх эсвэл оноох',
    teamAvg:         'Дундаж',
    teamTotal:       'Нийт',
    teamPlayers:     'тоглогч',
    teamPlayer:      'тоглогч',

    // Lists tab
    saveAsList:      'Жагсаалт болгон хадгалах',
    listNamePh:      'Жагсаалтын нэр (жишээ нь Friday лиг)',
    btnSave:         'Хадгалах',
    savedLists:      'Хадгалсан жагсаалт',
    noSavedLists:    'Одоогоор хадгалагдсан жагсаалт байхгүй байна',
    btnLoad:         'Эндээс татах',
    btnDelete:       'Устгах',
    importExport:    'Экспорт & Импорт',
    btnImportCsv:    'Импорт CSV',
    btnExportCsv:    'Экспорт CSV',
    cloudLists:      'Үүлэн жагсаалт',
    cloudNote:       'Жагсаалтууд clowd хадгаладгддаг. Эндээс нэрээр нь татаж авч болно.',
    cloudLoading:    'Ачааллаж байна\u2026',
    cloudError:      'Үүлэн жагсаалтыг ачаалж чадсангүй',
    cloudEmpty:      'Одоогоор үүлэн жагсаалт байхгүй. Хадгалаад хуваалцаарай.',
    btnCloudLoad:    'Татах',

    // Toasts & confirms
    toastEnterName:    'Жагсаалтанд нэр өгөх',
    toastNoPlayers:    'Хадгалахаар тоглогч байхгүй байна',
    confirmOverwrite:  name => `"${name}" дарж бичих үү?`,
    toastSaved:        name => `"${name}" хадгалагдлаа`,
    toastLoaded:       name => `"${name}" уншигдлаа`,
    toastDeleted:      'Устгагдлаа',
    confirmReplace:    'Тоглогчдыг өөрчлөх үү?',
    confirmClearAll:   n => `Бүх ${n} тоглогчийг устгах уу?`,
    toastCleared:      'Устгагдлаа',
    toastPlayersAdded: n => `${n} тоглогч нэмэгдлээ`,
    toastAdded:        name => `"${name}" нэмэгдсэн`,
    toastRemoved:      name => `"${name}" хасагдлаа`,
    toastImported:     n => `${n} тоглогч татагдсан`,
    toastExportedCsv:  'Экспортлогдлоо players.csv',
    toastNoExport:     'Тоглогч байхгүй',
    toastCopied:       'Clipboard-д хадгалагдлаа!',
    toastCopyFail:     'Бүтэлгүйдлээ',
    toastNeedPlayers:  n => `Дор хаяж ${n} идэвхтэй тоглогч хэрэгтэй`,
    toastPickTeam:     'Эхлээд багийг сонго',
    promptPin:         name => `"${name}"-г PIN-аар хамгаалах уу? Шаардлагагүй гэвэл хоосон үлдээ`,
    promptEnterPin:    name => `"${name}" PIN оруул:`,
    toastWrongPin:     'Буруу PIN',
    toastWrongPinSync: name => `"${name}"-н PIN буруу — үүлд синк хийгдсэнгүй`,
    toastCloudLoaded:  name => `"${name}" үүлээс татагдлаа`,
    toastCloudFail:    msg => 'Үүл синк амжилтгүй: ' + msg,
    toastLoadFail:     msg => 'Татахад алдаа: ' + msg,
    confirmCloudLoad:  (name, n) => `"${name}" (${n} тоглогч нарыг) татах уу?\n(Цуцлахад cancel дарах)`,
    hCountPlayer:      '1 тоглогч',
    hCountPlayers:     n => `${n} тоглогч`,

    // Score tab
    scoreTitle:      'Тоглолтын оноо',
    noTeamsScore:    'Багууд алга. Эхлээд Generate хэсэгт баг үүсгэнэ үү.',
    resetScores:     'Тэглэх',
    addGame:         'Тоглолт нэмэх',
    noGamesYet:      'Тоглолт байхгүй — доор нэмэх дарна уу',
    totalScore:      'Нийт',
  }
};

// Active language — saved to localStorage
let activeLang = localStorage.getItem('tg_lang') || 'en';
function t(key, ...args) {
  const val = LANG[activeLang][key] ?? LANG['en'][key];
  return typeof val === 'function' ? val(...args) : val;
}
function setLang(lang) {
  activeLang = lang;
  localStorage.setItem('tg_lang', lang);
}
