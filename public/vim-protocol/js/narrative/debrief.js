// All animation, including the mouth, is sampled from the line's media clock.
// Seeking, pausing, a stalled decoder and replay therefore keep the same pose.
const Debrief = (() => {
  const poses = ["idle", "point", "shock", "cheer"];
  // Positions in one 627px square of each atlas, before mirroring the second actor.
  const mouths = {
    byte: [
      [347, 182, 32, 17, -0.27],
      [339, 190, 35, 26, -0.23],
      [329, 185, 22, 21, -0.29],
      [321, 168, 33, 17, -0.26],
    ],
    shell: [
      [340, 128, 17, 7, 0.04],
      [334, 141, 19, 13, 0.02],
      [275, 136, 16, 16, -0.38],
      [321, 133, 19, 13, -0.12],
    ],
  };
  // Rhubarb's English mouth chart. X and A are silence and closed lips.
  const shapes = {
    X: [0.72, 0.05],
    A: [0.84, 0.055],
    B: [0.9, 0.24],
    C: [0.93, 0.54],
    D: [0.83, 0.93],
    E: [0.59, 0.68],
    F: [0.4, 0.46],
    G: [0.76, 0.23],
    H: [0.91, 0.48],
  };
  function drawMouth(ctx, actor, pose, shape) {
    const [x, y, w, h, angle] = mouths[actor][pose];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const robot = actor === "byte";
    const color = robot ? "#64ffff" : "#fff4e8";
    const [width, open] = shapes[shape];
    const rx = w * width,
      ry = open * (robot ? 19 : 11);
    const curve = (a, b) => {
      ctx.beginPath();
      ctx.ellipse(0, 0, a, b, 0, 0, 2 * Math.PI);
      ctx.fill();
    };
    const cover = ctx.createRadialGradient(0, 0, 1, 0, 0, w * 1.21);
    cover.addColorStop(0, robot ? "#54169c" : "#f6b18c");
    cover.addColorStop(0.79, robot ? "#571598" : "#efac86");
    cover.addColorStop(1, robot ? "#54169c00" : "#f6b18c00");
    ctx.fillStyle = cover;
    curve(w * 1.2, h * 1.19);
    ctx.fillStyle = "#160d28";
    curve(rx + 1.4, ry + 1.7);
    if (open < 0.1) {
      ctx.fillStyle = robot ? color : "#492537";
      curve(rx, 0.92);
    } else {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = color;
      if (robot) {
        ctx.shadowBlur = 5;
        ctx.shadowColor = color;
        for (let i = -3; i <= 3; i++) {
          const size = ry * (1 - 0.068 * i * i);
          ctx.fillRect(i * rx * 0.265 - rx * 0.082, -size, rx * 0.17, 2 * size);
        }
      } else {
        ctx.fillRect(-rx, -ry, rx * 2, ry * (shape === "G" ? 1.33 : 0.59));
        ctx.fillStyle = "#ec666a";
        ctx.translate(0, ry * 0.88);
        curve(rx * 0.76, ry * (shape === "H" ? 0.93 : 0.44));
      }
      ctx.restore();
    }
    ctx.restore();
  }

  const artwork = new Map();
  function illustration(id) {
    if (!artwork.has(id)) {
      const img = new Image();
      img.src = "images/debrief/" + id + ".webp";
      artwork.set(id, img);
    }
    return artwork.get(id);
  }
  function drawActor(canvas, id, pose, mouth) {
    const image = illustration(id);
    if (!image.naturalWidth) return;
    // BLADE speaks behind a solid mask. The performance uses the voice cues
    // for timing and the untouched pose art for every frame.
    const expression = mouths[id] ? mouth : "";
    const key = id + pose + expression;
    if (canvas.dataset.frame === key) return;
    canvas.dataset.frame = key;
    if (expression) canvas.dataset.mouth = expression;
    else delete canvas.dataset.mouth;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 627, 627);
    ctx.drawImage(
      image,
      (pose % 2) * 627,
      Math.floor(pose / 2) * 627,
      627,
      627,
      0,
      0,
      627,
      627,
    );
    if (expression) drawMouth(ctx, id, pose, expression);
  }

  function resolvedLines(scene, path) {
    return scene.beats.map(([actor, pose, caption], i) => {
      const speaker =
        actor === "ally" ? (path === "ninja" ? "blade" : "byte") : actor;
      const clip = scene.id + "-" + i + "-" + speaker;
      return { speaker, pose, caption, clip, ...MOUTH_CUES[clip] };
    });
  }

  function shapeAt(cues, seconds) {
    let result = "X";
    for (const [centiseconds, shape] of cues) {
      if (centiseconds > seconds * 100) break;
      result = shape;
    }
    return result;
  }

  function framesOf(scene) {
    const vim = new VimEngine(scene.demo);
    let frame = { ...vim.getState(), label: "" };
    return scene.steps.map((keys) => {
      const frames = [frame];
      for (const key of keys.match(/<Esc>|<C-r>|<CR>|./g) || []) {
        const pending = vim.pendingDisplay();
        vim.key(key);
        const label =
          { "<Esc>": "Esc", "<C-r>": "Ctrl-r", " ": "Space" }[key] ||
          pending + key;
        frame = { ...vim.getState(), label };
        frames.push(frame);
      }
      return frames;
    });
  }

  function demoFrame(panel, frame, index) {
    if (panel.dataset.frame === String(index)) return;
    panel.dataset.frame = index;
    const code = panel.querySelector("pre");
    code.replaceChildren();
    frame.lines.forEach((line, row) => {
      if (row) code.append("\n");
      const sel = frame.selection;
      const text = line.padEnd(
        Math.max(1, row === frame.row ? frame.col + 1 : 0),
        " ",
      );
      [...text].forEach((ch, col) => {
        const cursor = row === frame.row && col === frame.col;
        const selected =
          sel &&
          (sel.linewise
            ? row >= sel.lo && row <= sel.hi
            : (row > sel.start.row ||
                (row === sel.start.row && col >= sel.start.col)) &&
              (row < sel.end.row ||
                (row === sel.end.row && col < sel.end.col)));
        if (!cursor && !selected) {
          code.append(ch);
          return;
        }
        const block = document.createElement(cursor ? "mark" : "span");
        block.textContent = ch;
        code.append(block);
      });
    });
    panel.querySelector("kbd").textContent = frame.label || "·";
    panel.querySelector("small").textContent = frame.mode;
    const key = panel.querySelector("kbd");
    if (key.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      key.animate([{ transform: "scale(1.18)" }, { transform: "scale(1)" }], {
        duration: 180,
      });
  }

  class Player {
    constructor() {
      this.dialog = document.getElementById("debrief");
      this.audio = this.dialog.querySelector("audio");
      this.pauseButton = this.dialog.querySelector('[data-scene="pause"]');
      this.soundButton = this.dialog.querySelector('[data-scene="sound"]');
      this.screen = this.dialog.querySelector(".lesson-screen");
      this.cast = [...this.dialog.querySelectorAll(".cast")];
      this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.dialog.addEventListener("cancel", (e) => {
        e.preventDefault();
        this.close();
      });
      this.dialog.addEventListener("click", (event) => {
        const action = event.target.closest("[data-scene]")?.dataset.scene;
        if (action === "skip") this.close();
        if (action === "pause") this.toggle();
        if (action === "sound") this.sound();
        if (action === "replay") this.line(0);
        if (action === "next") this.line(this.index + 1);
      });
      this.dialog.addEventListener("keydown", (event) => {
        if (event.key === "Tab") return;
        event.stopPropagation();
        if (event.repeat) {
          event.preventDefault();
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          this.close();
        }
        if (event.key === " ") {
          event.preventDefault();
          this.toggle();
        }
        if (event.key === "ArrowRight") {
          event.preventDefault();
          this.line(this.index + 1);
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          this.line(Math.max(0, this.index - 1));
        }
        if (event.key === "Enter" && !event.target.closest("button")) {
          event.preventDefault();
          this.line(this.index + 1);
        }
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && this.dialog.open && !this.paused) this.toggle();
      });
    }

    play(level, path, done) {
      const scene = INTERLUDES[level];
      this.done = done;
      this.scene = scene;
      this.preview = framesOf(scene);
      delete this.screen.dataset.frame;
      this.lines = resolvedLines(scene, path);
      this.duration = this.lines.reduce((t, line) => t + line.duration, 0);
      this.dialog.dataset.location = scene.location;
      this.dialog.dataset.scene = scene.id;
      this.dialog.querySelector(".scene-title").textContent = scene.title;
      this.dialog.querySelector(".scene-level").textContent =
        "Debrief " + scene.id + " / " + INTERLUDES.length;
      const next = LEVELS[level + 1];
      this.dialog.querySelector(".scene-next").textContent = next
        ? "Next  /  " + next.title.replace("OPERATION: ", "")
        : "Finale  /  Operation Blackout";
      const cast = [...new Set(this.lines.map((l) => l.speaker))];
      this.cast.forEach((node, i) => {
        node.dataset.actor = cast[i];
        illustration(cast[i]);
      });
      this.dialog.querySelector(".scene-backdrop").src = illustration(
        scene.location,
      ).src;
      this.dialog.showModal();
      this.dialog.scrollTop = 0;
      this.dialog.focus({ preventScroll: true });
      this.line(0);
    }

    line(index) {
      if (!this.dialog.open) return;
      if (index >= this.lines.length) {
        this.close();
        return;
      }
      this.stopLine();
      this.index = index;
      this.current = this.lines[index];
      this.before = this.lines
        .slice(0, index)
        .reduce((t, line) => t + line.duration, 0);
      this.dialog.querySelector(".speech").textContent = this.current.caption;
      this.dialog.querySelector(".scene-stage").dataset.pose =
        this.current.pose;
      const speaker = this.current.speaker;
      this.dialog.querySelector(".speaking").textContent =
        speaker.toUpperCase();
      this.dialog.dataset.speaker = speaker;
      this.dialog.dataset.shot = String((index + Number(this.scene.id)) % 3);
      this.cast.forEach((el) =>
        el.classList.toggle("talking", el.dataset.actor === speaker),
      );
      this.dialog.querySelector(".line-count").textContent =
        index + 1 + " / " + this.lines.length;
      this.dialog.querySelector(".scene-error").textContent = "";
      this.fallback = false;
      this.paused = false;
      this.elapsed = 0;
      this.lastTick = performance.now();
      this.audio.src = "audio/debrief/" + this.current.clip + ".mp3";
      this.audio.onended = () => {
        if (this.audio.ended) this.line(index + 1);
      };
      this.audio.onerror = () => this.useCaptions();
      this.resume();
      this.paint();
      this.frame = requestAnimationFrame((t) => this.tick(t));
    }

    stopLine() {
      this.generation = (this.generation || 0) + 1;
      cancelAnimationFrame(this.frame);
      this.audio.onended = this.audio.onerror = null;
      this.audio.pause();
    }

    useCaptions() {
      this.fallback = true;
      this.dialog.querySelector(".scene-error").textContent =
        "Voice unavailable · captions playing";
    }

    resume() {
      this.paused = false;
      this.pauseButton.textContent = "Pause";
      this.dialog.classList.remove("paused");
      this.lastTick = performance.now();
      const generation = this.generation;
      if (!this.fallback)
        this.audio.play().catch((error) => {
          if (generation !== this.generation || this.paused) return;
          if (error.name === "NotAllowedError") {
            this.toggle();
            this.dialog.querySelector(".scene-error").textContent =
              "Press Play to hear the dialogue.";
          } else this.useCaptions();
        });
    }

    toggle() {
      if (!this.paused) {
        this.audio.pause();
        this.paused = true;
        this.dialog.classList.add("paused");
        this.pauseButton.textContent = "Play";
      } else {
        this.dialog.querySelector(".scene-error").textContent = "";
        this.resume();
      }
    }

    sound() {
      this.audio.muted = !this.audio.muted;
      this.soundButton.textContent = this.audio.muted ? "Unmute" : "Mute";
      this.soundButton.setAttribute("aria-pressed", String(this.audio.muted));
    }

    tick(now) {
      if (!this.dialog.open) return;
      if (!this.paused) {
        this.elapsed = this.fallback
          ? this.elapsed + (now - this.lastTick) / 1000
          : this.audio.currentTime;
        if (this.fallback && this.elapsed >= this.current.duration) {
          this.line(this.index + 1);
          return;
        }
      }
      this.lastTick = now;
      this.paint();
      this.frame = requestAnimationFrame((t) => this.tick(t));
    }

    paint() {
      const t = this.elapsed,
        current = this.current;
      const shape = shapeAt(current.cues, t);
      const progress = Math.min(1, (this.before + t) / this.duration);
      const quiet = this.reduced.matches;
      this.dialog.querySelector("progress").value = progress;
      const steps = this.preview[this.index];
      const fraction = t / current.duration;
      const frame = Math.min(
        steps.length - 1,
        Math.floor(fraction * steps.length * 1.28),
      );
      demoFrame(this.screen, steps[frame], this.index + "-" + frame);
      for (const [i, element] of this.cast.entries()) {
        const id = element.dataset.actor;
        const speaking = current.speaker === id;
        let pose = speaking ? poses.indexOf(current.pose) : 0;
        if (!quiet) {
          if (speaking && t < 0.12) pose = 0;
          if (speaking && fraction > 0.68 && pose === 2) pose = 1;
          if (speaking && pose === 0 && fraction > 0.31 && fraction < 0.78)
            pose = 1;
          if (
            !speaking &&
            current.pose === "shock" &&
            fraction > 0.38 &&
            fraction < 0.78
          )
            pose = 2;
          if (!speaking && current.pose === "cheer" && fraction > 0.64)
            pose = 3;
        }
        const beat = quiet ? 0 : Math.sin((this.before + t) * 3.4 + i * 1.7);
        const pop = quiet ? 0 : Math.sin(Math.min(1, t / 0.32) * Math.PI);
        const syllable = speaking && !quiet ? shapes[shape][1] : 0;
        // BLADE punctuates a phrase with a short nod.
        const nod =
          speaking && id === "blade" && !quiet
            ? Math.sin(
                (Math.PI * Math.max(0, 1 - Math.abs(fraction - 0.78) / 0.16)) /
                  2,
              ) * 3.5
            : 0;
        const rise = speaking ? (current.pose === "cheer" ? 32 : 13) * pop : 0;
        const emphasis = !quiet && speaking && (pose === 2 || pose === 3);
        element.classList.toggle("emphasis", emphasis && t < 0.84);
        element.style.setProperty(
          "--bounce",
          (beat * 3.5 + rise + syllable * 3).toFixed(2) + "px",
        );
        element.style.setProperty(
          "--lean",
          (beat * 1.15 + pop * (pose === 2 ? -8 : 3) + syllable + nod).toFixed(
            2,
          ) + "deg",
        );
        drawActor(
          element.querySelector("canvas"),
          id,
          pose,
          speaking ? shape : "X",
        );
      }
    }

    close() {
      if (!this.dialog.open) return;
      this.stopLine();
      this.audio.removeAttribute("src");
      this.audio.load();
      this.dialog.close();
      const done = this.done;
      this.done = null;
      done?.();
    }
  }
  return { Player, resolvedLines, shapeAt, framesOf };
})();
if (typeof module !== "undefined") module.exports = Debrief;
