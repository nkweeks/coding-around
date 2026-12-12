// Each objective receives the completed command plus a snapshot of the lesson buffer.
// Tolerate trailing spaces after a delete, but preserve line structure and indentation.
function missionSnapshot(state, initial) {
  const text = state.lines.map((line) => line.join(""));
  const matches = (expected) =>
    text.length === expected.length &&
    expected.every((line, i) => text[i].trimEnd() === line.trimEnd());
  return {
    ...state,
    initial,
    text,
    matches,
    at: (row, token) =>
      state.cursor.line === row &&
      text[row]?.indexOf(token) === state.cursor.col,
    escaped: (command) =>
      state.mode === "NORMAL" &&
      state.lastKey === "<Esc>" &&
      state.editCommand === command,
    removed: (...indices) =>
      matches(initial.filter((_, i) => !indices.includes(i))),
    untouchedExcept: (...indices) =>
      text.length === initial.length &&
      initial.every((line, i) => indices.includes(i) || line === text[i]),
    changed(row, original) {
      const [before, after] = initial[row].split(original);
      const line = text[row];
      if (
        after === undefined ||
        !line?.startsWith(before) ||
        !line.endsWith(after)
      )
        return false;
      const replacement = line
        .slice(before.length, line.length - after.length)
        .trim();
      return replacement.length > 0 && replacement !== original;
    },
    disabled: (row) => text[row] === initial[row].replace("true", "false"),
    blackoutReady: () =>
      matches([
        initial[0],
        ...initial.slice(1, 4).map((line) => line.replace("true", "false")),
        ...initial.slice(4, 7),
        ...initial.slice(14),
      ]),
  };
}

class MissionValidator {
  constructor(stateManager) {
    this.stateManager = stateManager;
    this.currentLevel = null;
    this.activeObjectiveIndex = 0;
  }

  loadLevel(level) {
    this.currentLevel = level;
    this.activeObjectiveIndex = 0;
    this.stateManager.setMissionState({
      objectives: level.objectives.map((obj, index) => ({
        id: obj.id,
        description: obj.description,
        completed: false,
        active: index === 0,
      })),
      completedObjectives: [],
      activeObjectiveId: level.objectives[0]?.id || null,
      hints: level.objectives.map((obj) => obj.hint),
    });
  }

  getActiveObjective() {
    return this.currentLevel?.objectives[this.activeObjectiveIndex] || null;
  }

  getActiveObjectiveIndex() {
    return this.activeObjectiveIndex;
  }

  validate(state) {
    const obj = this.getActiveObjective();
    if (
      !obj ||
      state.quit ||
      state.keySequence ||
      (!state.command && state.lastKey !== "<Esc>")
    )
      return [];
    const level = this.currentLevel;
    const s = missionSnapshot(state, level.initialBuffer);
    // Editing the exercise text must never move a checkpoint under the cursor.
    if (
      level.navigation &&
      (s.mode !== "NORMAL" || s.buffer !== level.initialBuffer.join("\n"))
    )
      return [];
    if (!obj.validator(s)) return [];
    this.activeObjectiveIndex++;
    this.stateManager.completeObjective(obj.id);
    this.stateManager.setActiveObjective(this.getActiveObjective()?.id || null);
    return [obj.id];
  }

  getCompletionStatus() {
    return {
      completed: this.activeObjectiveIndex,
      total: this.currentLevel?.objectives.length || 0,
      activeIndex: this.activeObjectiveIndex,
    };
  }

  isLevelComplete() {
    return !!this.currentLevel && !this.getActiveObjective();
  }

  getCurrentHint() {
    return this.getActiveObjective()?.hint || null;
  }
  getTeachingPoint() {
    return this.getActiveObjective()?.teachingPoint || null;
  }
}
if (typeof module !== "undefined") module.exports = MissionValidator;
