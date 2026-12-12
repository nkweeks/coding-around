// A beat is [speaker, pose, caption, optional pronunciation]. The small terminal
// runs the miniature lesson on a separate buffer, never on the player's file.
const INTERLUDES = [
  {
    id: "01",
    location: "roof",
    title: "The long way down",
    demo: ["meet me", "on the roof", "bring snacks"],
    steps: ["jj", "khl", "", "w"],
    beats: [
      [
        "byte",
        "cheer",
        "Two taps of j and we’re downstairs! I usually take the elevator.",
        "Two taps of jay and we’re downstairs! I usually take the elevator.",
      ],
      [
        "blade",
        "point",
        "k takes you up. h and l move left and right. Why are you on the roof?",
        "Kay takes you up. Aitch and ell move left and right. Why are you on the roof?",
      ],
      [
        "byte",
        "shock",
        "The note said “meet me.” I’m still walking through the letters.",
      ],
      [
        "blade",
        "cheer",
        "Try w. It jumps to the next word. Race you to the end of the message.",
        "Try double you. It jumps to the next word. Race you to the end of the message.",
      ],
    ],
  },
  {
    id: "02",
    location: "train",
    title: "One stop too far",
    demo: ["last train home", "tickets please", "next stop"],
    steps: ["wwbe", "", "0$", "ggG"],
    beats: [
      [
        "blade",
        "point",
        "w took us to the next word. b brought us back. Where does e leave us?",
        "Double you took us to the next word. Bee brought us back. Where does ee leave us?",
      ],
      [
        "byte",
        "cheer",
        "At the end of the word. Unfortunately, we’re at the end of the train.",
      ],
      [
        "blade",
        "idle",
        "Then learn the express route. Zero and dollar reach the edges of a line.",
      ],
      [
        "byte",
        "point",
        "And gg and capital G take us to the first and last lines. No ticket needed.",
        "And gee gee and capital gee take us to the first and last lines. No ticket needed.",
      ],
    ],
  },
  {
    id: "03",
    location: "roof",
    title: "The tiny target",
    demo: ["   gate (west)", "backup"],
    steps: ["0^$", "", "0f(", "$F("],
    beats: [
      [
        "shell",
        "point",
        "Zero finds column one. The caret skips the indentation. Dollar finds the last character.",
      ],
      [
        "blade",
        "shock",
        "We crossed the whole file and missed a single parenthesis.",
      ],
      [
        "shell",
        "cheer",
        "Use f, then the character. No need to count all the way across.",
        "Use eff, then the character. No need to count all the way across.",
      ],
      [
        "blade",
        "point",
        "And capital F searches back along the same line. I saw that smirk.",
        "And capital eff searches back along the same line. I saw that smirk.",
      ],
    ],
  },
  {
    id: "04",
    location: "train",
    title: "Mind the gap",
    demo: ["gate{east}", "exit <here>"],
    steps: ["f{0t{", "", "G0f<"],
    beats: [
      [
        "byte",
        "point",
        "f lands on the mark. t stops one space short. Critical distinction near a train door.",
        "Eff lands on the mark. Tee stops one space short. Critical distinction near a train door.",
      ],
      ["blade", "shock", "Is that why my scarf is still at the station?"],
      [
        "byte",
        "cheer",
        "Next up, the entrance exam. Jump to a line, find the bracket, then follow the checkpoints.",
      ],
    ],
  },
  {
    id: "05",
    location: "roof",
    title: "A letter out of place",
    demo: ["exam passed", ">> alpha <<", "trZue"],
    steps: ["2Gf<", "", "j02lx", ""],
    beats: [
      [
        "blade",
        "cheer",
        "You chained a line jump and a character search. Welcome to the crew.",
      ],
      [
        "byte",
        "shock",
        "Our welcome banner says “congratulatZions.” I can explain.",
      ],
      [
        "blade",
        "point",
        "Save it. Put the cursor on the extra letter. x deletes just that character.",
        "Save it. Put the cursor on the extra letter. Ex deletes just that character.",
      ],
      ["byte", "idle", "One tiny edit. My entire reputation."],
    ],
  },
  {
    id: "06",
    location: "core",
    title: "A very empty invitation",
    demo: ["hey!", "bad line", "party"],
    steps: ["$xjdd", "", "Omeet here<Esc>"],
    beats: [
      [
        "shell",
        "point",
        "x removed a character, dw removed a word, and dd cut a whole line.",
        "Ex removed a character, dee double you removed a word, and dee dee cut a whole line.",
      ],
      [
        "byte",
        "shock",
        "I deleted the wrong line! Now the party invitation has no address.",
      ],
      [
        "shell",
        "cheer",
        "Open a line with o. Type the address, then hit Escape to get back to Normal mode.",
        "Open a line with oh. Type the address, then hit Escape to get back to Normal mode.",
      ],
    ],
  },
  {
    id: "07",
    location: "train",
    title: "Wrong address",
    demo: ["platform six"],
    steps: ["A!<Esc>", "", "", "0wcwtwo<Esc>"],
    beats: [
      [
        "byte",
        "cheer",
        "I used capital A to append the address and Escape to finish.",
        "I used capital ay to append the address and Escape to finish.",
      ],
      ["blade", "idle", "Platform six? We’re on platform two."],
      ["byte", "shock", "Should I retype the whole thing?"],
      [
        "blade",
        "point",
        "Just the wrong word. Use cw, type “two,” then Escape. Here comes the train.",
        "Just the wrong word. Use see double you, type two, then Escape. Here comes the train.",
      ],
    ],
  },
  {
    id: "08",
    location: "roof",
    title: "The duplicate",
    demo: ["pass: A", "copy here"],
    steps: ["fArB", "", "0yyGp"],
    beats: [
      [
        "blade",
        "point",
        "cw changed the word. cc replaced the line. And r fixed a single letter.",
        "See double you changed the word. See see replaced the line. And ar fixed a single letter.",
      ],
      [
        "shell",
        "shock",
        "Good. Now get me another copy of that pass. You kept the original, right?",
      ],
      [
        "blade",
        "cheer",
        "Of course. yy copies a line. p puts a copy below the cursor.",
        "Of course. Why why copies a line. Pee puts a copy below the cursor.",
      ],
    ],
  },
  {
    id: "09",
    location: "train",
    title: "Keep the backup",
    demo: ["safe copy", "tracking", "backup"],
    steps: ["yyGp", "", "ggjdd"],
    beats: [
      [
        "byte",
        "point",
        "We yanked the whole line with yy and put it below with p. Two identical passes!",
        "We yanked the whole line with why why and put it below with pee. Two identical passes!",
      ],
      ["blade", "shock", "Both have my location printed on them."],
      [
        "byte",
        "idle",
        "Then we’ll cut just the tracking lines with dd. I’ll watch the backup.",
        "Then we’ll cut just the tracking lines with dee dee. I’ll watch the backup.",
      ],
    ],
  },
  {
    id: "10",
    location: "roof",
    title: "A vanishing act",
    demo: ["crew roster", "ZERO", "BLADE"],
    steps: ["", "jdd", "u<C-r>u"],
    beats: [
      [
        "blade",
        "cheer",
        "Every tracked line is gone. The backup is intact. I owe you one.",
      ],
      ["shell", "shock", "Hang on. Who just erased our boss from the roster?"],
      [
        "blade",
        "point",
        "Press u to undo. Control R redoes the change. Let’s leave the boss on this time.",
        "Press you to undo. Control ar redoes the change. Let’s leave the boss on this time.",
      ],
    ],
  },
  {
    id: "11",
    location: "train",
    title: "Two versions of the truth",
    demo: ["ZERO", "BYTE", "BLADE"],
    steps: ["jddu<C-r>u", "", "jvllV"],
    beats: [
      ["shell", "cheer", "Undo, redo, undo. Everyone’s back on the roster."],
      [
        "byte",
        "shock",
        "Two copies of the evidence disagree. One says I was on the roof. I was on this train!",
      ],
      [
        "shell",
        "point",
        "Mark the evidence. Lowercase v selects characters. Capital V selects entire lines.",
        "Mark the evidence. Lowercase vee selects characters. Capital vee selects entire lines.",
      ],
    ],
  },
  {
    id: "12",
    location: "roof",
    title: "Pick a side",
    demo: ["evidence [A]", "evidence [B]"],
    steps: ["vll", "Vj", "<Esc>gg", "0f["],
    beats: [
      [
        "byte",
        "point",
        "The recruit selected both lines. Look at the timestamp on Blade’s copy.",
      ],
      ["blade", "shock", "Look at yours. The clock runs backward."],
      [
        "byte",
        "idle",
        "Capital V showed us the whole record. We still need to find the exact marks inside it.",
        "Capital vee showed us the whole record. We still need to find the exact marks inside it.",
      ],
      [
        "blade",
        "point",
        "Next we search those logs, one character at a time. Decide who goes with you.",
      ],
    ],
  },
  {
    id: "13",
    location: "train",
    title: "Second sight",
    demo: ["log: gate: 9", "east", "west", "roof", "shop", "base"],
    steps: ["f:;", "", "6G"],
    beats: [
      [
        "ally",
        "point",
        "The first colon was easy. Semicolon repeated the search and found the second.",
      ],
      [
        "shell",
        "idle",
        "We have a lead. Three stops, a dozen lines, and about ten seconds.",
      ],
      [
        "ally",
        "cheer",
        "Put a count before the motion. Six, then capital G lands on line six.",
        "Put a count before the motion. Six, then capital gee lands on line six.",
      ],
    ],
  },
  {
    id: "14",
    location: "roof",
    title: "The list",
    demo: ["alpha", "beta", "safe", "trace"],
    steps: ["3j2kG", "", "dd"],
    beats: [
      [
        "shell",
        "point",
        "A number before j moves that many lines. A number before capital G picks a line by its address.",
        "A number before jay moves that many lines. A number before capital gee picks a line by its address.",
      ],
      [
        "ally",
        "shock",
        "Those addresses are real. Someone published the safe house directory.",
      ],
      [
        "shell",
        "idle",
        "Next job, remove the lines marked wipe. Keep every line marked keep. No shortcuts.",
      ],
    ],
  },
  {
    id: "15",
    location: "train",
    title: "A smaller eraser",
    demo: ["wipe", 'keep "old"'],
    steps: ["dd", "", 'ci"new<Esc>'],
    beats: [
      [
        "ally",
        "cheer",
        "All four marked lines are gone. Every safe contact made it through.",
      ],
      [
        "shell",
        "shock",
        "Now the problem is inside a pair of quotes. Put that big eraser away.",
      ],
      [
        "ally",
        "point",
        "Change inside double quotes. Type c, i, then a double quote. Vim keeps the pair.",
        "Change inside double quotes. Type see, eye, then a double quote. Vim keeps the pair.",
      ],
    ],
  },
  {
    id: "16",
    location: "core",
    title: "Leave the frame",
    demo: ["call(old)", "one extra word"],
    steps: ["f(ci(new<Esc>", "j0w", "daw"],
    beats: [
      [
        "shell",
        "idle",
        "You changed the contents and left the quotes and parentheses standing.",
      ],
      ["ally", "point", "What about a whole word and the space beside it?"],
      [
        "shell",
        "cheer",
        "That’s daw. Delete a word. Try it next to a word you want to keep.",
        "That’s dee ay double you. Delete a word. Try it next to a word you want to keep.",
      ],
    ],
  },
  {
    id: "17",
    location: "train",
    title: "Loose ends",
    demo: ["route(old)", "next", "stop"],
    steps: ["f(di(", "j", "J>>"],
    beats: [
      [
        "ally",
        "point",
        "Delete inside parentheses emptied the value. The brackets are still there.",
      ],
      [
        "shell",
        "shock",
        "Our next instruction got split across two lines. It says “hold” and then “on.”",
      ],
      [
        "ally",
        "cheer",
        "Capital J joins them. Then two greater-than signs indent the line.",
        "Capital jay joins them. Then two greater than signs indent the line.",
      ],
    ],
  },
  {
    id: "18",
    location: "core",
    title: "A perfect match",
    demo: ["open", "{", "  { }", "}"],
    steps: ["J>><<", "", "$%"],
    beats: [
      [
        "shell",
        "point",
        "You joined and shifted lines. Cutting one with dd and putting it back with p even changed the order.",
        "You joined and shifted lines. Cutting one with dee dee and putting it back with pee even changed the order.",
      ],
      [
        "ally",
        "shock",
        "The core has braces inside braces. I’ve already lost my place.",
      ],
      [
        "shell",
        "cheer",
        "Stand on a brace and press percent. Vim will take you to its partner, even across lines.",
      ],
    ],
  },
  {
    id: "19",
    location: "core",
    title: "The last switch",
    demo: ["main {", "  on", "}"],
    steps: ["$%", "k^cwoff<Esc>", "G"],
    beats: [
      [
        "ally",
        "point",
        "Percent took us from the opening brace to the exact closing brace. That’s the whole function.",
      ],
      [
        "shell",
        "idle",
        "Three settings still say true. Change each to false before cutting the function.",
      ],
      [
        "ally",
        "cheer",
        "Then go to the last line. One final capital G. Ready?",
        "Then go to the last line. One final capital gee. Ready?",
      ],
    ],
  },
  {
    id: "20",
    location: "roof",
    title: "Off the grid",
    demo: ["mode true", "old loop", "free"],
    steps: ["wcwfalse<Esc>jddG", "", "", ""],
    beats: [
      [
        "shell",
        "cheer",
        "Three changes, one clean cut, and a jump to the last line. The city has its privacy back.",
      ],
      [
        "ally",
        "idle",
        "Listen. For the first time in years, nobody’s keeping a log.",
      ],
      [
        "shell",
        "point",
        "Tomorrow, try the same moves on your own writing. Tonight, pick up your certificate.",
      ],
      [
        "ally",
        "cheer",
        "And somebody bring the snacks. We’re still on the roof.",
      ],
    ],
  },
];
if (typeof module !== "undefined") module.exports = INTERLUDES;
