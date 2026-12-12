// Game - Main game controller with story integration and branching paths
class Game {
  constructor() {
    this.stateManager = null;
    this.vim = null;
    this.validator = null;
    this.levelManager = null;
    this.hud = null;
    this.modal = null;
    this.storage = null;
    this.telemetry = null;
    // The level after which the story choice is presented (end of Act 2)
    this.CHOICE_AFTER_LEVEL = 11;
  }

  // Initialize game
  init() {

    // Initialize core systems
    this.storage = new Storage();
    this.telemetry = new Telemetry();
    // Expose for local inspection: __vimTelemetry.getSummary()
    if (typeof window !== 'undefined') window.__vimTelemetry = this.telemetry;
    this.stateManager = new StateManager();

    // Initialize vim simulator
    const editorContainer = document.getElementById('vim-editor');
    this.vim = new VimSimulator(editorContainer);

    // Initialize validator and level manager
    this.validator = new MissionValidator(this.stateManager);
    this.levelManager = new LevelManager(this.vim, this.stateManager, this.validator);

    // Initialize UI components
    this.hud = new HUD(this.stateManager);
    this.modal = new Modal();
    this.skillLog = new SkillLog();
    this.debrief = new Debrief.Player();
    this.playing = false;
    this.modal.onReplay = id => this.debrief.play(id, storyManager.getStoryPath());

    // Setup event listeners
    this.setupEventListeners();

    // Start game
    this.startGame();
  }

  // Setup event listeners
  setupEventListeners() {
    // Listen to vim state changes
    this.vim.on('stateChange', (vimState) => {
      this.stateManager.setVimState(vimState);
      this.validator.validate(vimState);
    });

    // Listen to command execution
    this.vim.on('commandExecuted', (command) => {
      this.stateManager.incrementCommands();
      this.hud.addCommand(command);
    });

    // Listen to level completion
    this.stateManager.on('levelComplete', () => {
      this.handleLevelComplete();
    });

    // Listen to objective completion - show character reaction
    this.stateManager.on('objectiveComplete', (objId) => {
      this.showObjectiveReaction(objId);
    });

    document.getElementById('restart-btn').addEventListener('click', () => {
      if (!this.playing || this.vim.isModalOpen()) return;
      this.loadLevel(this.stateManager.getState().currentLevel, true);
    });
    document.getElementById('menu-preview').onclick = () => this.debrief.play(0, null);
    document.addEventListener('visibilitychange', () => this.updateClock());
    document.addEventListener('skillLogChange', () => this.updateClock());
    document.addEventListener('drawerChange', () => this.updateClock());

    // Menu button click - show level select
    const menuBtn = document.getElementById('menu-btn');
    if (menuBtn) {
      menuBtn.addEventListener('click', () => {
        this.showLevelSelect();
      });
    }

    // Home button click - return to main menu
    const homeBtn = document.getElementById('home-btn');
    if (homeBtn) {
      homeBtn.addEventListener('click', () => {
        this.showMainMenu();
      });
    }

  }

  // Show character reaction when objective is completed
  showObjectiveReaction(objId) {
    const level = this.levelManager.getCurrentLevel();
    if (!level) return;

    const objective = level.objectives.find(obj => obj.id === objId);
    if (objective && objective.onComplete) {
      const { character, line } = objective.onComplete;
      const path = storyManager.getStoryPath();
      const hostile = path === 'robot' ? 'blade' : 'byte';
      const speaker = level.id > this.CHOICE_AFTER_LEVEL && path && character === hostile ? 'zero' : character;
      storyManager.showReaction(speaker, line, 3000);
    }
  }

  // Start game - show main menu
  startGame() {
    // Restore story path from saved data
    const saveData = this.storage.load();
    if (saveData && saveData.storyPath) {
      storyManager.setStoryPath(saveData.storyPath);
    }
    this.showMainMenu();
  }

  // Show the main menu
  showMainMenu() {
    this.playing = false;
    this._handlingLevelComplete = false;
    this.updateClock();
    this.vim.blur();
    this.modal.hide();
    storyManager.hideDialogue();
    storyManager.hideReaction();
    this.skillLog.hide();
    this.hideMainMenu();
    const mainMenu = document.getElementById('main-menu');
    const newGameBtn = document.getElementById('menu-new-game');
    const continueBtn = document.getElementById('menu-continue');
    const levelSelectBtn = document.getElementById('menu-level-select');
    const certBtn = document.getElementById('menu-certificate');
    const progressSpan = document.getElementById('menu-progress');

    if (!mainMenu) return;

    // Check for saved progress
    const saveData = this.storage.load();
    const hasProgress = saveData && saveData.levelsCompleted && saveData.levelsCompleted.length > 0;
    const gameComplete = saveData && saveData.gameComplete;

    continueBtn.classList.toggle('hidden', !hasProgress);
    if (hasProgress) {
      this.stateManager.setState({
        levelsCompleted: saveData.levelsCompleted || []
      });
      continueBtn.classList.remove('hidden');
      progressSpan.textContent = `${saveData.levelsCompleted.length}/${LEVELS.length} complete`;
    }

    if (certBtn) {
      if (gameComplete) {
        certBtn.classList.remove('hidden');
      } else {
        certBtn.classList.add('hidden');
      }

      certBtn.onclick = () => {
        this.hideMainMenu();
        this.showCertificateDownload(saveData.storyPath || null, saveData.playerName || '');
      };
    }

    // Show the menu
    mainMenu.classList.remove('hidden');
    document.querySelector('.game-container').inert = true;
    document.getElementById('mobile-vim-controls').inert = true;

    const startFresh = () => {
      this.storage.clear();
      storyManager.setStoryPath(null);
      this.stateManager.setState({ levelsCompleted: [] });
      this.hideMainMenu();
      this.loadLevel(0);
    };
    newGameBtn.onclick = () => {
      if (!hasProgress) return startFresh();
      this.hideMainMenu();
      this.modal.showCustom('START OVER?', `
        <p>Starting over clears your saved missions, story choice and certificate.</p>
        <button id="confirm-new" class="cyber-button">START OVER</button>
      `, 'CANCEL', () => this.showMainMenu());
      document.getElementById('confirm-new').onclick = () => {
        this.modal.hide();
        startFresh();
      };
    };

    continueBtn.onclick = () => {
      if (!hasProgress) return;
      storyManager.setStoryPath(saveData.storyPath);
      this.hideMainMenu();
      if (saveData.pendingDebrief != null) {
        this.debrief.play(saveData.pendingDebrief, saveData.storyPath, () =>
          this.finishTransition(saveData.pendingDebrief));
      } else if (saveData.gameComplete) {
        this.showGameComplete(false);
      } else {
        this.loadLevel(saveData.levelsCompleted.length);
      }
    };

    levelSelectBtn.onclick = () => {
      this.hideMainMenu();
      this.showLevelSelectFromMenu();
    };

    // Keyboard shortcuts
    this.menuKeyHandler = (e) => {
      if (mainMenu.classList.contains('hidden') || this.debrief.dialog.open ||
          e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input')) return;

      if (e.key.toLowerCase() === 'n') {
        newGameBtn.click();
      } else if (e.key.toLowerCase() === 'c' && hasProgress) {
        continueBtn.click();
      } else if (e.key.toLowerCase() === 'l') {
        levelSelectBtn.click();
      }
    };
    document.addEventListener('keydown', this.menuKeyHandler);
  }

  // Show certificate download modal (accessible from main menu)
  showCertificateDownload(storyPath, savedName) {
    const path = storyPath || null;
    const pathLabel = path === 'robot' ? 'Neural Network Path'
                    : path === 'ninja' ? 'Shadow Protocol Path'
                    : 'Operation Blackout';

    this.modal.showCustom(
      'DOWNLOAD YOUR CERTIFICATE',
      `
        <div class="level-complete">
          <p style="color: var(--text-secondary); margin-bottom: 8px;">
            You completed <strong style="color: #9d4edd;">${pathLabel}</strong>.
          </p>
          <p style="color: var(--text-secondary); margin-bottom: 20px; font-size: 12px;">
            Enter your name to personalize your certificate, then download.
          </p>
          <div style="margin-bottom: 12px;">
            <label style="
              display: block;
              font-family: 'JetBrains Mono', monospace;
              font-size: 9px;
              letter-spacing: 2px;
              color: #5a189a;
              margin-bottom: 6px;
              text-transform: uppercase;
            ">Agent name for certificate</label>
            <input id="menu-cert-name-input" type="text" maxlength="40"
              placeholder="Agent Name"

              onkeydown="event.stopPropagation();"
              style="
                font-family: 'JetBrains Mono', monospace;
                font-size: 13px;
                font-weight: bold;
                letter-spacing: 1px;
                padding: 8px 14px;
                background: rgba(10, 0, 20, 0.8);
                border: 1.5px solid #5a189a;
                color: #00d4ff;
                border-radius: 2px;
                width: 220px;
                text-align: center;
                outline: none;
              "
              onfocus="this.style.borderColor='#9d4edd';"
              onblur="this.style.borderColor='#5a189a';"
            >
          </div>
          <button style="
            font-family: 'JetBrains Mono', monospace;
            font-size: 12px;
            font-weight: bold;
            letter-spacing: 1px;
            padding: 10px 22px;
            background: transparent;
            border: 1.5px solid #9d4edd;
            color: #9d4edd;
            cursor: pointer;
            text-transform: uppercase;
            border-radius: 2px;
            transition: all 0.2s;
          "
          onmouseover="this.style.background='rgba(157,78,221,0.15)';this.style.color='#c77dff';this.style.borderColor='#c77dff';"
          onmouseout="this.style.background='transparent';this.style.color='#9d4edd';this.style.borderColor='#9d4edd';"
          onclick="
            const name = document.getElementById('menu-cert-name-input').value;
            (new CertificateGenerator('${path}', name)).generate();
            window.game.saveGame({playerName: name});
          ">
            ⬇ DOWNLOAD CERTIFICATE [PDF]
          </button>
          <p style="margin-top: 8px; font-size: 10px; color: #5a189a; font-family: 'JetBrains Mono', monospace;">
            3-page cyberpunk reference — all commands &amp; story
          </p>
        </div>
      `,
      'CLOSE',
      () => { this.showMainMenu(); }
    );
    document.getElementById('menu-cert-name-input').value = savedName;
  }

  // Hide main menu
  hideMainMenu() {
    const mainMenu = document.getElementById('main-menu');
    if (mainMenu) {
      mainMenu.classList.add('hidden');
      document.querySelector('.game-container').inert = false;
      document.getElementById('mobile-vim-controls').inert = false;
    }
    if (this.menuKeyHandler) {
      document.removeEventListener('keydown', this.menuKeyHandler);
      this.menuKeyHandler = null;
    }
  }

  // Show level select from main menu
  showLevelSelectFromMenu() {
    const saveData = this.storage.load();
    const completedLevels = saveData?.levelsCompleted || [];

    this.stateManager.setState({
      levelsCompleted: completedLevels
    });

    this.modal.showLevelSelect(
      LEVELS,
      completedLevels,
      -1,
      (levelId) => this.loadLevel(levelId),
      () => {
        this.showMainMenu();
      }
    );
  }

  updateClock() {
    if (this.playing && !document.hidden && !this.vim.isModalOpen()) {
      this.stateManager.startTimer();
      this.hud.startTimer();
    } else {
      this.stateManager.pauseTimer();
      this.hud.stopTimer();
    }
  }

  // Show level select modal
  showLevelSelect() {
    if (!this.playing || this.vim.isModalOpen()) return;
    this.vim.blur();
    this.playing = false;
    this.updateClock();

    const state = this.stateManager.getState();
    const completedLevels = state.levelsCompleted || [];
    const currentLevel = state.currentLevel || 0;

    this.modal.showLevelSelect(
      LEVELS,
      completedLevels,
      currentLevel,
      (levelId) => this.loadLevel(levelId),
      () => this.focusVim()
    );
  }

  // Get the resolved story for a level (applies path-specific overrides)
  getResolvedStory(level) {
    return storyManager.resolveLevelStory(level);
  }

  // Load a level with story integration
  loadLevel(levelNum, retry = false) {
    if (levelNum > this.CHOICE_AFTER_LEVEL && !storyManager.getStoryPath()) {
      this.showStoryChoice(levelNum);
      return;
    }
    this.playing = false;
    this.updateClock();
    this.vim.blur();
    this.skillLog.hide();
    storyManager.hideReaction();
    this._handlingLevelComplete = false;
    if (!this.levelManager.loadLevel(levelNum)) return;
    const level = this.levelManager.getCurrentLevel();
    const story = this.getResolvedStory(level);
    this.telemetry.recordLevelStart(level.id);
    this.hud.updateLevel(level);
    this.skillLog.update(Math.max(level.id, ...this.stateManager.getState().levelsCompleted));
    if (retry) { this.focusVim(); return; }
    if (story?.preDialog?.length) {
      storyManager.showDialogue(story.preDialog, () => this.showMissionBriefing(level));
    } else this.showMissionBriefing(level);
  }

  // Show mission briefing modal
  showMissionBriefing(level) {
    this.vim.blur();
    const resolvedStory = this.getResolvedStory(level);

    this.modal.showMissionBriefing(level, resolvedStory, () => this.focusVim());
  }

  focusVim() {
    this.playing = true;
    this.vim.focus();
    this.updateClock();
  }

  // Handle level completion with story
  handleLevelComplete() {
    if (this._handlingLevelComplete) return;
    this._handlingLevelComplete = true;
    this.playing = false;
    this.vim.blur();
    this.updateClock();
    const level = this.levelManager.getCurrentLevel();
    const { totalCommands: commands } = this.stateManager.getState().playerStats;
    const par = level.par;
    const stats = {
      commands, par, time: this.stateManager.getElapsedTime(),
      efficiency: commands <= par ? 100 : Math.round(100 * par / commands)
    };
    this.stateManager.completeLevel();
    this.telemetry.recordLevelComplete(level.id);
    this.saveGame({pendingDebrief: level.id});
    this.modal.showLevelComplete(level, stats, this.getResolvedStory(level), () => {
      this.debrief.play(level.id, storyManager.getStoryPath(), () => this.finishTransition(level.id));
    });
  }

  finishTransition(id) {
    this._handlingLevelComplete = false;
    this.saveGame({ pendingDebrief: null });
    const story = this.getResolvedStory(LEVELS[id]);
    const proceed = () => {
      if (id === LEVELS.length - 1) this.showGameComplete();
      else this.loadLevel(id+1);
    };
    if (story?.postDialog?.length) storyManager.showDialogue(story.postDialog, proceed);
    else proceed();
  }

  // Show the story path choice (Robot vs Ninja)
  showStoryChoice(nextLevel) {
    this.vim.blur();

    this.modal.showStoryChoice((choice) => {
      storyManager.setStoryPath(choice);
      this.saveGame();

      // Show confirmation dialogue based on choice
      const confirmDialogue = choice === 'robot'
        ? [
            { character: 'byte', lines: [
              "Thank you for trusting me. My analysis was correct.",
              "BLADE has been feeding NEXUS our coordinates. I have proof.",
              "Together, we will stop the traitor and complete the mission."
            ], image: 'images/robot_happy.jpg' },
            { character: 'zero', lines: [
              "The choice is made. BLADE is now our primary target.",
              "Stay alert. A cornered ninja is the most dangerous kind."
            ]}
          ]
        : [
            { character: 'blade', lines: [
              "You chose wisely. The machine cannot be trusted.",
              "I found NEXUS code woven into BYTE's core processes.",
              "We must shut it down before it compromises everything."
            ], image: 'images/ninja.jpg' },
            { character: 'zero', lines: [
              "So be it. BYTE is compromised. We treat it as hostile.",
              "Be careful. A corrupted AI has access to all our systems."
            ]}
          ];

      storyManager.showDialogue(confirmDialogue, () => {
        this.loadLevel(nextLevel);
      });
    });
  }

  // Show game complete screen with path-specific ending
  showGameComplete(firstVisit = true) {
    this.vim.blur();
    const path = storyManager.getStoryPath();

    // Persist completion so the main menu can offer cert download
    if (firstVisit) this.telemetry.recordGameComplete();
    this.saveGame({ gameComplete: true });

    let endingImage = '';
    let endingMessage = '';
    let endingQuote = '';

    if (path === 'robot') {
      endingImage = '<div class="story-image ending-image"><img src="images/robot_defeats_ninja.jpg" alt="BYTE triumphs"></div>';
      endingMessage = `
        <p>BYTE's loyalty proved true. With the ninja traitor defeated,
        NEXUS surveillance is permanently disabled.</p>
        <p>BLADE's betrayal is exposed, and the shadow operative vanishes into the dark web.</p>
        <p style="margin-top: 20px; color: #00d4ff;">BYTE stands as the crew's most trusted ally.</p>
      `;
      endingQuote = `
        <div class="celebration-quote" style="border-color: #00d4ff; margin-top: 20px;">
          <span class="quote-char" style="color: #00d4ff;">BYTE:</span>
          <span class="quote-text">"Probability of mission success was always high with you on the team. Final calculation: we won."</span>
        </div>
      `;
    } else if (path === 'ninja') {
      endingImage = '<div class="story-image ending-image"><img src="images/ninja_defeats_robot.jpg" alt="BLADE triumphs"></div>';
      endingMessage = `
        <p>BLADE's instincts were right. The corrupted AI is destroyed,
        and NEXUS loses its most dangerous weapon.</p>
        <p>BYTE's circuits are wiped clean, its NEXUS programming erased forever.</p>
        <p style="margin-top: 20px; color: #ff1493;">BLADE bows in respect. The shadow has won.</p>
      `;
      endingQuote = `
        <div class="celebration-quote" style="border-color: #ff1493; margin-top: 20px;">
          <span class="quote-char" style="color: #ff1493;">BLADE:</span>
          <span class="quote-text">"The mission is complete. No traces. No loose ends. You fought well."</span>
        </div>
      `;
    } else {
      endingMessage = `
        <p>You have completed Operation Blackout.</p>
        <p>NEXUS surveillance network is permanently disabled.</p>
        <p>Millions of citizens now have their privacy restored.</p>
        <p style="margin-top: 20px; color: #9d4edd;">You are now a legend among hackers.</p>
      `;
      endingQuote = `
        <div class="celebration-quote" style="border-color: #9d4edd; margin-top: 20px;">
          <span class="quote-char" style="color: #9d4edd;">THE CREW:</span>
          <span class="quote-text">"Welcome to the hall of fame, Agent. Until next time..."</span>
        </div>
      `;
    }

    this.modal.showCustom(
      'OPERATION BLACKOUT: COMPLETE',
      `
        <div class="level-complete">
          <h2 class="success-text">CONGRATULATIONS, AGENT</h2>
          ${endingImage}
          <div class="level-complete-message">
            ${endingMessage}
          </div>
          ${endingQuote}
          <div style="margin-top: 24px; text-align: center;">
            <div style="margin-bottom: 12px;">
              <label style="
                display: block;
                font-family: 'JetBrains Mono', monospace;
                font-size: 9px;
                letter-spacing: 2px;
                color: #5a189a;
                margin-bottom: 6px;
                text-transform: uppercase;
              ">Enter your name for the certificate</label>
              <input id="cert-name-input" type="text" maxlength="40" placeholder="Agent Name"
                onkeydown="event.stopPropagation();"
                style="
                  font-family: 'JetBrains Mono', monospace;
                  font-size: 13px;
                  font-weight: bold;
                  letter-spacing: 1px;
                  padding: 8px 14px;
                  background: rgba(10, 0, 20, 0.8);
                  border: 1.5px solid #5a189a;
                  color: #00d4ff;
                  border-radius: 2px;
                  width: 220px;
                  text-align: center;
                  outline: none;
                "
                onfocus="this.style.borderColor='#9d4edd';"
                onblur="this.style.borderColor='#5a189a';"
              >
            </div>
            <button id="cert-download-btn" style="
              font-family: 'JetBrains Mono', monospace;
              font-size: 12px;
              font-weight: bold;
              letter-spacing: 1px;
              padding: 10px 22px;
              background: transparent;
              border: 1.5px solid #9d4edd;
              color: #9d4edd;
              cursor: pointer;
              text-transform: uppercase;
              border-radius: 2px;
              transition: all 0.2s;
            "
            onmouseover="this.style.background='rgba(157,78,221,0.15)';this.style.color='#c77dff';this.style.borderColor='#c77dff';"
            onmouseout="this.style.background='transparent';this.style.color='#9d4edd';this.style.borderColor='#9d4edd';"
            onclick="
              const name = document.getElementById('cert-name-input').value;
              (new CertificateGenerator('${path}', name)).generate();
              window.game.saveGame({playerName: name});
            ">
              ⬇ DOWNLOAD CERTIFICATE [PDF]
            </button>
            <p style="margin-top: 8px; font-size: 10px; color: #5a189a; font-family: 'JetBrains Mono', monospace;">
              3-page cyberpunk reference — all commands &amp; story
            </p>
          </div>
        </div>
      `,
      'RETURN HOME',
      () => this.showMainMenu()
    );
    document.getElementById('cert-name-input').value = this.storage.load()?.playerName || '';
  }

  // Save game (includes story path)
  saveGame(extra = {}) {
    const state = this.stateManager.getState();

    const saveData = {
      playerName: this.storage.load()?.playerName || '',
      gameComplete: state.levelsCompleted.length === LEVELS.length,
      currentLevel: state.currentLevel,
      levelsCompleted: state.levelsCompleted,
      playerStats: state.playerStats,
      storyPath: storyManager.getStoryPath(),
      ...extra
    };

    this.storage.save(saveData);
  }

  // Load game
  loadGame() {
    const saveData = this.storage.load();

    if (saveData) {
      this.stateManager.setState({
        currentLevel: saveData.currentLevel,
        levelsCompleted: saveData.levelsCompleted,
        playerStats: saveData.playerStats
      });

      if (saveData.storyPath) {
        storyManager.setStoryPath(saveData.storyPath);
      }

      return true;
    }

    return false;
  }
}
