// Keep the original local save key. A blocked browser store still supports this session.
class Storage {
  constructor() {
    this.SAVE_KEY = 'vim_game_save';
    this.memory = null;
    this.offline = false;
  }

  warn() {
    this.offline = true;
    const status = document.getElementById('save-status');
    if (status) {
      status.textContent = 'Browser storage unavailable. Progress lasts for this session.';
      status.hidden = false;
    }
  }

  save(data) {
    this.memory = {version: '1.0', lastPlayed: new Date().toISOString(), ...data};
    try {
      localStorage.setItem(this.SAVE_KEY, JSON.stringify(this.memory));
      return true;
    } catch {
      this.warn();
      return false;
    }
  }

  load() {
    if (this.offline) return this.memory;
    let raw;
    try { raw = localStorage.getItem(this.SAVE_KEY); }
    catch { this.warn(); return this.memory; }
    if (!raw) return null;
    let save;
    try { save = JSON.parse(raw); }
    catch { return null; }
    if (!Array.isArray(save?.levelsCompleted)) return null;
    const completed = new Set(save.levelsCompleted);
    const levelsCompleted = [];
    // A missing prerequisite stays playable even in an interrupted or older save.
    while (completed.has(levelsCompleted.length) && levelsCompleted.length < LEVELS.length)
      levelsCompleted.push(levelsCompleted.length);
    this.memory = {
      ...save, levelsCompleted,
      storyPath: ['robot','ninja'].includes(save.storyPath) ? save.storyPath : null,
      playerName: typeof save.playerName === 'string' ? save.playerName.slice(0,40) : '',
      gameComplete: levelsCompleted.length === LEVELS.length,
      pendingDebrief: levelsCompleted.includes(save.pendingDebrief) ? save.pendingDebrief : null
    };
    return this.memory;
  }

  clear() {
    this.memory = null;
    try { localStorage.removeItem(this.SAVE_KEY); return true; }
    catch { this.warn(); return false; }
  }
}
