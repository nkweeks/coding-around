// Native text composition and virtual commands share one input path.
document.addEventListener("DOMContentLoaded", () => {
  const keypad = document.getElementById("mobile-keypad");
  const toggle = document.getElementById("vk-toggle");
  const input = document.getElementById("mobile-insert-input");
  const rows = [
    ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    ["b", "e", "^", "f", "F", "t", "T", ";", "<"],
    ["I", "O", "V", "X", "D", "C", "P", "r", "s"],
    ['"', "'", "(", "{", "[", "/", "=", ":", "S"],
    ["<<", "Ctrl-r", "Backspace", "Enter", "Type"],
  ];
  for (const keys of rows) {
    const row = document.createElement("div");
    row.className = "vk-row";
    for (const key of keys) {
      const button = document.createElement("button");
      button.className = "vk-key";
      button.type = "button";
      button.dataset.key = key;
      button.textContent = key;
      row.append(button);
    }
    keypad.append(row);
  }
  toggle.setAttribute("aria-expanded", "false");
  toggle.addEventListener("click", () => {
    const open = keypad.classList.toggle("hidden") === false;
    toggle.classList.toggle("active", open);
    toggle.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("keypad-open", open);
  });

  const special = {
    Escape: "<Esc>",
    Backspace: "<BS>",
    Enter: "<CR>",
    "Ctrl-r": "<C-r>",
  };
  function send(key) {
    const vim = window.game.vim;
    if (vim.isModalOpen()) return;
    if (!vim.isActive) vim.focus();
    if (key === "Type") {
      input.focus({ preventScroll: true });
      return;
    }
    const tokens = special[key] ? [special[key]] : Array.from(key);
    for (const token of tokens) vim.feed(token);
    if (["INSERT", "REPLACE", "COMMAND", "SEARCH"].includes(vim.mode))
      input.focus({ preventScroll: true });
    else input.blur();
  }
  for (const button of document.querySelectorAll(
    "#mobile-vim-controls [data-key]",
  )) {
    button.addEventListener("mousedown", (e) => e.preventDefault());
    button.addEventListener("click", () => send(button.dataset.key));
  }
  input.addEventListener("input", (event) => {
    if (event.isComposing) return;
    const value = input.value;
    input.value = "";
    for (const ch of value) window.game.vim.feed(ch);
  });
  input.addEventListener("beforeinput", (event) => {
    if (event.inputType !== "deleteContentBackward") return;
    event.preventDefault();
    send("Backspace");
  });
  input.addEventListener("keydown", (event) => {
    if (
      event.isComposing ||
      !["Enter", "Backspace", "Escape"].includes(event.key)
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    send(event.key);
  });
});
