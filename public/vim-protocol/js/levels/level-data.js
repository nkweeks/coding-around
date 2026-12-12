// Level Data - All 20 level definitions with branching story content
// Operation Blackout - A vim learning adventure
// After chapter 12 the operator chooses the ghost train or the clock stairs.

const LEVELS = [
  // ============================================
  // ACT 1: INITIATION (Levels 1-5)
  // Both BYTE and BLADE are allies. No branching yet.
  // ============================================

  // LEVEL 1: Basic Navigation - h, j, k, l
  {
    id: 0,
    navigation: true,
    title: "OPERATION: FIRST CONTACT",
    difficulty: "beginner",
    commandsFocus: ['h', 'j', 'k', 'l'],
    par: 12,
    story: {
      character: "byte",
      briefing: "Seventeen passengers need a private radio link. Find the train’s channel in the station log.",
      context: "Use j to move down and k to move up. Use h and l to move one character left and right.",
    },
    initialBuffer: [
      "// LAST_TRAIN_RADIO.log",
      ">> 17 passengers / signal lost",
      ">> Navigate to the TARGET marker below",
      ">> [TARGET] Train radio",
      ">> Use j to descend, k to ascend",
      ">> Lateral movement: h (left) l (right)",
      ">> [CHECKPOINT] Signal restored",
      ">> Return to base confirmed",
      "Operator status: CONNECTING"
    ],
    objectives: [
      {
        id: "nav_down",
        description: "Press 'j' twice to move down to line 3",
        hint: "The 'j' key moves your cursor down one line. Press it twice!",
        teachingPoint: "j moves DOWN because j has a descender that points down",
        validator: s => s.command.endsWith('j') && s.cursor.line === 2,
        onComplete: { character: 'byte', line: "There. A signal on line three." }
      },
      {
        id: "nav_to_target",
        description: "Navigate down to the [TARGET] line (line 4)",
        hint: "Keep pressing j to move down to line 4.",
        validator: s => s.cursor.line === 3,
        onComplete: { character: 'zero', line: "Keep going. Listen for the train." }
      },
      {
        id: "nav_checkpoint",
        description: "Continue to the [CHECKPOINT] on line 7",
        hint: "Press j three more times to reach the checkpoint.",
        validator: s => s.cursor.line === 6,
        onComplete: { character: 'blade', line: "That’s our checkpoint." }
      },
      {
        id: "nav_up",
        description: "Use 'k' to move back UP to line 5",
        hint: "The 'k' key moves your cursor up. Press it twice.",
        teachingPoint: "k KICKS the cursor UP",
        validator: s => s.command.endsWith('k') && s.cursor.line === 4,
        onComplete: { character: 'shell', line: "We can hear you now." }
      }
    ]
  },

  // LEVEL 2: Word Navigation
  {
    id: 1,
    navigation: true,
    title: "OPERATION: WORD RUNNER",
    difficulty: "beginner",
    commandsFocus: ['w', 'b', 'e'],
    par: 20,
    story: {
      character: "blade",
      briefing: "Someone sent an evacuation order on our channel. Find the sender and the breach warning.",
      context: "Move to the next word with w, go back with b and land on a word’s last character with e.",
    },
    initialBuffer: [
      "// INTERCEPTED_TRANSMISSION.txt",
      "Agent codename: SHADOW reporting in",
      "Priority keywords: ACCESS BREACH NEXUS",
      "Target identified: SURVEILLANCE node active",
      "Warning: System MONITOR detected intrusion",
      "Recommendation: EVACUATE all riders now",
      "Origin: old station / three years ago"
    ],
    objectives: [
      {
        id: "word_forward",
        description: "Use 'w' to jump forward to 'codename' on line 2",
        hint: "Press w to jump word by word. Stop when cursor is on 'codename'.",
        validator: s => s.command.endsWith('w') && s.at(1, 'codename'),
        onComplete: { character: 'blade', line: "Target acquired. Continue." }
      },
      {
        id: "word_to_shadow",
        description: "Continue with 'w' to reach 'SHADOW'",
        hint: "Keep pressing w to jump through words until you land on SHADOW.",
        validator: s => s.command.endsWith('w') && s.at(1, 'SHADOW')
      },
      {
        id: "word_to_nexus",
        description: "Jump forward to find 'NEXUS' on line 3",
        hint: "Keep pressing w. Cross lines to find NEXUS.",
        validator: s => s.at(2, 'NEXUS'),
        onComplete: { character: 'zero', line: "NEXUS. Keep reading." }
      },
      {
        id: "word_backward",
        description: "Use 'b' to jump BACKWARD to 'BREACH'",
        hint: "Press b to move back word by word until you reach BREACH.",
        validator: s => s.command.endsWith('b') && s.at(2, 'BREACH'),
        onComplete: { character: 'byte', line: "There’s the warning." }
      }
    ]
  },

  // LEVEL 3: Line Navigation
  {
    id: 2,
    navigation: true,
    title: "OPERATION: LINE HOPPER",
    difficulty: "beginner",
    commandsFocus: ['0', '$', '^', 'gg', 'G'],
    par: 7,
    story: {
      character: "shell",
      briefing: "Blade’s old warning turned up in tonight’s traffic. Check the station archive from top to bottom.",
      context: "Use gg and G for the first and last lines. Use 0 and $ for the edges of a line.",
    },
    initialBuffer: [
      "[NEXUS_DATABASE_SCAN]",
      ">>START_MARKER<< Begin scan here",
      "Record_001: [ENCRYPTED] user_data_block",
      "Record_002: [CLEARTEXT] public_access_ok",
      "Record_003: [FLAGGED] old_station_log",
      "Record_004: [ENCRYPTED] financial_records",
      "Record_005: [CRITICAL] admin_credentials",
      ">>END_MARKER<< Scan complete"
    ],
    initialCursor: { line: 4, col: 10 },
    objectives: [
      {
        id: "goto_top",
        description: "Use 'gg' to jump to the FIRST line",
        hint: "Press g twice (gg) to jump to the top of the file.",
        teachingPoint: "gg = 'go go' to the top!",
        validator: s => s.command === 'gg' && s.cursor.line === 0,
        onComplete: { character: 'byte', line: "Start of the archive." }
      },
      {
        id: "goto_bottom",
        description: "Use 'G' (shift+g) to jump to the LAST line",
        hint: "Press Shift+G to jump to the bottom of the file.",
        validator: s => s.command === 'G' && s.cursor.line === 7,
        onComplete: { character: 'shell', line: "Top to bottom in two keystrokes. That's efficiency." }
      },
      {
        id: "line_end",
        description: "Press '$' to jump to the END of this line",
        hint: "Press $ (shift+4) to jump to the last character of the current line.",
        validator: s => s.command === '$' && s.cursor.line === 7 && s.cursor.col === s.text[7].length - 1,
        onComplete: { character: 'blade', line: "End of line. Clean strike." }
      },
      {
        id: "line_start",
        description: "Press '0' to jump back to the START of the line",
        hint: "Press 0 (zero) to jump to column 1 - the very start.",
        validator: s => s.command === '0' && s.cursor.line === 7 && s.cursor.col === 0,
        onComplete: { character: 'zero', line: "0 for zero - the origin point." }
      },
      {
        id: "goto_line_5",
        description: "Use '5G' to jump directly to line 5",
        hint: "Press 5 then G to jump to line 5 specifically.",
        teachingPoint: "Number + G = jump to that line number",
        validator: s => s.command === '5G' && s.cursor.line === 4,
        onComplete: { character: 'byte', line: "That’s the flagged record." }
      }
    ]
  },

  // LEVEL 4: Character Search
  {
    id: 3,
    navigation: true,
    title: "OPERATION: TARGET LOCK",
    difficulty: "beginner",
    commandsFocus: ['f', 'F', 't', 'T'],
    par: 12,
    story: {
      character: "blade",
      briefing: "The crew needs the gate override. Look for the markers around the station’s access check.",
      context: "Type f and a character to land on its next occurrence on this line. Capital F searches backward.",
    },
    initialBuffer: [
      "// NEXUS_AUTH_MODULE.js",
      "function authenticate(user, pass) {",
      "  const hash = encrypt(pass, 'SALT_KEY');",
      "  return verify(user, hash) && log(user);",
      "}",
      "const SECRET = 'NEXUS_OVERRIDE_2024';",
      "export { authenticate, SECRET };"
    ],
    objectives: [
      {
        id: "find_paren",
        description: "On line 2, use 'f(' to find the opening parenthesis",
        hint: "Go to line 2, then press f followed by ( to jump to it.",
        teachingPoint: "f = Find character forward on current line",
        validator: s => s.command === 'f(' && s.at(1, '(')
      },
      {
        id: "find_brace",
        description: "Use 'f{' to find the opening brace",
        hint: "Press f then { to jump to the brace.",
        validator: s => s.command === 'f{' && s.at(1, '{'),
        onComplete: { character: 'blade', line: "Brace located. Entry point found." }
      },
      {
        id: "find_quote",
        description: "On line 3, use f' to find the FIRST single quote",
        hint: "Move to line 3. If you land past the first quote, press 0 to go to line start first, then press f then '.",
        validator: s => s.command === "f'" && s.at(2, "'")
      },
      {
        id: "find_secret",
        description: "On line 6, use fS to find the 'S' in SECRET",
        hint: "Go to line 6, press 0, then fS to find the first S.",
        validator: s => s.command === 'fS' && s.at(5, 'SECRET'),
        onComplete: { character: 'zero', line: "There’s the override." }
      }
    ]
  },

  // LEVEL 5: Join the Crew
  {
    id: 4,
    navigation: true,
    title: "OPERATION: ACCESS GRANTED",
    difficulty: "beginner",
    commandsFocus: ['h', 'j', 'k', 'l', 'w', 'b', '0', '$', 'gg', 'G', 'f'],
    par: 10,
    story: {
      character: "byte",
      briefing: "Zero runs the relief network. Pass both of Zero’s checkpoints to open the lost-and-found records.",
      context: "Combine line jumps and character searches. Start at the top, then head for Alpha.",
    },
    initialBuffer: [
      "╔════════════════════════════════════╗",
      "║   CREW INITIATION PROTOCOL v3.1   ║",
      "╠════════════════════════════════════╣",
      "║ Agent Status: [PENDING]           ║",
      "║ Navigate to: [CHECKPOINT_ALPHA]   ║",
      "║ Then find:   [CHECKPOINT_BETA]    ║",
      "║ Finally:     [ACCESS_GRANTED]     ║",
      "╠════════════════════════════════════╣",
      "║ >> CHECKPOINT_ALPHA << marker     ║",
      "║ >> CHECKPOINT_BETA << marker      ║",
      "║ >> ACCESS_GRANTED << DESTINATION  ║",
      "╚════════════════════════════════════╝"
    ],
    initialCursor: { line: 5, col: 15 },
    objectives: [
      {
        id: "init_start",
        description: "Use 'gg' to jump to the TOP of the file",
        hint: "You're currently in the middle. Press gg (g twice) to jump to line 1.",
        validator: s => s.command === 'gg' && s.cursor.line === 0
      },
      {
        id: "checkpoint_alpha",
        description: "Navigate to CHECKPOINT_ALPHA on line 9",
        hint: "Use j to move down or 9G to jump directly to line 9.",
        validator: s => s.cursor.line === 8,
        onComplete: { character: 'byte', line: "Alpha. One more gate." }
      },
      {
        id: "find_alpha_bracket",
        description: "Use 'f<' to find the marker bracket",
        hint: "Press f then < to find the angle bracket.",
        validator: s => s.command === 'f<' && s.at(8, '<<')
      },
      {
        id: "checkpoint_beta",
        description: "Move down to CHECKPOINT_BETA (line 10)",
        hint: "Press j to move down one line.",
        validator: s => s.cursor.line === 9,
        onComplete: { character: 'shell', line: "Beta checkpoint. Almost there." }
      },
      {
        id: "final_destination",
        description: "Reach ACCESS_GRANTED on line 11",
        hint: "Press j one more time to reach the final line.",
        validator: s => s.cursor.line === 10,
        onComplete: { character: 'zero', line: "Access granted. You're one of us now." }
      }
    ]
  },

  // ============================================
  // ACT 2: INFILTRATION (Levels 6-12)
  // Tensions build between BYTE and BLADE
  // ============================================

  // LEVEL 6: Delete Operations
  {
    id: 5,
    title: "OPERATION: DELETE PROTOCOL",
    difficulty: "intermediate",
    commandsFocus: ['x', 'D', 'dd', 'dw'],
    par: 10,
    story: {
      character: "blade",
      briefing: "The lost-and-found system is tracking every rider. Strip the extra markers out of this copy.",
      context: "Use x for a character, D through the end of a line, dd for a line and dw to the next word.",
    },
    initialBuffer: [
      "NEXUS_SURVEILLANCE v2.0",
      "TRACK = trZue; // remove this",
      "LOG = true;",
      "DELETE_THIS_LINE",
      "ENCRYPT = 'AES-256';",
      "function spy() { return; }",
      "export { ENCRYPT };"
    ],
    initialCursor: { line: 1, col: 10 },
    objectives: [
      {
        id: "delete_char",
        description: "Press 'x' to delete the rogue 'Z' under the cursor",
        hint: "Your cursor is on the 'Z' in 'trZue'. Press x once to delete it and fix the typo.",
        teachingPoint: "x = delete the single character under the cursor",
        validator: s => s.command === 'x' && s.text[1] === 'TRACK = true; // remove this',
        onComplete: { character: 'blade', line: "One character removed. Silent and clean." }
      },
      {
        id: "delete_to_end",
        description: "Find the first slash with f/ and delete to the end with D",
        hint: "Press f then / to jump to the slash, then press Shift+D to delete everything from there to the end.",
        teachingPoint: "D = delete from cursor to end of line",
        validator: s => s.command === 'D' && s.text[1]?.trimEnd() === 'TRACK = true;',
        onComplete: { character: 'blade', line: "Swept clean from slash to end. Efficient." }
      },
      {
        id: "delete_line",
        description: "Navigate to the DELETE_THIS_LINE and use 'dd' to delete it",
        hint: "Use j to move down to the line that says DELETE_THIS_LINE, then press dd to delete the whole line.",
        teachingPoint: "dd = delete the entire current line",
        validator: s => s.command === 'dd' && s.matches(['NEXUS_SURVEILLANCE v2.0', 'TRACK = true;', s.initial[2], ...s.initial.slice(4)]),
        onComplete: { character: 'blade', line: "Entire line eliminated. No trace remains." }
      },
      {
        id: "delete_word",
        description: "Navigate to the word 'spy' and use 'dw' to delete it",
        hint: "Use 5G after the deletion. Press w to reach the s in spy, then dw.",
        teachingPoint: "dw = delete from cursor to start of next word",
        validator: s => s.command === 'dw' && s.matches([s.initial[0], 'TRACK = true;', s.initial[2], s.initial[4], 'function () { return; }', s.initial[6]])
      }
    ]
  },

  // LEVEL 7: Insert Mode
  {
    id: 6,
    title: "OPERATION: INSERT AGENT",
    difficulty: "intermediate",
    commandsFocus: ['i', 'I', 'a', 'A', 'o', 'O'],
    par: 10,
    story: {
      character: "shell",
      briefing: "Make room for an unlisted service in the timetable. Try the edit on a spare configuration first.",
      context: "Enter Insert mode with i. Open a line below with o or append with A. Escape returns to Normal.",
    },
    initialBuffer: [
      "// TRAIN_TIMETABLE_CONFIG.json",
      "{",
      "  \"server\": \"nexus.corp\",",
      "  \"port\": 443,",
      "  \"secure\": true",
      "}"
    ],
    objectives: [
      {
        id: "insert_mode",
        description: "Press 'i' to enter INSERT mode",
        hint: "Press i to switch from NORMAL mode to INSERT mode.",
        validator: s => s.command === 'i' && s.mode === 'INSERT',
        onComplete: { character: 'byte', line: "Insert mode. You can type here." }
      },
      {
        id: "exit_insert",
        description: "Press 'Escape' to return to NORMAL mode",
        hint: "Press the Escape key to exit INSERT mode.",
        validator: s => s.escaped('i')
      },
      {
        id: "open_below",
        description: "Use 'o' to open a new line below line 4",
        hint: "Move to line 4, then press o to open a new line below and enter INSERT mode.",
        validator: s => s.command === 'o' && s.mode === 'INSERT' && s.lineCount === 7 && s.cursor.line === 4,
        onComplete: { character: 'byte', line: "Room for one unlisted train." }
      },
      {
        id: "exit_insert_2",
        description: "Press 'Escape' to return to NORMAL mode",
        hint: "Press Escape to exit INSERT mode before the next command.",
        validator: s => s.escaped('o') && s.lineCount === 7
      },
      {
        id: "append_end",
        description: "Use 'A' to append at the end of line 3",
        hint: "Move to line 3 (the server line), press Shift+A to jump to line end and enter INSERT mode.",
        validator: s => s.command === 'A' && s.mode === 'INSERT' && s.cursor.line === 2 && s.cursor.col === s.text[2].length,
        onComplete: { character: 'shell', line: "A for Append at end. Efficient." }
      },
      {
        id: "finish_append",
        description: "Press Escape to finish appending in Normal mode",
        hint: "Escape completes your edit. You can also use Ctrl-[.",
        validator: s => s.escaped('A') && s.lineCount === 7
      }
    ]
  },

  // LEVEL 8: Change Operations
  {
    id: 7,
    title: "OPERATION: CHANGE ORDERS",
    difficulty: "intermediate",
    commandsFocus: ['cw', 'cc', 'c$', 'C', 'r', 's'],
    par: 12,
    story: {
      character: "byte",
      briefing: "A standing order still targets civilians. Rewrite it so the train can leave the platform.",
      context: "Change a word with cw or a line with cc. Use r followed by one letter for a single replacement.",
    },
    initialBuffer: [
      "// NEXUS_DIRECTIVES.txt",
      "TARGET: Civilian surveillance",
      "PRIORITY: Maximum effort",
      "LOCATION: Last train",
      "STATUS: Active monitoring",
      "ORDERS: Continue all operations"
    ],
    objectives: [
      {
        id: "change_word",
        description: "On line 2, change 'Civilian' to something else using 'cw'",
        hint: "Navigate to 'Civilian', press cw, type new word, press Escape.",
        validator: s => s.escaped('cw') && s.changed(1, 'Civilian'),
        onComplete: { character: 'zero', line: "Target redirected." }
      },
      {
        id: "change_line",
        description: "Use 'cc' to replace line 3, type new text and press Escape",
        hint: "Move to line 3, press cc, type a replacement and press Escape.",
        validator: s => s.escaped('cc') && s.text[2]?.trim() && s.text[2] !== s.initial[2] && s.changed(1, 'Civilian')
      },
      {
        id: "replace_char",
        description: "On line 5, use 'r' to replace the 'A' in 'Active' with another letter",
        hint: "Try 5G then 2fA. The first A is in STATUS. Press r and a different letter.",
        validator: s => s.command.startsWith('r') && /^STATUS: [a-zB-Z]ctive monitoring$/.test(s.text[4]) && s.changed(1, 'Civilian') && s.text[2]?.trim() && s.text[2] !== s.initial[2] && s.untouchedExcept(1, 2, 4),
        onComplete: { character: 'blade', line: "One character changed. Whole meaning altered." }
      }
    ]
  },

  // LEVEL 9: Copy and Paste
  {
    id: 8,
    title: "OPERATION: COPY THAT",
    difficulty: "intermediate",
    commandsFocus: ['yy', 'yw', 'y$', 'p', 'P'],
    par: 10,
    story: {
      character: "blade",
      briefing: "Shell needs the same pass we have. Leave the original in place and put a copy by the second console.",
      context: "Use yy to copy the current line. Move to the destination and press p to put it below.",
    },
    initialBuffer: [
      "// AUTH_TOKENS.conf",
      "admin_token=NEXUS_ADM_7x9Kp2",
      "user_token=NEXUS_USR_3mNq8w",
      "api_key=NEXUS_API_5bHt4v",
      "",
      "// PASTE COPIES BELOW",
      ""
    ],
    objectives: [
      {
        id: "navigate_to_token",
        description: "Navigate to line 2 (the admin_token line)",
        hint: "Press j to move down to line 2 where the admin token is.",
        validator: s => s.cursor.line === 1,
        onComplete: { character: 'byte', line: "Token line located. Now yank it with yy!" }
      },
      {
        id: "paste_token",
        description: "Yank line 2 with 'yy', then go to line 7 and paste with 'p'",
        hint: "Press yy to copy this line, then navigate to line 7 and press p to paste.",
        validator: s => s.command === 'p' && s.commandHistory.some(c => c.action === 'yy') && s.matches([...s.initial, s.initial[1]]),
        onComplete: { character: 'byte', line: "A pass for each console." }
      }
    ]
  },

  // LEVEL 10: Rescue Mission - Tensions emerge
  {
    id: 9,
    title: "OPERATION: RESCUE OP",
    difficulty: "intermediate",
    commandsFocus: ['u', 'dd', 'p', 'yy'],
    par: 10,
    story: {
      character: "byte",
      briefing: "Two trains are reporting Blade’s badge. Remove the live location, device ID and ping. Save the backup.",
      context: "Use dd on each tracked line. After a cut the following line moves up.",
    },
    initialBuffer: [
      "// BLADE_LOCATION_LOG.dat",
      "[TRACKED] 41.8781° N, 87.6298° W",
      "[TRACKED] BLADE_DEVICE_ID: BL-7749",
      "[BACKUP] Safe coordinates: ENCRYPTED",
      "[TRACKED] Last ping: 2 minutes ago",
      "// DELETE ALL [TRACKED] LINES",
      "// KEEP THE [BACKUP] LINE"
    ],
    objectives: [
      {
        id: "delete_track1",
        description: "Delete the first [TRACKED] line (line 2) with 'dd'",
        hint: "Move to line 2, press dd to delete it.",
        validator: s => s.command === 'dd' && s.removed(1),
        onComplete: { character: 'shell', line: "First trace eliminated." }
      },
      {
        id: "delete_track2",
        description: "Delete the DEVICE_ID line",
        hint: "Find the DEVICE_ID line and delete it with dd.",
        validator: s => s.removed(1, 2)
      },
      {
        id: "delete_track3",
        description: "Delete the 'Last ping' tracking line",
        hint: "Find and delete the last tracking line.",
        validator: s => s.removed(1, 2, 4),
        onComplete: { character: 'zero', line: "All traces deleted. But keep your eyes open." }
      }
    ]
  },

  // LEVEL 11: Undo Mastery - Sabotage discovered
  {
    id: 10,
    title: "OPERATION: TIME WARP",
    difficulty: "intermediate",
    commandsFocus: ['u', 'Ctrl-r'],
    par: 5,
    story: {
      character: "shell",
      briefing: "Zero’s name vanished from the roster. Rehearse the deletion on a copy, then leave Zero on the list.",
      context: "Use u to undo, Ctrl-r to redo and u once more to put the line back.",
    },
    initialBuffer: [
      "// CREW_MANIFEST.txt",
      "ZERO - Status: Active",
      "BYTE - Status: Active",
      "SHELL - Status: Active",
      "BLADE - Status: Active",
      "// DO NOT MODIFY ABOVE"
    ],
    objectives: [
      {
        id: "make_mistake",
        description: "Delete line 2 with 'dd' (we'll undo this)",
        hint: "Go to line 2 and press dd to delete it.",
        validator: s => s.command === 'dd' && s.removed(1),
        onComplete: { character: 'blade', line: "There goes Zero. Bring the line back." }
      },
      {
        id: "undo_mistake",
        description: "Press 'u' to undo and restore the line",
        hint: "Press u to undo the last action.",
        validator: s => s.command === 'u' && s.matches(s.initial),
        onComplete: { character: 'byte', line: "Zero’s back. Now replay the cut." }
      },
      {
        id: "redo_mistake",
        description: "Press Ctrl-r to redo the deletion",
        hint: "Hold Control and press r. On a Mac use Control, not Command.",
        validator: s => s.command === '<C-r>' && s.removed(1)
      },
      {
        id: "restore_roster",
        description: "Use u once more to restore ZERO to the roster",
        hint: "Undo the deletion again so everyone is accounted for.",
        validator: s => s.command === 'u' && s.matches(s.initial)
      }
    ]
  },

  // LEVEL 12: Visual Mode - Evidence gathering, then THE CHOICE
  {
    id: 11,
    title: "OPERATION: VISUAL RECON",
    difficulty: "intermediate",
    commandsFocus: ['v', 'V', 'd', 'y'],
    par: 4,
    story: {
      character: "byte",
      briefing: "NEXUS has a model of our train. Copy an evidence record so I can read its predicted destination.",
      context: "Use v to select characters, V for whole lines and y to copy the selection.",
    },
    initialBuffer: [
      "prediction: SHELTER_ALPHA",
      "shelter: address on file",
      "forecast: SHELTER_ALPHA",
      "riders: 17",
      "timestamp: six minutes ahead",
      "// SELECT AND ANALYZE EVIDENCE"
    ],
    objectives: [
      {
        id: "enter_visual",
        description: "Press 'v' to enter visual mode",
        hint: "Press v to start selecting characters.",
        validator: s => s.command === 'v' && s.mode === 'VISUAL',
        onComplete: { character: 'shell', line: "Visual mode. Now select your target." }
      },
      {
        id: "visual_line",
        description: "Press 'V' (shift+v) for visual LINE mode",
        hint: "Press Shift+V to switch directly from character to whole-line selection.",
        validator: s => s.command === 'V' && s.mode === 'VISUAL_LINE',
        onComplete: { character: 'zero', line: "Copy that record for Byte." }
      },
      {
        id: "visual_yank",
        description: "Press y to copy the selected line or lines",
        hint: "In Visual Line mode, y copies the selection and returns to Normal.",
        validator: s => s.command === 'y' && s.register?.linewise && s.previousMode === 'VISUAL_LINE'
      }
    ]
  },

  // ============================================
  // ACT 3: ESCALATION (Levels 13-17)
  // Story branches based on player's choice
  // ============================================

  // LEVEL 13: Precision Character Targeting with f/F/t/T
  {
    id: 12,
    navigation: true,
    title: "OPERATION: DEEP SEARCH",
    difficulty: "advanced",
    commandsFocus: ['f', 'F', 't', 'T', ';'],
    par: 10,
    story: {
      character: "shell",
      briefing: "Read the station log for the breach flag. The next switch is buried in the error messages.",
      context: "Find a character with f. Press semicolon to repeat the same search on that line.",
      paths: {
        robot: { character: "byte", briefing: "I’ve got the radio. We’ll lure the prediction toward the harbor. Find the breach flag in the switch log." },
        ninja: { character: "blade", briefing: "I’ve got the radio. We’re taking the stairs under the clock. Check the gate log for a breach." },
      },
    },
    initialBuffer: [
      "// NEXUS_LOGS_MASSIVE.txt",
      "log: system [STARTUP] initialized",
      "ERROR: authentication_FAILED at port:8080",
      "WARNING: multiple.failures(detected)",
      "ERROR: account{locked} by admin",
      "CRITICAL: security_BREACH = true;",
      "log: emergency.protocols(ACTIVE)"
    ],
    objectives: [
      {
        id: "find_bracket",
        description: "On line 2, use 'f[' to find the opening bracket",
        hint: "Go to line 2 (press j), then press f followed by [ to jump to it.",
        validator: s => s.command === 'f[' && s.at(1, '['),
        onComplete: { character: 'shell', line: "Bracket found. f is your precision scope." }
      },
      {
        id: "find_colon",
        description: "On line 3, use 'f:' to find the colon",
        hint: "Move to line 3, press 0, then f: to reach the first colon.",
        validator: s => s.command === 'f:' && s.at(2, ': authentication'),
        onComplete: { character: 'byte', line: "Port number located. Pattern confirmed." }
      },
      {
        id: "repeat_colon",
        description: "Repeat the find with ; to reach the second colon on line 3",
        hint: "Semicolon repeats the last character find. If needed, start again with 0 then f:.",
        validator: s => s.command === ';' && s.at(2, ':8080')
      },
      {
        id: "find_paren_deep",
        description: "On line 4, use 'f(' to find the opening parenthesis",
        hint: "Move to line 4, press 0, then f( to find the parenthesis.",
        validator: s => s.command === 'f(' && s.at(3, '(')
      },
      {
        id: "find_equals",
        description: "On line 6, use 'f=' to find the equals sign in the BREACH line",
        hint: "Press 6G then f= to find the assignment.",
        validator: s => s.command === 'f=' && s.at(5, '='),
        onComplete: { character: 'zero', line: "Found the breach flag. This is what we needed." }
      }
    ]
  },

  // LEVEL 14: Counted Movements and Line Jumps
  {
    id: 13,
    navigation: true,
    title: "OPERATION: MARK TERRITORY",
    difficulty: "advanced",
    commandsFocus: ['gg', 'G', '5j', '3k', '0', '$'],
    par: 8,
    story: {
      character: "shell",
      briefing: "Find switch six and the hidden exit before the routing board resets.",
      context: "Use a number with G to choose a line. A number before j moves down that many lines.",
      paths: {
        robot: { character: "byte", briefing: "NEXUS is following an empty train. Find switch six and a way off the main line." },
        ninja: { character: "blade", briefing: "The lower gate has jammed. Find switch six and the hidden exit under the clock." },
      },
    },
    initialBuffer: [
      "// NEXUS_SWITCH_MAP",
      "[ENTRY_POINT_A] First location",
      "...",
      "...",
      "...",
      "[ENTRY_POINT_B] Switch six",
      "...",
      "...",
      "[ENTRY_POINT_C] Switchboard exit",
      "// All entry points catalogued",
      "[SECRET_EXIT] Beneath the clock",
      "// END OF FILE"
    ],
    objectives: [
      {
        id: "jump_to_line",
        description: "Use '6G' to jump directly to line 6",
        hint: "Type 6 then G (shift+g) to jump to line 6.",
        validator: s => s.command === '6G' && s.cursor.line === 5,
        onComplete: { character: 'shell', line: "Direct line jump. No wasted keystrokes." }
      },
      {
        id: "jump_down_counted",
        description: "Use '5j' to jump 5 lines down to line 11",
        hint: "Type 5 then j to move down 5 lines at once.",
        validator: s => s.command === '5j' && s.cursor.line === 10,
        onComplete: { character: 'blade', line: "Five lines in one leap. You think like a ninja." }
      },
      {
        id: "jump_to_top",
        description: "Use 'gg' to jump back to the top",
        hint: "Press g twice to jump to line 1.",
        validator: s => s.command === 'gg' && s.cursor.line === 0,
        onComplete: { character: 'byte', line: "Top of file! Round trip complete!" }
      },
      {
        id: "jump_to_end_line",
        description: "Jump to line 9 with '9G', then to end of line with '$'",
        hint: "Type 9G to go to line 9, then press $ to go to end of line.",
        validator: s => s.command === '$' && s.cursor.line === 8 && s.cursor.col === s.text[8].length - 1 && s.commandHistory.some(c => c.action === '9G'),
        onComplete: { character: 'zero', line: "There’s the exit." }
      }
    ]
  },

  // LEVEL 15: Safe House Compromise
  {
    id: 14,
    title: "OPERATION: SAFE HOUSE DOWN",
    difficulty: "advanced",
    commandsFocus: ['dd', 'dw', 'x', 'u', 'p'],
    par: 12,
    story: {
      character: "shell",
      briefing: "NEXUS bundled the shelter directory with the route. Remove personal details without cutting our radio link.",
      context: "Delete each WIPE line with dd. Check the next tag after every cut.",
      paths: {
        robot: { character: "byte", briefing: "The decoy is carrying a copy of the shelter directory. Strip the personal details before it reaches the harbor." },
        ninja: { character: "blade", briefing: "The gate reader has the shelter directory. Wipe the personal details before the next scan." },
      },
    },
    initialBuffer: [
      "// SAFEHOUSE_ALPHA_DATA.sec",
      "[WIPE] Agent real names: CLASSIFIED",
      "[KEEP] Operation codenames only",
      "[WIPE] Physical addresses: CLASSIFIED",
      "[KEEP] Dead drop locations encoded",
      "[WIPE] Financial accounts: CLASSIFIED",
      "[KEEP] Cryptocurrency wallets encrypted",
      "[WIPE] Contact phone numbers: CLASSIFIED",
      "[KEEP] Secure channel frequencies"
    ],
    objectives: [
      {
        id: "wipe_1",
        description: "Delete the first [WIPE] line (agent names)",
        hint: "Find line 2 and delete it with dd.",
        validator: s => s.removed(1),
        onComplete: { character: 'zero', line: "Names wiped. Continue." }
      },
      {
        id: "wipe_2",
        description: "Delete the addresses line",
        hint: "Find and delete the Physical addresses line.",
        validator: s => s.removed(1, 3)
      },
      {
        id: "wipe_3",
        description: "Delete the financial accounts line",
        hint: "Find and delete the Financial accounts line.",
        validator: s => s.removed(1, 3, 5)
      },
      {
        id: "wipe_4",
        description: "Delete the phone numbers line",
        hint: "Delete the last WIPE line with phone numbers.",
        validator: s => s.removed(1, 3, 5, 7),
        onComplete: { character: 'zero', line: "The radio channel is still here." }
      }
    ]
  },

  // LEVEL 16: Text Objects
  {
    id: 15,
    title: "OPERATION: TEXT SURGERY",
    difficulty: "advanced",
    commandsFocus: ['ciw', 'ci"', 'ci(', 'diw', 'daw'],
    par: 10,
    story: {
      character: "shell",
      briefing: "The directory is clear, but the station still sends updates to NEXUS. Redirect two values.",
      context: "Use ci\" inside double quotes and ci( inside parentheses. Type the replacement and press Escape.",
      paths: {
        robot: { character: "byte", briefing: "The decoy still reports to NEXUS. Change the destination and the value sent with it." },
        ninja: { character: "blade", briefing: "The stairwell reader still reports to NEXUS. Change the destination and the value it sends." },
      },
    },
    initialBuffer: [
      "// NEXUS_CORE_INJECTION.js",
      "const target = \"NEXUS_MAINFRAME\";",
      "const payload = 'SURVEILLANCE_KILL';",
      "function inject(code) {",
      "  execute(code);",
      "  return success(\"DONE\");",
      "}"
    ],
    objectives: [
      {
        id: "change_inner_quotes",
        description: "Change the text inside quotes on line 2 using ci\"",
        hint: "Press 2G then ci\", type a new value and press Escape.",
        validator: s => s.escaped('ci"') && s.changed(1, 'NEXUS_MAINFRAME'),
        onComplete: { character: 'zero', line: "Target changed. Text objects are efficient." }
      },
      {
        id: "change_inner_parens",
        description: "Change text inside parentheses on line 5 using ci(",
        hint: "Press 5G, then f( and ci(. Type a new value and press Escape.",
        validator: s => s.escaped('ci(') && s.changed(4, 'code') && s.changed(1, 'NEXUS_MAINFRAME') && s.untouchedExcept(1, 4),
        onComplete: { character: 'blade', line: "Surgical precision. The code is clean." }
      }
    ]
  },

  // LEVEL 17: Text Objects
  {
    id: 16,
    title: "OPERATION: PRECISION STRIKE",
    difficulty: "advanced",
    commandsFocus: ['ciw', 'daw', 'di(', 'ci"'],
    par: 10,
    story: {
      character: "shell",
      briefing: "Blade handed in his badge three years ago. Retire its entry and replace its backup key.",
      context: "Use ciw inside a word, di( inside parentheses, daw for a word and adjacent space, and ci\" inside quotes.",
      paths: {
        robot: { character: "byte", briefing: "The forecast is following Blade’s old badge. Replace its owner and retire the tracking fields." },
        ninja: { character: "blade", briefing: "That badge still carries my old name. Change the owner and clear the tracking fields." },
      },
    },
    initialBuffer: [
      '// NEXUS_SECURITY.conf',
      'owner = "BLADE_SHADOW"',
      'access_level = (COMPROMISED)',
      'threat = ACTIVE',
      'backup_key = "NEXUS_OVERRIDE_777"',
      'fallback = (DISABLED)',
      '// Rewrite all compromised values'
    ],
    initialCursor: { line: 1, col: 9 },
    objectives: [
      {
        id: "change_inner_word",
        description: "Use 'ciw' on 'BLADE_SHADOW' to change the owner name",
        hint: "Position cursor on the word inside quotes, then press ciw to change inner word. Type a nonempty new name and press Escape.",
        validator: s => s.command === 'ciw' && s.mode === 'INSERT' && s.cursor.line === 1 && s.text[1] === 'owner = ""'
      },
      {
        id: "exit_insert_ciw",
        description: "Type a new owner and press Escape",
        hint: "For example, type CREW and then press Escape.",
        validator: s => s.escaped('ciw') && s.changed(1, 'BLADE_SHADOW')
      },
      {
        id: "delete_inner_parens",
        description: "Move to line 3 and use 'di(' to delete inside the parentheses",
        hint: "Go to line 3, place cursor inside the parentheses, then press di( to delete the contents.",
        validator: s => ['di(', 'di)', 'dib'].includes(s.command) && s.text[2] === 'access_level = ()',
        onComplete: { character: 'shell', line: "Clean extraction. The structure stays intact - only the contents change." }
      },
      {
        id: "delete_a_word",
        description: "Move to line 4 and use 'daw' to delete the word 'ACTIVE'",
        hint: "Go to line 4, position cursor on ACTIVE, then press daw to delete the word and surrounding space.",
        validator: s => s.command === 'daw' && s.text[3]?.trimEnd() === 'threat ='
      },
      {
        id: "change_inner_quotes",
        description: "Move to line 5 and use 'ci\"' to change the backup key value",
        hint: "Go to line 5, place cursor inside the quotes, then press ci\" to change the quoted text. Type a new value and press Escape.",
        validator: s => s.escaped('ci"') && s.changed(4, 'NEXUS_OVERRIDE_777') && s.changed(1, 'BLADE_SHADOW') && s.text[2] === 'access_level = ()' && s.text[3]?.trimEnd() === 'threat =' && s.untouchedExcept(1, 2, 3, 4),
        onComplete: { character: 'shell', line: "All compromised values rewritten. That's how a veteran operates." }
      }
    ]
  },

  // ============================================
  // ACT 4: BLACKOUT (Levels 18-20)
  // The final confrontation
  // ============================================

  // LEVEL 18: Join & Indent
  {
    id: 17,
    title: "OPERATION: COMMAND CENTER",
    difficulty: "expert",
    commandsFocus: ['J', '>>', '<<', 'dd', 'p'],
    par: 8,
    story: {
      character: "shell",
      briefing: "The crew is ready. Repair the line breaks and restore the order of the dispatch instructions.",
      context: "Use J to join, >> and << to shift indentation, and dd followed by p to move a line down.",
      paths: {
        robot: { character: "byte", briefing: "The real train needs a clear route. Put the dispatch instructions back together." },
        ninja: { character: "blade", briefing: "We need every gate along the stairs open. Put the dispatch instructions back together." },
      },
    },
    initialBuffer: [
      "// OPERATION_BLACKOUT.conf",
      "mode:",
      "STEALTH",
      "team: ASSEMBLED",
      "  target: NEXUS_HQ",
      "priority: MAXIMUM",
      "status: READY",
      "// All systems nominal"
    ],
    initialCursor: { line: 1, col: 0 },
    objectives: [
      {
        id: "join_lines",
        description: "Use 'J' to join 'mode:' and 'STEALTH' into one line",
        hint: "With cursor on line 2, press J to join it with the next line.",
        validator: s => s.command === 'J' && s.text[1] === 'mode: STEALTH'
      },
      {
        id: "indent_line",
        description: "Move to the 'team: ASSEMBLED' line and press '>>' to indent it",
        hint: "Navigate to the team line and press >> to indent it right.",
        validator: s => s.command === '>>' && s.text[2] === '  team: ASSEMBLED',
        onComplete: { character: 'zero', line: "Good. Restructure the remaining config." }
      },
      {
        id: "outdent_line",
        description: "Find the indented 'target' line and press '<<' to outdent it",
        hint: "The target line has extra indentation. Press << to shift it left.",
        validator: s => s.command === '<<' && s.text[3] === 'target: NEXUS_HQ'
      },
      {
        id: "move_line",
        description: "Use 'dd' then 'p' to move the 'priority' line below 'status'",
        hint: "Go to the priority line, press dd to cut it, move to the status line, press p to paste below.",
        validator: s => s.command === 'p' && s.commandHistory.some(c => c.action === 'dd') && s.matches([s.initial[0], 'mode: STEALTH', '  team: ASSEMBLED', 'target: NEXUS_HQ', s.initial[6], s.initial[5], s.initial[7]]),
        onComplete: { character: 'zero', line: "Systems restructured. Moving to core access." }
      }
    ]
  },

  // LEVEL 19: Core Access
  {
    id: 18,
    navigation: true,
    title: "OPERATION: CORE ACCESS",
    difficulty: "expert",
    commandsFocus: ['%', 'gg', 'G', 'j', 'k'],
    par: 10,
    story: {
      character: "shell",
      briefing: "Keep the station running. Find the exact boundary of the tracking code inside the nested braces.",
      context: "Stand on the opening brace and press % to find its partner. Then find the switch comment.",
      paths: {
        robot: { character: "byte", briefing: "The real train needs power. Find the tracking switch without shutting down the railway." },
        ninja: { character: "blade", briefing: "The gates need power. Find the tracking switch without locking the stairwell." },
      },
    },
    initialBuffer: [
      "// NEXUS_CORE_SYSTEM.c",
      "int main() {",
      "  if (auth_check()) {",
      "    while (active) {",
      "      if (surveillance) {",
      "        track_all();",
      "        // KILL_SWITCH_LOCATION",
      "      }",
      "    }",
      "  }",
      "  return 0;",
      "}"
    ],
    objectives: [
      {
        id: "find_function",
        description: "Navigate to the opening brace of main()",
        hint: "Go to line 2, find the {.",
        validator: s => s.at(1, '{')
      },
      {
        id: "match_bracket",
        description: "Press '%' to jump to the matching closing brace",
        hint: "With cursor on {, press % to jump to matching }.",
        validator: s => s.command === '%' && s.at(11, '}'),
        onComplete: { character: 'zero', line: "That brace closes the whole routine." }
      },
      {
        id: "find_killswitch",
        description: "Navigate to the KILL_SWITCH comment line",
        hint: "From the closing brace on line 12, press 5k to go up to line 7. You can also use 7G.",
        validator: s => s.cursor.line === 6,
        onComplete: { character: 'zero', line: "Kill switch located. Time for BLACKOUT." }
      }
    ]
  },

  // LEVEL 20: Final Mission - BLACKOUT
  {
    id: 19,
    title: "OPERATION: BLACKOUT",
    difficulty: "expert",
    commandsFocus: ['dd', 'cw', 'i', 'A', 'yy', 'p'],
    par: 20,
    story: {
      character: "shell",
      briefing: "Midnight is here. Shut down all three tracking settings, remove the collection routine and reach the last marker.",
      context: "Change each true to false. Cut the seven lines of the function, then press G to reach the end.",
      paths: {
        robot: { character: "byte", briefing: "The ghost train is almost out of track. Stop the three feeds, cut the function and reach the final marker." },
        ninja: { character: "blade", briefing: "The last passenger is through the gate. Stop the three feeds, cut the function and reach the final marker." },
      },
    },
    initialBuffer: [
      "// NEXUS_SURVEILLANCE_CORE.sys",
      "SURVEILLANCE_ACTIVE = true;",
      "TRACKING_ENABLED = true;",
      "DATA_COLLECTION = true;",
      "",
      "// KEEP STATION POWER ON",
      "",
      "function surveillanceMain() {",
      "  while(SURVEILLANCE_ACTIVE) {",
      "    collectData();",
      "    trackUsers();",
      "    reportToNexus();",
      "  }",
      "}",
      "",
      "// ACTIVATE BLACKOUT PROTOCOL"
    ],
    objectives: [
      {
        id: "disable_surveillance",
        description: "Change line 2: set SURVEILLANCE_ACTIVE to false",
        hint: "Go to 'true' on line 2, use cw to change it to 'false'.",
        validator: s => s.disabled(1),
        onComplete: { character: 'zero', line: "Surveillance disabled." }
      },
      {
        id: "disable_tracking",
        description: "Change line 3: set TRACKING_ENABLED to false",
        hint: "Change 'true' to 'false' on the tracking line.",
        validator: s => s.disabled(1) && s.disabled(2),
        onComplete: { character: 'byte', line: "Tracking systems offline! They can't follow anyone now!" }
      },
      {
        id: "disable_collection",
        description: "Change line 4: set DATA_COLLECTION to false",
        hint: "One more - change the data collection to false.",
        validator: s => s.disabled(1) && s.disabled(2) && s.disabled(3),
        onComplete: { character: 'shell', line: "Data collection terminated. No more harvesting." }
      },
      {
        id: "delete_function",
        description: "Delete the surveillanceMain function (lines 8-14)",
        hint: "Navigate to line 8, use 7dd to delete 7 lines.",
        validator: s => s.blackoutReady(),
        onComplete: { character: 'blade', line: "Surveillance code destroyed. No traces remain." }
      },
      {
        id: "blackout_complete",
        description: "Navigate to the final line to confirm BLACKOUT",
        hint: "Use G to go to the last line.",
        validator: s => s.blackoutReady() && s.cursor.line === s.lineCount - 1,
        onComplete: { character: 'zero', line: "The lights stayed on." }
      }
    ]
  }
];

if (typeof module !== "undefined") module.exports = LEVELS;
