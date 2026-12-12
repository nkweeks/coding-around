// Browser input, rendering and the original Operation Blackout mission-state API.
class VimSimulator {
  constructor(container) {
    this.container = container;
    this.listeners = {};
    this.isActive = false;
    this.setContent([""]);
    if (!container) return;
    container.tabIndex = 0;
    container.setAttribute("aria-label", "Vim terminal");
    container.addEventListener("click", () => this.focus());
    document.addEventListener("keydown", (event) => this.handleKeyPress(event));
  }

  setContent(lines, cursor = { line: 0, col: 0 }) {
    this.engine = new VimEngine(lines);
    this.engine.setCursor(cursor.line, cursor.col);
    this.commandHistory = [];
    this.command = "";
    this.editCommand = "";
    this.lastKey = "";
    this.render();
  }

  get mode() {
    return this.engine.mode === "V-LINE" ? "VISUAL_LINE" : this.engine.mode;
  }

  isModalOpen() {
    return Boolean(
      document.querySelector(
        "#main-menu:not(.hidden), #modal-overlay:not(.hidden), #character-dialogue:not(.hidden), " +
          "#skill-log-panel:not(.hidden), #debrief[open], .mobile-open",
      ),
    );
  }

  focus() {
    if (this.isModalOpen()) return;
    this.isActive = true;
    this.container.classList.add("focused");
    this.container.focus({ preventScroll: true });
  }

  blur() {
    this.isActive = false;
    this.container.classList.remove("focused");
    this.container.blur();
  }

  normalizeKey(event) {
    const { key, ctrlKey, altKey, metaKey, isComposing } = event;
    if (metaKey || altKey || isComposing) return null;
    if (ctrlKey) {
      if (key.toLowerCase() === "r") return "<C-r>";
      if (key === "[") return "<Esc>";
      return null;
    }
    if (key.length === 1) return key;
    const normal = this.mode === "NORMAL" || this.mode.startsWith("VISUAL");
    const arrows = normal
      ? {
          ArrowLeft: "h",
          ArrowDown: "j",
          ArrowUp: "k",
          ArrowRight: "l",
          Delete: "x",
          Home: "0",
          End: "$",
        }
      : {
          ArrowLeft: "<Left>",
          ArrowDown: "<Down>",
          ArrowUp: "<Up>",
          ArrowRight: "<Right>",
          Delete: "<Del>",
        };
    if (key === "Tab")
      return this.mode === "INSERT" || this.mode === "REPLACE" ? "<Tab>" : null;
    return (
      arrows[key] ||
      { Escape: "<Esc>", Enter: "<CR>", Backspace: "<BS>" }[key] ||
      null
    );
  }

  handleKeyPress(event) {
    if (
      event.defaultPrevented ||
      this.isModalOpen() ||
      event.target?.closest?.("input,textarea,select")
    )
      return;
    if (event.key === "Escape" && !this.isActive) {
      event.preventDefault();
      this.focus();
      return;
    }
    if (
      !this.isActive ||
      (event.target?.closest?.("button,a") &&
        ["Enter", " "].includes(event.key))
    )
      return;
    const key = this.normalizeKey(event);
    if (key === null) return;
    event.preventDefault();
    this.feed(key);
  }

  feed(key) {
    if (!this.isActive || this.isModalOpen()) return;
    if (this.engine.quit) {
      this.showMessage("Buffer closed. Select Retry to reopen this mission.");
      return;
    }
    const result = this.apply(key);
    this.render();
    if (result) this.emit("commandExecuted", result);
    this.emit("stateChange", this.getState());
  }

  // A count, operator and motion form a single scored command. Inserted text
  // belongs to that command, up to the Escape that commits it.
  apply(key) {
    const e = this.engine;
    const previous = this.mode;
    const typing = previous === "INSERT" || previous === "REPLACE";
    const prefix = e.pendingDisplay();
    const prompt = e.getState().cmd || e.getState().search;
    this.previousMode = previous;
    this.lastKey = key;
    this.command = "";
    if (!typing) this.editCommand = "";
    e.key(key);
    if (this.mode !== previous) this.emit("modeChange", this.mode);
    if (
      typing ||
      e.pendingDisplay() ||
      ["SEARCH", "COMMAND"].includes(this.mode)
    )
      return;
    if (key === "<Esc>" && !previous.startsWith("VISUAL")) return;
    this.command = prompt || prefix + key;
    if (this.mode === "INSERT" || this.mode === "REPLACE")
      this.editCommand = this.command;
    const record = { action: this.command, timestamp: Date.now() };
    this.commandHistory.push(record);
    if (this.commandHistory.length > 200) this.commandHistory.shift();
    return record;
  }

  getState() {
    const e = this.engine;
    const snapshot = e.getState();
    return {
      mode: this.mode,
      previousMode: this.previousMode,
      lines: e.lines.map((line) => line.split("")),
      buffer: e.lines.join("\n"),
      lineCount: e.lines.length,
      cursor: { line: e.row, col: e.col },
      message: e.lastMessage,
      keySequence: snapshot.cmd || snapshot.search || snapshot.pending,
      commandHistory: this.commandHistory,
      command: this.command,
      editCommand: this.editCommand,
      lastKey: this.lastKey,
      register: e.register,
      selection: snapshot.selection,
      quit: e.quit,
    };
  }

  on(event, callback) {
    (this.listeners[event] ||= []).push(callback);
  }

  emit(event, data) {
    for (const listener of this.listeners[event] || []) listener(data);
  }

  showMessage(message) {
    const node = document.getElementById("vim-message");
    if (node) node.textContent = message;
  }

  render() {
    if (!this.container) return;
    const e = this.engine;
    const selection = e.getState().selection;
    const selected = (row, col) => {
      if (!selection) return false;
      if (selection.linewise) return row >= selection.lo && row <= selection.hi;
      const { start, end } = selection;
      return (
        (row > start.row || (row === start.row && col >= start.col)) &&
        (row < end.row || (row === end.row && col < end.col))
      );
    };
    const content = document.createElement("div");
    content.className = "vim-editor-content";
    let cursor;
    e.lines.forEach((line, row) => {
      const div = document.createElement("div");
      div.className = "vim-line";
      div.dataset.line = row;
      const number = document.createElement("span");
      number.className = "line-number";
      number.textContent = row + 1;
      div.append(number);
      // Group adjacent text to keep rendering proportional to lines, even after a large put.
      let span;
      let lastClass;
      const length = Math.max(1, line.length, row === e.row ? e.col + 1 : 0);
      for (let col = 0; col < length; col++) {
        const here = row === e.row && col === e.col;
        const cls =
          "vim-char" +
          (here ? " vim-cursor" : "") +
          (selected(row, col) ? " vim-visual-selection" : "");
        if (cls !== lastClass) {
          span = document.createElement("span");
          span.className = cls;
          span.append(document.createTextNode(""));
          div.append(span);
          lastClass = cls;
          if (here) cursor = span;
        }
        span.firstChild.appendData(line[col] || " ");
      }
      content.append(div);
    });
    this.container.replaceChildren(content);
    this.container.classList.toggle("insert-mode", this.mode === "INSERT");
    this.container.classList.toggle("replace-mode", this.mode === "REPLACE");
    this.container.classList.toggle(
      "visual-mode",
      this.mode.startsWith("VISUAL"),
    );
    this.showMessage(
      e.quit
        ? "Buffer closed. Select Retry to reopen."
        : e.lastMessage ||
            (e.recordingReg ? "Recording @" + e.recordingReg : ""),
    );
    if (cursor && this.isActive) {
      const box = this.container.getBoundingClientRect(),
        rect = cursor.getBoundingClientRect();
      if (rect.bottom > box.bottom - 12 || rect.top < box.top + 8)
        this.container.scrollTop += rect.top - box.top - box.height / 2;
      if (rect.right > box.right - 12 || rect.left < box.left + 8)
        this.container.scrollLeft += rect.left - box.left - box.width / 2;
    }
  }
}
if (typeof module !== "undefined") module.exports = VimSimulator;
