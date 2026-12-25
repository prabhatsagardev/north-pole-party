/* Curated 10-Question Smart "This or That" Decks (EXACTLY 2 rich visual options each!)
 * Instant zero-typing quiz creation — optional Swap & Edit still available for creators.
 */
window.QUIZ_SUGGESTIONS = {
  MAX_QUESTIONS: 10,
  stickers: [
    '🌹','💐','💋','❤️','💖','🥰','😍','🔥','😂','🤪','🎉','🎁','🎄','✨','👑','☕',
    '🍕','🍜','🍦','🍫','🎬','🚗','✈️','🌙','⭐','📸','🎧','💤','💸','🐶','🐱','🏖️','⛰️','🎮','🍳','🛍️'
  ],

  friends: [
    {
      q: "Late-night craving — pick my weakness! 🌙",
      hint: "I order this every single weekend.",
      opts: [
        { text: "Spicy Noodles", sticker: "🍜", bg: "linear-gradient(155deg,#ff6b3d,#8c1f28)", accent: "#ffd452" },
        { text: "Cheesy Pizza",  sticker: "🍕", bg: "linear-gradient(155deg,#ffb020,#8f2d14)", accent: "#fff0a6" }
      ]
    },
    {
      q: "Dream winter escape with the squad?",
      hint: "Think cozy vibes & epic views.",
      opts: [
        { text: "Snowy Mountains", sticker: "⛰️", bg: "linear-gradient(155deg,#38bdf8,#1e3a8a)", accent: "#bae6fd" },
        { text: "Warm Beach Trip", sticker: "🏖️", bg: "linear-gradient(155deg,#2dd4bf,#0f4c5c)", accent: "#fef08a" }
      ]
    },
    {
      q: "My actual morning personality?",
      hint: "Be brutally honest 😂",
      opts: [
        { text: "Early Bird", sticker: "☀️", bg: "linear-gradient(155deg,#fbbf24,#b45309)", accent: "#fff7c2" },
        { text: "Snooze Legend", sticker: "💤", bg: "linear-gradient(155deg,#6366f1,#312e81)", accent: "#c7d2fe" }
      ]
    },
    {
      q: "What drink wins every single time?",
      hint: "Hot or cold, I never say no.",
      opts: [
        { text: "Hot Coffee / Tea", sticker: "☕", bg: "linear-gradient(155deg,#b45309,#451a03)", accent: "#fde68a" },
        { text: "Iced Shake / Boba", sticker: "🧋", bg: "linear-gradient(155deg,#ec4899,#6b21a8)", accent: "#fbcfe8" }
      ]
    },
    {
      q: "Pick my true role in the friend group!",
      hint: "Every trip proves this.",
      opts: [
        { text: "Trip Photographer", sticker: "📸", bg: "linear-gradient(155deg,#10b981,#064e3b)", accent: "#a7f3d0" },
        { text: "Aux / DJ Boss",     sticker: "🎧", bg: "linear-gradient(155deg,#8b5cf6,#3b0764)", accent: "#ddd6fe" }
      ]
    },
    {
      q: "Which pet would I adopt immediately?",
      hint: "Pure instant heart-melt!",
      opts: [
        { text: "Playful Dog", sticker: "🐶", bg: "linear-gradient(155deg,#f59e0b,#78350f)", accent: "#fef3c7" },
        { text: "Chill Cat",   sticker: "🐱", bg: "linear-gradient(155deg,#f472b6,#831843)", accent: "#fce7f3" }
      ]
    },
    {
      q: "Friday night plan — what do I pick?",
      hint: "My battery level tells all.",
      opts: [
        { text: "Movie & Couch", sticker: "🎬", bg: "linear-gradient(155deg,#ef4444,#450a0a)", accent: "#fecaca" },
        { text: "Party Out!",    sticker: "🎉", bg: "linear-gradient(155deg,#a855f7,#be185d)", accent: "#f5d0fe" }
      ]
    },
    {
      q: "Best surprise Christmas gift for me?",
      hint: "Way better than socks!",
      opts: [
        { text: "Surprise Trip", sticker: "✈️", bg: "linear-gradient(155deg,#0ea5e9,#0c4a6e)", accent: "#bae6fd" },
        { text: "Cool Tech",     sticker: "🎮", bg: "linear-gradient(155deg,#22c55e,#14532d)", accent: "#bbf7d0" }
      ]
    },
    {
      q: "What annoys me way faster?",
      hint: "Instant side-eye trigger!",
      opts: [
        { text: "Left On Read", sticker: "📱", bg: "linear-gradient(155deg,#f43f5e,#4c0519)", accent: "#fecdd3" },
        { text: "Late Friends", sticker: "⏰", bg: "linear-gradient(155deg,#fb923c,#7c2d12)", accent: "#ffedd5" }
      ]
    },
    {
      q: "Sweet tooth finale — pick one!",
      hint: "You can only save one plate.",
      opts: [
        { text: "Chocolate Cake", sticker: "🍫", bg: "linear-gradient(155deg,#92400e,#291306)", accent: "#fed7aa" },
        { text: "Ice Cream",      sticker: "🍦", bg: "linear-gradient(155deg,#38bdf8,#6d28d9)", accent: "#e0f2fe" }
      ]
    }
  ],

  couple: [
    {
      q: "Our dream Christmas date night? 🌹",
      hint: "Close your eyes & picture us.",
      opts: [
        { text: "Candlelight Dinner", sticker: "🌹", bg: "linear-gradient(155deg,#e11d48,#4c0519)", accent: "#fecdd3" },
        { text: "Cozy Movie Blanket", sticker: "🎬", bg: "linear-gradient(155deg,#7c3aed,#2e1065)", accent: "#ddd6fe" }
      ]
    },
    {
      q: "If I'm mad, what melts me fastest? 🥺",
      hint: "Works 100% of the time!",
      opts: [
        { text: "Tight Hug & Kiss", sticker: "💋", bg: "linear-gradient(155deg,#f43f5e,#881337)", accent: "#ffe4e6" },
        { text: "Favorite Food",    sticker: "🍕", bg: "linear-gradient(155deg,#f59e0b,#7c2d12)", accent: "#fef3c7" }
      ]
    },
    {
      q: "Who says 'I Love You' first?",
      hint: "Think about our chats!",
      opts: [
        { text: "Me (Creator)", sticker: "🥰", bg: "linear-gradient(155deg,#ec4899,#701a75)", accent: "#fce7f3" },
        { text: "You (Partner)", sticker: "😍", bg: "linear-gradient(155deg,#fb7185,#881337)", accent: "#ffe4e6" }
      ]
    },
    {
      q: "Our perfect Sunday morning together?",
      hint: "Zero alarms allowed.",
      opts: [
        { text: "Cuddle & Sleep In", sticker: "💤", bg: "linear-gradient(155deg,#818cf8,#312e81)", accent: "#e0e7ff" },
        { text: "Cute Café Date",    sticker: "☕", bg: "linear-gradient(155deg,#d97706,#451a03)", accent: "#fde68a" }
      ]
    },
    {
      q: "If we escaped tonight, where to?",
      hint: "Pack one bag!",
      opts: [
        { text: "Snowy Cabin",  sticker: "⛰️", bg: "linear-gradient(155deg,#38bdf8,#1e3a8a)", accent: "#bae6fd" },
        { text: "Sunset Beach", sticker: "🏖️", bg: "linear-gradient(155deg,#fb7185,#b45309)", accent: "#ffedd5" }
      ]
    },
    {
      q: "More romantic gesture?",
      hint: "Straight to the heart.",
      opts: [
        { text: "Red Roses Bouquet", sticker: "💐", bg: "linear-gradient(155deg,#be123c,#4c0519)", accent: "#fecdd3" },
        { text: "Handwritten Note",  sticker: "💌", bg: "linear-gradient(155deg,#f472b6,#6b21a8)", accent: "#fae8ff" }
      ]
    },
    {
      q: "Our midnight adventure vibe?",
      hint: "Just the two of us.",
      opts: [
        { text: "Long Night Drive", sticker: "🚗", bg: "linear-gradient(155deg,#0ea5e9,#1e1b4b)", accent: "#bae6fd" },
        { text: "Stargazing Walk",  sticker: "🌙", bg: "linear-gradient(155deg,#6366f1,#0f172a)", accent: "#e0e7ff" }
      ]
    },
    {
      q: "What's my cutest habit?",
      hint: "Admit it softly 😊",
      opts: [
        { text: "Playful Teasing", sticker: "🤪", bg: "linear-gradient(155deg,#f97316,#7c2d12)", accent: "#ffedd5" },
        { text: "Extra Caring",    sticker: "💖", bg: "linear-gradient(155deg,#ec4899,#831843)", accent: "#fce7f3" }
      ]
    },
    {
      q: "Couple activity challenge?",
      hint: "Winner gets a kiss!",
      opts: [
        { text: "Cook Together",  sticker: "🍳", bg: "linear-gradient(155deg,#f59e0b,#78350f)", accent: "#fef3c7" },
        { text: "Couple Photos",  sticker: "📸", bg: "linear-gradient(155deg,#10b981,#064e3b)", accent: "#a7f3d0" }
      ]
    },
    {
      q: "Forever favorite moment?",
      hint: "Pick what feels like home.",
      opts: [
        { text: "Warm Forehead Kiss", sticker: "❤️", bg: "linear-gradient(155deg,#e11d48,#500724)", accent: "#ffe4e6" },
        { text: "Laughing Together",  sticker: "✨", bg: "linear-gradient(155deg,#eab308,#713f12)", accent: "#fef9c3" }
      ]
    }
  ],

  // Extra smart backup questions when creator taps "Swap Question"
  extrasFriends: [
    {
      q: "If I won $1,000 today, first move?",
      hint: "No saving allowed!",
      opts: [
        { text: "Fancy Dinner", sticker: "🍽️", bg: "linear-gradient(155deg,#d97706,#451a03)", accent: "#fde68a" },
        { text: "Shopping Spree", sticker: "🛍️", bg: "linear-gradient(155deg,#ec4899,#701a75)", accent: "#fbcfe8" }
      ]
    },
    {
      q: "My phone battery is usually at?",
      hint: "Living dangerously!",
      opts: [
        { text: "Always 80%+", sticker: "🔋", bg: "linear-gradient(155deg,#22c55e,#14532d)", accent: "#bbf7d0" },
        { text: "Living at 4%", sticker: "⚡", bg: "linear-gradient(155deg,#ef4444,#7f1d1d)", accent: "#fecaca" }
      ]
    }
  ],
  extrasCouple: [
    {
      q: "Who falls asleep first on call?",
      hint: "Caught snoring softly!",
      opts: [
        { text: "Me First", sticker: "😴", bg: "linear-gradient(155deg,#6366f1,#1e1b4b)", accent: "#c7d2fe" },
        { text: "You First", sticker: "🌙", bg: "linear-gradient(155deg,#a855f7,#3b0764)", accent: "#e9d5ff" }
      ]
    },
    {
      q: "Secret love language?",
      hint: "How I feel closest to you.",
      opts: [
        { text: "Holding Hands", sticker: "🤝", bg: "linear-gradient(155deg,#fb7185,#881337)", accent: "#ffe4e6" },
        { text: "Sweet Texts",   sticker: "💬", bg: "linear-gradient(155deg,#38bdf8,#1e3a8a)", accent: "#bae6fd" }
      ]
    }
  ],

  couplePrizes: [
    "Unlimited Kisses + Movie Date 💋🎬",
    "Candlelight Dinner + Roses 🌹🕯️",
    "Surprise Gift Box Tomorrow 🎁✨",
    "Ice Cream + Late-Night Drive 🍦🚗"
  ],
  friendsPrizes: [
    "Squad Crown + Free Coffee ☕👑",
    "Free Pizza Night 🍕",
    "Official Bestie Trophy 🏆",
    "Group Chat Admin for a Day 📸"
  ]
};
