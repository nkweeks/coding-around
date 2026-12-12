// All animation, including the mouth, is sampled from the line's media clock.
// Seeking, pausing, a stalled decoder and replay therefore keep the same pose.
const Debrief = (() => {
  const poses = ["idle", "point", "shock", "cheer"];
  // Local anchors in each 627px panel. The visor is the only anchor BLADE needs.
  const eyeLevel = {
    byte: [34, 42, 33, 37],
    blade: [24, 37, 20, 36],
    shell: [36, 40, 34, 37],
  };
  const mouths = {
    byte: [
      [354, 275, 46, -0.31],
      [313, 324, 37, -0.12],
      [342, 281, 44, -0.20],
      [351, 297, 46, 0.18],
    ],
    shell: [
      [367, 315, 46, -0.06],
      [304, 327, 42, -0.06],
      [356, 286, 41, -0.16],
      [369, 297, 44, 0.08],
    ],
  };
  // X and A leave the inked mouth closed. The other display
  // and lip poses are driven by the same Rhubarb phoneme timings.
  const shapes = {
    X: [0.74, 0], A: [0.8, 0], B: [0.92, 0.25],
    C: [0.92, 0.61], D: [0.84, 1], E: [0.62, 0.78],
    F: [0.38, 0.52], G: [0.78, 0.19], H: [0.92, 0.48],
  };
  function drawMouth(ctx, actor, pose, shape) {
    const [x, y, width, angle] = mouths[actor][pose];
    const [spread, open] = shapes[shape];
    if (!open && actor === "shell") return;
    const w = width * spread;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (actor === "byte") {
      // LED bars are printed straight onto the faceplate.
      ctx.shadowColor = "#0affff";
      ctx.shadowBlur = 6;
      ctx.fillStyle = "#9effff";
      for (let i = -4; i <= 4; i++) {
        const h = 2 + 17 * open * (1 - 0.045 * i * i);
        ctx.fillRect(i*w/4 - w/12, -h, w/6, h*2);
      }
    } else {
      // The lip hinge follows the existing moustache. Grow down into the
      // chin while preserving both inked corners of the smile.
      const h = 32 * open;
      ctx.beginPath();
      ctx.moveTo(-w, 1);
      ctx.bezierCurveTo(-w * 0.6, -6, w * 0.62, -6, w, 1);
      ctx.bezierCurveTo(w * 0.7, h * 1.32, -w * 0.7, h * 1.32, -w, 1);
      ctx.fillStyle = "#0a0411";
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = "#fff3d5";
      ctx.fillRect(-w * 0.86, -2, w * 1.72, shape === "G" ? 7 : 5);
      ctx.fillStyle = "#db4945";
      ctx.beginPath();
      ctx.ellipse(-2, h, w * 0.64, h * (shape === "H" ? 0.7 : 0.31), 0, 0, 2*Math.PI);
      ctx.fill();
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

  const inserts = {
    mina: "Mina and her mother wait at the ticket gate.",
    scanner: "The red eye of the gate scans Mina’s ticket.",
    bell: "A brass bell waits on the counter at the shelter.",
    home: "Mina and her mother ring the shelter bell.",
    ghost: "Byte sends a ghost train toward the harbor.",
    stairs: "Blade leads the families down the steps under the clock.",
    passes: "Two identical tickets carry the same mark.",
    partners: "Blade and Byte watch the train together.",
  };

  function resolvedLines(scene, path) {
    return scene.beats.map(([actor, pose, caption], i) => {
      const speaker =
        actor === "ally" ? (path === "ninja" ? "blade" : "byte") : actor;
      const clip = scene.id + "-" + i + "-" + speaker;
      const [effect, hit] = scene.panels[i];
      const alternate = path === "ninja" && scene.ninja?.[i];
      let insert = scene.inserts?.[i];
      if (insert === "route") insert = path === "ninja" ? "stairs" : "ghost";
      return {
        speaker, pose, caption: alternate ? alternate[0] : caption,
        clip, effect, hit, insert, cuts: scene.cuts?.[i],
        keysAt: scene.keysAt?.[i],
        ...MOUTH_CUES[clip],
      };
    });
  }

  // Preserve case in the lettering. Casing is part of the command.
  function letterSpeech(node, text) {
    const keys = /\b(gg|dd|dw|daw|ciw|cw|cc|yy|[hjklwbetfFrxoicpvVGJuS]|(?<=capital )A|Control R|Escape)\b/g;
    node.replaceChildren();
    for (const [i, part] of text.split(keys).entries()) {
      if (i % 2) {
        const key = document.createElement("kbd");
        key.textContent = part;
        node.append(key);
      } else node.append(part);
    }
  }

  function shapeAt(cues, seconds) {
    let result = "X";
    for (const [centiseconds, shape] of cues) {
      if (centiseconds > seconds * 100) break;
      result = shape;
    }
    return result;
  }

  // The page turn occupies negative time before line one. All other times
  // are relative to the current voice recording, including after a seek.
  const pageTurn = 0.96;

  function slide(t, start, land, bounce = 0.035) {
    if (t <= start) return 1;
    if (t < land) {
      const p = (t - start) / (land - start);
      return 1 - p * (2 - p);
    }
    if (!bounce || t === land || t >= land + 0.16) return 0;
    const settle = (t - land) / 0.16;
    return -bounce * Math.sin(Math.PI * settle) * (1 - settle);
  }

  function panelsAt(t, openingLine, hit, firstKey, quiet) {
    if (quiet) {
      return { cover: 0, title: 0, hero: 0, balloon: 0, editor: 0, reaction: 0, kick: 0 };
    }
    const landing = openingLine ? 0.085 : 0.17;
    // The first example can begin as early as 170 ms into a reply. Give
    // the editor priority on fast lines and let it linger on slower ones.
    const editorEnd = Math.min(0.51, firstKey - 0.025);
    const reactionEnd = Math.min(hit, openingLine ? 1.42 : 1.15);
    const kick = Math.max(0, 1 - Math.abs(t - landing) / 0.14);
    return {
      cover: slide(t, -0.39, -0.08, 0),
      title: slide(t, -0.93, -0.756, 0.13),
      hero: slide(t, openingLine ? -0.37 : -0.025, landing),
      balloon: slide(t, 0.065, 0.285, 0.17),
      editor: slide(t, Math.max(0, editorEnd - 0.3), editorEnd, 0),
      reaction: slide(t, reactionEnd - 0.28, reactionEnd, 0.025),
      kick: kick * kick,
    };
  }

  function framesOf(scene) {
    const vim = new VimEngine(scene.demo);
    if (scene.start) vim.load(scene.demo, scene.start);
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
    const firstRow = Math.max(0, Math.min(frame.row - 2, frame.lines.length - 6));
    frame.lines.slice(firstRow, firstRow + 6).forEach((line, offset) => {
      const row = firstRow + offset;
      if (offset) code.append("\n");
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
    panel.dataset.rows = Math.min(6, frame.lines.length);
  }

  class Player {
    constructor() {
      this.dialog = document.getElementById("debrief");
      this.audio = this.dialog.querySelector("audio");
      this.pauseButton = this.dialog.querySelector('[data-scene="pause"]');
      this.soundButton = this.dialog.querySelector('[data-scene="sound"]');
      this.stage = this.dialog.querySelector(".scene-stage");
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
        if (action === "replay") this.line(0, true);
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

    // Only completed chapters belong in the recap. Escape exits the entire
    // screening, while a natural ending advances to the next unlocked scene.
    playStory(count, path) {
      let next = 0;
      const advance = (finished) => {
        if (finished && next < count) this.play(next++, path, advance);
      };
      this.play("prologue", path, advance);
    }

    play(level, path, done, stats = null) {
      const scene = INTERLUDES[level];
      this.done = done;
      this.scene = scene;
      this.preview = framesOf(scene);
      delete this.screen.dataset.frame;
      this.lines = resolvedLines(scene, path);
      this.duration = this.lines.reduce((t, line) => t + line.duration, 0);
      this.dialog.dataset.location = scene.location;
      this.dialog.dataset.scene = scene.id;
      const intro = level === "prologue";
      this.dialog.querySelector(".scene-title").textContent =
        path === "ninja" && scene.ninjaTitle ? scene.ninjaTitle : scene.title;
      this.dialog.querySelector(".scene-level").textContent =
        intro ? "Operation Blackout" : "Chapter " + scene.id + " / " + INTERLUDES.length;
      this.dialog.querySelector(".scene-score").textContent = stats
        ? `Mission ${scene.id} clear · ${stats.commands} commands · ${stats.time}s · ${stats.efficiency}% efficiency`
        : "";
      const next = LEVELS[intro ? 0 : level + 1];
      this.dialog.querySelector(".scene-next").textContent = level === 11 && !path
        ? "Next  /  Choose your route" : next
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
      this.line(0, true);
    }

    showPanel(caption, insert) {
      letterSpeech(this.dialog.querySelector(".speech"), caption);
      this.screen.dataset.insert = insert || "";
      this.screen.setAttribute("aria-label", inserts[insert] || "Vim demonstration");
    }

    line(index, turnPage = false) {
      if (!this.dialog.open) return;
      if (index >= this.lines.length) {
        this.close(true);
        return;
      }
      this.stopLine();
      this.index = index;
      this.current = this.lines[index];
      this.cut = null;
      if (!this.current.cuts) this.showPanel(this.current.caption, this.current.insert);
      this.opening = turnPage && !this.reduced.matches;
      this.before = this.lines
        .slice(0, index)
        .reduce((t, line) => t + line.duration, 0);
      this.stage.dataset.pose = this.current.pose;
      const speaker = this.current.speaker;
      this.dialog.querySelector(".speaking").textContent =
        speaker.toUpperCase();
      this.dialog.dataset.speaker = speaker;
      this.stage.dataset.side = this.cast[0].dataset.actor === speaker ? "left" : "right";
      this.cast.forEach((el) => {
        el.dataset.effect = this.current.effect;
        el.classList.toggle("talking", el.dataset.actor === speaker);
      });
      this.dialog.querySelector(".line-count").textContent =
        index + 1 + " / " + this.lines.length;
      this.dialog.querySelector(".scene-error").textContent = "";
      this.fallback = false;
      this.paused = false;
      this.elapsed = this.opening ? -pageTurn : 0;
      this.lastTick = performance.now();
      this.audio.src = this.opening
        ? "audio/page-turn.mp3"
        : "audio/debrief/" + this.current.clip + ".mp3";
      this.audio.onended = () => {
        if (this.audio.ended) this.line(this.opening ? index : index + 1);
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
      // A missing page sound must never suppress the actual voice track.
      if (this.opening) {
        this.line(this.index);
        return;
      }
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
          : this.audio.currentTime - (this.opening ? pageTurn : 0);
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
      const t = Math.max(0, this.elapsed),
        current = this.current;
      if (current.cuts) {
        const cut = current.cuts.findLast(([start]) => t >= start);
        if (cut !== this.cut) {
          this.showPanel(cut[1], cut[2]);
          this.cut = cut;
        }
      }
      const shape = shapeAt(current.cues, t);
      const progress = Math.min(1, (this.before + t) / this.duration);
      const quiet = this.reduced.matches;
      this.dialog.querySelector("progress").value = progress;
      const steps = this.preview[this.index];
      // All cuts are absolute, so seeking backwards produces the same page.
      const fraction = Math.min(1, t / current.duration);
      const frame = current.keysAt
        ? current.keysAt.filter(at => fraction >= at).length
        : Math.min(steps.length - 1, Math.floor(fraction * steps.length * 1.25));
      demoFrame(this.screen, steps[frame], this.index + "-" + frame);
      const hit = current.hit ?? 0.45;
      const after = t - current.duration * hit;
      const firstKey = current.duration * (current.keysAt?.[0] ?? 0.8 / steps.length);
      const panels = panelsAt(this.elapsed, this.index === 0, current.duration * hit, firstKey, quiet);
      const punch = quiet || after < 0 ? 0 : Math.max(0, 1 - after / 0.34) ** 3;
      const lastKey = current.keysAt?.[frame - 1] ?? frame / (steps.length * 1.25);
      const press = quiet || !frame ? 0 :
        Math.max(0, 1 - (t - lastKey * current.duration) / 0.19);
      const style = this.stage.style;
      for (const [name, value] of Object.entries(panels)) {
        style.setProperty("--" + name, value.toFixed(3));
      }
      style.setProperty("--drift", quiet ? 0 : progress.toFixed(4));
      style.setProperty("--impact", punch.toFixed(3));
      style.setProperty("--press", press.toFixed(3));
      for (const el of this.cast) {
        const id = el.dataset.actor;
        const speaking = current.speaker === id;
        let pose = speaking ? poses.indexOf(current.pose) : 0;
        if (!quiet) {
          // Cut from anticipation to the action drawing on the stressed
          // phrase. Delay a shocked reaction until the reveal.
          if (speaking && after < 0 && pose === 2) pose = 0;
          if (speaking && after < 0 && pose === 3) pose = 1;
          if (speaking && after >= 0 && pose < 2) pose = 1 - pose;
          if (!speaking && after >= 0) {
            pose = current.pose === "cheer" ? 2 : current.pose === "shock" ? 1 : 0;
          }
        }
        const reveal = !quiet && speaking && after >= 0 && after < 1.25;
        el.classList.toggle("emphasis", reveal);
        const zoom = quiet ? 1 : 1.01 + fraction * 0.09 + 0.12 * panels.kick +
          0.08 * punch + (after >= 0 && speaking ? 0.12 : 0);
        el.style.setProperty("--zoom", zoom.toFixed(3));
        el.style.setProperty("--eyes", eyeLevel[id][pose] + "%");
        drawActor(el.querySelector("canvas"), id, pose, speaking ? shape : "X");
      }
    }

    close(finished = false) {
      if (!this.dialog.open) return;
      this.stopLine();
      this.audio.removeAttribute("src");
      this.audio.load();
      this.dialog.close();
      const done = this.done;
      this.done = null;
      done?.(finished);
    }
  }
  return { Player, resolvedLines, shapeAt, framesOf, panelsAt, pageTurn, inserts };
})();
if (typeof module !== "undefined") module.exports = Debrief;
