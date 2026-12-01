/* ============================================================
   shared/config.js

   The only file you edit by hand. Game updates never replace it.
   ============================================================ */

/* ---- 1. Firebase -------------------------------------------------------
   Firebase console -> Project settings -> General -> Your apps -> SDK setup.
   Filled in from the tournament admin — same project. These are safe to be public;
   the database rules are what protect your data.                                      */
export const FIREBASE = {
  apiKey:            "AIzaSyAdx6UIx2mHwqbK4KPKnXolbgmUcCR1Wvg",
  authDomain:        "lobby-claim.firebaseapp.com",
  databaseURL:       "https://lobby-claim-default-rtdb.europe-west1.firebasedatabase.app",
  projectId:         "lobby-claim",
  storageBucket:     "lobby-claim.firebasestorage.app",
  messagingSenderId: "41913061647",
  appId:             "1:41913061647:web:4eac52a2ddbb5ec2696e7a"
};

/* ---- 2. Where the Twitch login stores the user ------------------------ */
export const USER_KEY = "twitchUser";

/* ---- 3. Every game's settings and copy --------------------------------
   One block per game. The block name (reaction, aim, ...) is also the
   folder name and the database node name, so it can never clash.
   To add a game later, add a new block down here.                       */
export const GAMES = {

  reaction: {
    /* "max" is the slowest average that still counts as that tier.
       Fastest first. The last one must stay Infinity. */
    tiers: [
      { max: 220,      title: "WOW!",   body: "Damn, you're fast, congrats!" },
      { max: 300,      title: "OK",     body: "You did fine, you're right in the middle!" },
      { max: Infinity, title: "EHM...", body: "So slow... I would just go again." }
    ],
    /* Shown when someone clicks before the sign appears. */
    voided: {
      title: "Too fast!",
      early: "The sign wasn't up yet — that round doesn't count.",
      floor: "Nobody reacts that quickly — that round doesn't count."
    }
  },

  aim: {
    targets: 20,
    title: "Before you order",
    steps: [
      "Click Start.",
      "Click pizza slices as quickly as you can. There are 20, showing up one by one.",
      "When you finish, the time it took to click all 20 targets will be shown."
    ]
  },

  sequence: {
    /* Level 30 = win. */
    maxLevel: 30,
    /* true  = each level repeats the same sequence plus one new leaf (standard)
       false = a brand-new random sequence every level (harder) */
    extend: true,
    /* How long each leaf stays lit, and the pause between leaves, in ms. */
    flashMs: 450,
    gapMs: 180,
    title: "Before your walk",
    steps: [
      "Click Start.",
      "Watch the leaves light up, then click them in the same order.",
      "Each round adds one more leaf. Make it to 30 to finish the walk."
    ]
  },

  typing: {
    title: "Before you race",
    steps: [
      "Pick a level: Easy, Medium or Hard.",
      "Type the passage exactly as shown. Mistakes turn red and must be fixed before you finish.",
      "The clock starts on your first key. Your words per minute go on that level's leaderboard."
    ],
    /* One random passage per race. Add more lines to any level for variety. */
    levels: {
      easy: {
        label: "Easy",
        passages: [
          "The sun was hot and the sand was soft at the beach. We swam in the blue sea and ate cold fruit in the shade of a tree. A kangaroo hopped past the car park as the sun went down.",
          "At the zoo we saw a sleepy koala up in a gum tree. It held on with strong claws and chewed a leaf slowly. Next to it a wombat dug a hole in the dirt while kids watched and laughed.",
          "Our family drove for hours on a red road in the outback. There were no shops and no towns for miles. At night the sky was full of bright stars and we could hear a dingo howl in the dark."
        ]
      },
      medium: {
        label: "Medium",
        passages: [
          "We rocked up to the servo this arvo to grab a cold drink and a pie for the road. Dazza reckons the esky is full of snags for the barbie, so no worries there. Chuck on your thongs and sunnies, mate, because the beach will be heaps busy by three.",
          "Brekkie was avo on toast and a flat white at the little cafe down the road. Shaz was stoked because the footy was on tonight and her team was finally winning. After that we stopped at the bottle-o, filled the ute with firewood and headed off for a long weekend.",
          "The tradie showed up late, carrying a cuppa and a sausage roll from the bakery. He reckoned the job would be a piece of cake, but by lunchtime the whole kitchen was a mess. Fair dinkum, it was a total shambles, although nobody could stay cranky at him for long."
        ]
      },
      hard: {
        label: "Hard",
        passages: [
          "Strewth, the campsite beside the billabong was absolutely chockablock by Saturday, crammed with larrikins, exhausted tradies and one spectacularly unprepared bogan who'd forgotten every tent peg. Despite the oppressive humidity and relentless mozzies, everyone agreed it was a ripper of a weekend, although nobody could adequately explain why the drongo insisted on wearing budgie smugglers to the pub for dinner.",
          "Melbourne's notoriously unpredictable weather delivered four seasons in one day: blistering sunshine at breakfast, a ferocious hailstorm by lunchtime and bone-chilling wind throughout the evening. Unperturbed, the locals grabbed a cardigan, found a laneway cafe and ordered another coffee. She'll be right, they reckoned, ignoring the ominous thunderclouds over the bay while the tourists scrambled for shelter under an awning.",
          "After an exhausting fortnight working on a remote cattle station, Bazza was flat out like a lizard drinking and desperately needed a holiday. Unfortunately, his dilapidated ute carked it halfway to Darwin, leaving him stranded beside a corrugated dirt road with nothing but a stubby holder, a battered swag and an extraordinarily curious emu that refused to leave him alone."
        ]
      }
    }
  },

  wordwlw: {
    guesses: 6,
    /* Dates use America/New_York. Maple is available immediately;
       after Oct 31, the season ends until more dates are added. */
    dailyWords: {
      "2026-09-28": "maple",
      "2026-09-29": "woods",
      "2026-09-30": "windy",
      "2026-10-01": "ghost",
      "2026-10-02": "spice",
      "2026-10-03": "scarf",
      "2026-10-04": "witch",
      "2026-10-05": "hazel",
      "2026-10-06": "roast",
      "2026-10-07": "candy",
      "2026-10-08": "acorn",
      "2026-10-09": "cider",
      "2026-10-10": "spook",
      "2026-10-11": "baked",
      "2026-10-12": "stove",
      "2026-10-13": "haunt",
      "2026-10-14": "trees",
      "2026-10-15": "warms",
      "2026-10-16": "scare",
      "2026-10-17": "feast",
      "2026-10-18": "plums",
      "2026-10-19": "ghoul",
      "2026-10-20": "pecan",
      "2026-10-21": "mummy",
      "2026-10-22": "blood",
      "2026-10-23": "spell",
      "2026-10-24": "magic",
      "2026-10-25": "rusty",
      "2026-10-26": "brown",
      "2026-10-27": "crisp",
      "2026-10-28": "falls",
      "2026-10-29": "crisp",
      "2026-10-30": "trick",
      "2026-10-31": "treat",
      "2026-11-01": "amber",
      "2026-11-02": "chill",
      "2026-11-03": "frost",
      "2026-11-04": "foggy",
      "2026-11-05": "flame",
      "2026-11-06": "leafy",
      "2026-11-07": "gusty",
      "2026-11-08": "soggy",
      "2026-11-09": "rainy",
      "2026-11-10": "cloud",
      "2026-11-11": "knits",
      "2026-11-12": "boots",
      "2026-11-13": "cocoa",
      "2026-11-14": "ember",
      "2026-11-15": "grain",
      "2026-11-16": "wheat",
      "2026-11-17": "maize",
      "2026-11-18": "apple",
      "2026-11-19": "bread",
      "2026-11-20": "clove",
      "2026-11-21": "dough",
      "2026-11-22": "crust",
      "2026-11-23": "carve",
      "2026-11-24": "gravy",
      "2026-11-25": "table",
      "2026-11-26": "thank",
      "2026-11-27": "share",
      "2026-11-28": "guest",
      "2026-11-29": "comfy",
      "2026-11-30": "cabin",
      "2026-12-01": "holly",
      "2026-12-02": "bells",
      "2026-12-03": "pipes",
      "2026-12-04": "pines",
      "2026-12-05": "mitts",
      "2026-12-06": "icing",
      "2026-12-07": "scent",
      "2026-12-08": "carol",
      "2026-12-09": "mints",
      "2026-12-10": "sleet",
      "2026-12-11": "snowy",
      "2026-12-12": "bowed",
      "2026-12-13": "light",
      "2026-12-14": "spark",
      "2026-12-15": "fudge",
      "2026-12-16": "tarts",
      "2026-12-17": "glaze",
      "2026-12-18": "decor",
      "2026-12-19": "cards",
      "2026-12-20": "angel",
      "2026-12-21": "elves",
      "2026-12-22": "gifts",
      "2026-12-23": "wraps",
      "2026-12-24": "santa",
      "2026-12-25": "merry",
      "2026-12-26": "vixen",
      "2026-12-27": "sleds",
      "2026-12-28": "cheer",
      "2026-12-29": "toast",
      "2026-12-30": "clock",
      "2026-12-31": "glitz"
    }
  },

  bingo: {
    /* Change this (e.g. "subathon-2027") to give everyone a fresh, empty card.
       Old cards stay saved under the old name. */
    cardId: "subathon-2026",
    title: "Subathon Bingo",
    steps: [
      "Spot something from a square on stream? Click it to cross it off.",
      "Clicked by mistake? Click again to undo.",
      "Your card is saved to your Twitch name, so it's still there after you reload, close the tab or log in on another device."
    ],
    /* 24 squares, read left to right, top to bottom. The middle is the free space.
         1   2   3   4   5
         6   7   8   9  10
        11  12  **  13  14
        15  16  17  18  19
        20  21  22  23  24
       Leave a square as "" and it shows its number on the card. */
    squares: [
      /*  1 */ "Christina does a face/emote",
      /*  2 */ "Amber gags",
      /*  3 */ "Chris or Amber say \"nasty\"",
      /*  4 */ "Kiss",
      /*  5 */ "Christina yells \"Amber!\"",
      /*  6 */ "Amber puts on Summer Fridays",
      /*  7 */ "Chris or Amber mention iPad",
      /*  8 */ "Ebby or Alana in chat",
      /*  9 */ "Someone makes a call",
      /* 10 */ "Amber does a dance",
      /* 11 */ "Captain appearance",
      /* 12 */ "Christina or Amber get hurt/fall",
      /* 13 */ "Amber mentions she's hungry",
      /* 14 */ "Christina steals joke/line from chat",
      /* 15 */ "Krispy gets fired",
      /* 16 */ "Christina says \"Let's go!\" & claps",
      /* 17 */ "Amber does a fireball-farts",
      /* 18 */ "Christina or Amber says \"I'm gonna bug out\"",
      /* 19 */ "Popper!",
      /* 20 */ "Christina tells mod to time someone out",
      /* 21 */ "Free cross tile",
      /* 22 */ "Christina baby voice to Captain",
      /* 23 */ "Someone says \"Gorgeous\"",
      /* 24 */ "Another free tile :)"
    ]
  },

  caption: {
    /* Images live in games/caption/images/ and are shown IN THIS ORDER.
       The first one is the example round; the rest are Round 1, Round 2, ... */
    images: [
      "01.png", "02.png", "03.png", "04.png", "05.png",
      "06.png", "07.png", "08.png", "09.png", "10.png"
    ],
    /* Shown under the typing box during the example round. */
    exampleCaption: "When I hear someone is ordering McDonalds",

    submitSeconds: 30,      // typing time once you press START
    finalists: 8,           // answers shown on screen
    maxLength: 100,         // longest caption allowed

    /* ---- automatic picking ---- */
    similarity: 0.60,       // 60%+ alike = the same joke, only the first one counts
    minScore: 60,           // answers below this are only used if there aren't 8 better ones
    minWords: 3,            // anything shorter is dropped

    /* Whole words only (plurals included) — "ring" blocks "rings" but not "bring". */
    blocklist: [
      "nigga", "nigger", "ex", "lag", "lagging", "trump", "israel",
      "palestine", "engagement", "ring", "birthday", "gift"
    ],
    /* These are also caught when disguised: n1gga, n i g g a, n.i.g.g.a ... */
    slurs: [ "nigga", "nigger" ]
  }


};
