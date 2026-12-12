// Modal - Modal dialog controller with keyboard support, images, and story choices
class Modal {
  constructor() {
    this.overlay = document.getElementById('modal-overlay');
    this.title = document.getElementById('modal-title');
    this.body = document.getElementById('modal-body');
    this.button = document.getElementById('modal-btn');

    this.onButtonClick = null;
    this.currentCharacter = null;
    this.keyHandler = null;

    // Verify elements exist
    if (!this.overlay || !this.button) {
      console.error('Modal: Required elements not found in DOM');
      return;
    }

    this.setupEventListeners();
  }

  setupEventListeners() {
    // Button click handler
    this.button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.triggerButton();
    });

    // Close on overlay click (but not on content click)
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.triggerButton();
      }
    });
  }

  // Trigger button action
  triggerButton() {
    // Guard: prevent double-fire (Enter key on focused button fires both keydown AND click)
    if (!this.isVisible() || !this.onButtonClick || this.choicePending || document.getElementById('debrief').open) return;
    // The handler prevents native keyboard activation. Consume this callback
    // before opening another panel, so a rapid follow-up key is never lost.
    const callback = this.onButtonClick;
    this.onButtonClick = null;
    this.hide();
    callback();
  }

  // Enable keyboard controls
  enableKeyboard() {
    this.disableKeyboard();
    this.keyHandler = (e) => {
      if (e.repeat || e.defaultPrevented || document.getElementById('debrief').open) return;
      if (e.target.closest?.('input,textarea,select')) return;
      if (e.target.closest?.('button') && e.target !== this.button) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.triggerButton();
      }
    };
    document.addEventListener('keydown', this.keyHandler);
  }

  // Disable keyboard controls
  disableKeyboard() {
    if (this.keyHandler) {
      document.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
    }
  }

  // Show mission briefing with character intro and optional image
  showMissionBriefing(level, story, onStart) {
    // Use resolved story (path-aware) passed from game.js
    const resolvedStory = story || level.story;
    const teachingChar = resolvedStory?.character || 'zero';
    const character = CHARACTERS[teachingChar];
    this.currentCharacter = character;

    this.title.textContent = level.title;
    this.title.style.color = character ? character.color : '#9d4edd';

    const charHeader = character ? `
      <div class="dispatch" style="--station: ${character.color}">
        <span class="dispatch-face" data-face="${teachingChar}" aria-hidden="true"></span>
        <div><small>MISSION ${String(level.id + 1).padStart(2,'0')} / 20</small>
        <strong>${character.name}</strong></div>
      </div>` : '';

    const briefingText = resolvedStory?.briefing || 'Complete the objectives to proceed.';
    const contextText = resolvedStory?.context || '';

    this.body.innerHTML = `
      ${charHeader}
      <div class="mission-story">
        <p>${briefingText}</p>
        ${contextText ? `<p style="margin-top: 15px;">${contextText}</p>` : ''}
      </div>
      <div class="objectives-section">
        <div class="section-title">MISSION OBJECTIVES:</div>
        <div class="objectives-list">
          ${level.objectives.map((obj, index) => `
            <div class="objective-item ${index === 0 ? 'active' : 'pending'}">
              <div class="objective-checkbox"></div>
              <div class="objective-text">${obj.description}</div>
            </div>
          `).join('')}
        </div>
      </div>
      ${level.commandsFocus ? `
        <div class="commands-focus">
          <div class="section-title">COMMANDS TO LEARN:</div>
          <div class="command-keys">
            ${level.commandsFocus.map(cmd => `<span class="command-key">${cmd}</span>`).join('')}
          </div>
        </div>
      ` : ''}
      ${this._buildPriorSkills(level)}
    `;

    this.button.textContent = 'START MISSION [Enter]';
    this.button.style.borderColor = character ? character.color : '#9d4edd';
    this.button.style.color = character ? character.color : '#9d4edd';
    this.button.style.display = '';
    this.onButtonClick = onStart;

    this.show();
  }

  // Build the "prior skills" reminder shown in mission briefings for level 2+
  _buildPriorSkills(level) {
    if (level.id === 0) return '';

    // Collect commands from the previous level (or two, for review levels)
    const prevLevel = typeof LEVELS !== 'undefined'
      ? LEVELS.find(l => l.id === level.id - 1)
      : null;

    if (!prevLevel || !prevLevel.commandsFocus) return '';

    const keys = prevLevel.commandsFocus;

    return `
      <div class="prior-skills-section">
        <div class="prior-skills-label">Also uses from last mission:</div>
        <div class="prior-skills-keys">
          ${keys.map(k => `<span class="prior-skill-key">${k}</span>`).join('')}
        </div>
        <div class="prior-skills-hint">Open SKILL LOG anytime for your full command reference.</div>
      </div>
    `;
  }

  // Both plans protect the passengers. The choice determines the rest of the story.
  showStoryChoice(onChoose) {
    this.title.textContent = 'ONE OPEN CHANNEL';
    this.title.style.color = '#ff6b6b';

    this.onButtonClick = null;
    this.choicePending = true;
    this.disableKeyboard();
    this.button.style.display = 'none';

    this.body.innerHTML = `
      <div class="story-choice">
        <div class="choice-intro">
          <p class="choice-alert">ZERO · DISPATCH</p>
          <p class="choice-message">NEXUS knows the shelter address. We have enough signal for one team. Who gets the radio?</p>
        </div>
        <div class="choice-options">
          <button type="button" class="choice-card" data-choice="robot">
            <div class="story-frame" data-insert="ghost" aria-hidden="true"></div>
            <div class="choice-info">
              <div class="choice-name" style="color: #36edea;">BYTE</div>
              <div class="choice-title">The ghost train</div>
              <div class="choice-desc">Send the prediction toward the harbor. Keep the real train moving.</div>
            </div>
          </button>
          <button type="button" class="choice-card" data-choice="ninja">
            <div class="story-frame" data-insert="stairs" aria-hidden="true"></div>
            <div class="choice-info">
              <div class="choice-name" style="color: #ff80bc;">BLADE</div>
              <div class="choice-title">Under the clock</div>
              <div class="choice-desc">Leave the train. Open the forgotten stairwell and guide everyone out on foot.</div>
            </div>
          </button>
        </div>
        <div class="choice-warning">Your route stays with this save. Both routes teach the same Vim commands.</div>
      </div>
    `;

    // Add click handlers to choice cards
    this.body.querySelectorAll('.choice-card').forEach(card => {
      card.addEventListener('click', () => {
        if (card.disabled || !this.choicePending) return;
        this.body.querySelectorAll('.choice-card').forEach(c => { c.disabled = true; });
        const choice = card.dataset.choice;
        // Visual feedback
        card.classList.add('chosen');
        this.body.querySelectorAll('.choice-card').forEach(c => {
          if (c !== card) c.classList.add('rejected');
        });

        // Delay to show the selection, then trigger callback
        this.choiceTimer = setTimeout(() => {
          this.button.style.display = '';
          this.hide();
          if (onChoose) onChoose(choice);
        }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450);
      });
    });

    this.show();
  }

  // Show generic modal
  showCustom(title, content, buttonText, onButtonClick) {
    this.title.textContent = title;
    this.title.style.color = '#9d4edd';
    this.body.innerHTML = content;
    this.button.textContent = buttonText + ' [Enter]';
    this.button.style.borderColor = '#9d4edd';
    this.button.style.color = '#9d4edd';
    this.button.style.display = '';
    this.onButtonClick = onButtonClick;

    this.show();
  }

  // Show level select/overview modal
  showLevelSelect(levels, completedLevels, currentLevel, onSelectLevel, onClose) {
    this.title.textContent = 'MISSION SELECT';
    this.title.style.color = '#9d4edd';

    // Group levels by act
    const acts = [
      { name: 'ACT 1 · LAST TRAIN', levels: levels.slice(0, 5) },
      { name: 'ACT 2 · DOUBLE FARE', levels: levels.slice(5, 12) },
      { name: 'ACT 3 · ONE CHANNEL', levels: levels.slice(12, 17) },
      { name: 'ACT 4 · LIGHTS STAY ON', levels: levels.slice(17, 20) }
    ];

    // Determine highest unlocked level (completed + 1, or 0)
    const highestUnlocked = completedLevels.length > 0
      ? Math.max(...completedLevels) + 1
      : 0;

    let content = `
      <div class="level-select-container">
        <p class="level-select-info">Select a mission to replay or continue your progress.</p>
        <p class="level-select-progress">Progress: ${completedLevels.length}/${levels.length} missions complete</p>
    `;

    acts.forEach((act, actIndex) => {
      content += `
        <div class="level-act">
          <div class="act-header">${act.name}</div>
          <div class="level-grid">
      `;

      act.levels.forEach((level) => {
        const isCompleted = completedLevels.includes(level.id);
        const isUnlocked = level.id <= highestUnlocked;
        const isCurrent = level.id === currentLevel;
        let statusClass = 'locked';
        let statusIcon = '🔒';

        if (isCompleted) {
          statusClass = 'completed';
          statusIcon = '✓';
        } else if (isUnlocked) {
          statusClass = 'unlocked';
          statusIcon = '▶';
        }

        if (isCurrent) {
          statusClass += ' current';
        }

        content += `
          <div class="mission-cell">
          <button type="button" class="level-card ${statusClass}" data-level-id="${level.id}" ${isUnlocked ? 'data-selectable="true"' : 'disabled'}>
            <div class="level-number">LEVEL ${(level.id + 1).toString().padStart(2, '0')}</div>
            <div class="level-title-small">${level.title.replace('OPERATION: ', '')}</div>
            <div class="level-status">${statusIcon}</div>
            <div class="level-commands">
              ${level.commandsFocus.slice(0, 4).map(cmd => `<span class="cmd-tag">${cmd}</span>`).join('')}
              ${level.commandsFocus.length > 4 ? `<span class="cmd-more">+${level.commandsFocus.length - 4}</span>` : ''}
            </div>
          </button>
          ${isCompleted ? `<button type="button" class="replay-debrief" data-replay="${level.id}" aria-label="Replay chapter ${level.id+1}">Replay chapter</button>` : ''}
          </div>
        `;
      });

      content += `
          </div>
        </div>
      `;
    });

    content += '</div>';
    this.body.innerHTML = content;

    this.body.querySelectorAll('[data-replay]').forEach(button => {
      button.onclick = () => this.onReplay(Number(button.dataset.replay));
    });
    // Add click handlers to selectable level cards
    this.body.querySelectorAll('[data-selectable="true"]').forEach(card => {
      card.addEventListener('click', () => {
        const levelId = parseInt(card.dataset.levelId);
        this.hide();
        if (onSelectLevel) {
          onSelectLevel(levelId);
        }
      });
    });

    this.button.textContent = 'CLOSE [Enter]';
    this.button.style.borderColor = '#9d4edd';
    this.button.style.color = '#9d4edd';
    this.button.style.display = '';
    this.onButtonClick = onClose || (() => {});

    this.show();
  }

  show() {
    this.overlay.classList.remove('hidden');
    this.body.scrollTop = 0;
    document.querySelector('.game-container').inert = true;
    document.getElementById('mobile-vim-controls').inert = true;
    if (this.choicePending) {
      this.body.querySelector('.choice-card').focus({preventScroll:true});
    } else {
      this.enableKeyboard();
      this.button.focus({preventScroll:true});
    }
  }

  hide() {
    clearTimeout(this.choiceTimer);
    this.choicePending = false;
    this.overlay.classList.add('hidden');
    document.querySelector('.game-container').inert = false;
    document.getElementById('mobile-vim-controls').inert = false;
    this.disableKeyboard();
  }

  // Check if modal is currently visible
  isVisible() {
    return this.overlay && !this.overlay.classList.contains('hidden');
  }
}
