// Everything you can buy and do in the life simulation.
export const HOUSES = [
  { k: "studio", n: "Cosy studio apartment", price: 250, rooms: ["living", "bedroom", "kitchen", "baby"], wall: "#F3E9DC", floor: "#C9A27E", desc: "Small, warm, and yours. One big room split into corners.", area: "Yaba, Lagos", beds: 1, img: "🏢" },
  { k: "bungalow", n: "Garden bungalow", price: 450, rooms: ["living", "bedroom", "kitchen", "baby"], wall: "#EDE6F2", floor: "#B98B63", desc: "A little garden, a big living room and a proper baby room.", area: "Lekki, Lagos", beds: 2, img: "🏡" },
  { k: "duplex", n: "Modern duplex", price: 1200, rooms: ["living", "bedroom", "kitchen", "baby"], wall: "#E6EEF2", floor: "#9C7B5B", desc: "Two floors, big windows, a balcony for sunsets.", area: "Ikoyi, Lagos", beds: 3, img: "🏘️" },
  { k: "villa", n: "Beach villa", price: 2500, rooms: ["living", "bedroom", "kitchen", "baby"], wall: "#F5F1E8", floor: "#D8C3A0", desc: "Ocean views from every room. The dream.", area: "Eko Atlantic", beds: 4, img: "🏖️" },
];
export const ROOMS = {
  living: { n: "Living room", e: "🛋️" }, bedroom: { n: "Bedroom", e: "🛏️" }, kitchen: { n: "Kitchen", e: "🍳" }, baby: { n: "Baby's room", e: "🧸" },
};

// Furniture & decor. `room` is where "Set up everything" puts it. `act` makes it interactive.
export const FURNITURE = [
  { k: "sofa", n: "Velvet sofa", e: "🛋️", price: 60, room: "living", size: 2.2, act: "sit", dept: "furniture" },
  { k: "tv", n: "Smart TV", e: "📺", price: 75, room: "living", size: 1.6, act: "tv", dept: "furniture", wall: true },
  { k: "coffee", n: "Coffee table", e: "🪵", price: 20, room: "living", size: 1.1, dept: "furniture" },
  { k: "armchair", n: "Armchair", e: "🪑", price: 30, room: "living", size: 1.3, act: "sit", dept: "furniture" },
  { k: "bed", n: "King size bed", e: "🛏️", price: 80, room: "bedroom", size: 2.4, act: "bed", dept: "furniture" },
  { k: "wardrobe", n: "Wardrobe", e: "🚪", price: 45, room: "bedroom", size: 1.8, act: "wardrobe", dept: "furniture" },
  { k: "mirror", n: "Standing mirror", e: "🪞", price: 20, room: "bedroom", size: 1.3, dept: "decor" },
  { k: "crib", n: "Baby crib", e: "🛏️", price: 40, room: "baby", size: 1.6, act: "crib", dept: "furniture" },
  { k: "rocking", n: "Rocking horse", e: "🐴", price: 15, room: "baby", size: 1.1, dept: "decor" },
  { k: "teddybig", n: "Giant teddy", e: "🧸", price: 10, room: "baby", size: 1.2, dept: "decor" },
  { k: "fridge", n: "Fridge", e: "🧊", price: 55, room: "kitchen", size: 1.8, act: "fridge", dept: "furniture" },
  { k: "stove", n: "Stove", e: "🍳", price: 45, room: "kitchen", size: 1.4, act: "cook", dept: "furniture" },
  { k: "table", n: "Dining table", e: "🍽️", price: 35, room: "kitchen", size: 1.5, act: "sit", dept: "furniture" },
  { k: "plant", n: "Monstera plant", e: "🪴", price: 10, room: "living", size: 1.3, act: "water", dept: "decor" },
  { k: "lamp", n: "Floor lamp", e: "🪔", price: 10, room: "living", size: 1.1, act: "lamp", dept: "decor" },
  { k: "candles", n: "Candles", e: "🕯️", price: 5, room: "bedroom", size: 0.8, act: "candles", dept: "decor" },
  { k: "art", n: "Wall art", e: "🖼️", price: 15, room: "living", size: 1.2, dept: "decor", wall: true },
  { k: "photo", n: "Our photo frame", e: "🖼️", price: 10, room: "bedroom", size: 0.9, dept: "decor", wall: true },
  { k: "rug", n: "Fluffy rug", e: "🟫", price: 20, room: "living", size: 2, dept: "decor", floor: true },
  { k: "flowers", n: "Fresh flowers", e: "💐", price: 10, room: "kitchen", size: 0.9, dept: "decor" },
  { k: "speaker", n: "Speaker", e: "🔊", price: 20, room: "living", size: 0.9, act: "music", dept: "furniture" },
  { k: "trash", n: "Trash bin", e: "🗑️", price: 5, room: "kitchen", size: 0.9, act: "trash", dept: "furniture" },
];
export const GROCERIES = [
  { k: "rice", n: "Rice", e: "🍚", price: 6 }, { k: "tomato", n: "Tomatoes", e: "🍅", price: 4 }, { k: "pepper", n: "Peppers", e: "🌶️", price: 3 },
  { k: "onion", n: "Onions", e: "🧅", price: 2 }, { k: "chicken", n: "Chicken", e: "🍗", price: 9 }, { k: "eggs", n: "Eggs", e: "🥚", price: 4 },
  { k: "flour", n: "Flour", e: "🌾", price: 3 }, { k: "milk", n: "Milk", e: "🥛", price: 3 }, { k: "plantain", n: "Plantain", e: "🍌", price: 3 },
  { k: "pasta", n: "Pasta", e: "🍝", price: 4 }, { k: "cheese", n: "Cheese", e: "🧀", price: 5 }, { k: "wine", n: "Wine", e: "🍷", price: 12 },
  { k: "icecream", n: "Ice cream", e: "🍨", price: 6 }, { k: "popcorn", n: "Popcorn", e: "🍿", price: 3 }, { k: "bread", n: "Bread", e: "🍞", price: 3 },
];
export const RECIPES = [
  { k: "jollof", n: "Party jollof", e: "🥘", needs: ["rice", "tomato", "pepper", "onion", "chicken"], steps: ["Wash the rice 🍚", "Blend tomatoes & peppers 🍅", "Fry the onions 🧅", "Stir in the rice 🥄", "Fry the chicken 🍗", "Plate it up 🍽️"] },
  { k: "pancakes", n: "Sunday pancakes", e: "🥞", needs: ["flour", "eggs", "milk"], steps: ["Crack the eggs 🥚", "Whisk the batter 🥣", "Heat the pan 🔥", "Flip! 🥞", "Stack & serve 🍯"] },
  { k: "pasta", n: "Cheesy pasta", e: "🍝", needs: ["pasta", "tomato", "cheese"], steps: ["Boil water 💧", "Cook the pasta 🍝", "Make the sauce 🍅", "Add cheese 🧀", "Serve with love 💗"] },
  { k: "dodo", n: "Dodo & eggs", e: "🍳", needs: ["plantain", "eggs", "onion"], steps: ["Slice the plantain 🍌", "Fry the dodo 🔥", "Whisk eggs with onions 🥚", "Plate it up 🍽️"] },
];
export const CLOTHES = [
  { k: "tee", n: "Comfy tee", slot: "top", c: "#F5F5F5", price: 0 }, { k: "hoodie", n: "Hoodie", slot: "top", c: "#6B7FD7", price: 0 },
  { k: "shirt", n: "Linen shirt", slot: "top", c: "#E8D9C4", price: 30 }, { k: "blouse", n: "Silk blouse", slot: "top", c: "#F0506E", price: 35 },
  { k: "suit", n: "Black suit", slot: "top", c: "#1F2933", price: 90, suit: true }, { k: "crop", n: "Crop top", slot: "top", c: "#FFD23F", price: 25 },
  { k: "jeans", n: "Jeans", slot: "bottom", c: "#3B5B92", price: 0 }, { k: "shorts", n: "Shorts", slot: "bottom", c: "#C9A27E", price: 0, short: true },
  { k: "trousers", n: "Tailored trousers", slot: "bottom", c: "#2B2B2B", price: 40 }, { k: "skirt", n: "Pleated skirt", slot: "bottom", c: "#B4233C", price: 35, skirt: true },
  { k: "reddress", n: "Red dinner dress", slot: "dress", c: "#C8102E", price: 120 }, { k: "sundress", n: "Floral sundress", slot: "dress", c: "#FFB3C7", price: 70 },
  { k: "gown", n: "Evening gown", slot: "dress", c: "#1E1B4B", price: 160 }, { k: "ankara", n: "Ankara dress", slot: "dress", c: "#F59E0B", price: 90, pattern: true },
  { k: "agbada", n: "Agbada", slot: "dress", c: "#F5F1E8", price: 140, agbada: true }, { k: "pjs", n: "Pyjamas", slot: "dress", c: "#C7D2FE", price: 25 },
];
export const RIDES = [
  { k: "bolt", n: "Economy ride", e: "🚗", price: 8, color: "#34D399", eta: "3 min" },
  { k: "comfort", n: "Comfort", e: "🚙", price: 15, color: "#60A5FA", eta: "4 min" },
  { k: "lux", n: "Luxury", e: "🚘", price: 35, color: "#111827", eta: "6 min" },
];
export const OUTINGS = [
  { k: "movie", n: "Movie night", e: "🎬", desc: "Cinema, popcorn, holding hands in the dark", venue: "cinema" },
  { k: "fancy", n: "Fancy dinner", e: "🍷", desc: "Candles, a chef's menu, dress to impress", venue: "restaurant" },
  { k: "cafe", n: "Casual café date", e: "☕", desc: "Lattes, cake and long talks", venue: "cafe" },
  { k: "picnic", n: "Picnic in the park", e: "🧺", desc: "Blanket, snacks, sunset, cloud spotting", venue: "park" },
  { k: "beach", n: "Beach sunset", e: "🌅", desc: "Toes in the sand, waves, golden hour", venue: "beach" },
];
export const MOVIES = [
  { k: "rom", n: "Love in Lagos", g: "Romance", bg: ["#F0506E", "#7C3AED"] }, { k: "act", n: "Night Run", g: "Action", bg: ["#111827", "#DC2626"] },
  { k: "com", n: "The Wedding Planner's Mess", g: "Comedy", bg: ["#F59E0B", "#10B981"] }, { k: "hor", n: "Don't Open the Door", g: "Horror", bg: ["#0F172A", "#475569"] },
  { k: "ani", n: "Little Lovebirds", g: "Animation", bg: ["#38BDF8", "#F472B6"] },
];
export const MENU = {
  restaurant: [{ k: "steak", n: "Ribeye steak", e: "🥩", price: 30 }, { k: "salmon", n: "Grilled salmon", e: "🐟", price: 28 }, { k: "pastaf", n: "Truffle pasta", e: "🍝", price: 22 }, { k: "wineg", n: "Glass of wine", e: "🍷", price: 10 }, { k: "mocktail", n: "Mocktail", e: "🍹", price: 7 }, { k: "lava", n: "Chocolate lava cake", e: "🍫", price: 12 }],
  cafe: [{ k: "latte", n: "Latte", e: "☕", price: 5 }, { k: "matcha", n: "Matcha", e: "🍵", price: 6 }, { k: "cake", n: "Red velvet cake", e: "🍰", price: 7 }, { k: "croissant", n: "Croissant", e: "🥐", price: 4 }, { k: "smoothie", n: "Berry smoothie", e: "🥤", price: 6 }],
  cinema: [{ k: "popcornb", n: "Big popcorn", e: "🍿", price: 6 }, { k: "soda", n: "Soda", e: "🥤", price: 3 }, { k: "nachos", n: "Nachos", e: "🧀", price: 5 }, { k: "candy", n: "Candy", e: "🍬", price: 2 }],
  park: [{ k: "sandw", n: "Sandwiches", e: "🥪", price: 5 }, { k: "straw", n: "Strawberries", e: "🍓", price: 4 }, { k: "lemon", n: "Lemonade", e: "🍋", price: 3 }, { k: "grape", n: "Grapes", e: "🍇", price: 3 }],
  beach: [{ k: "coco", n: "Coconut", e: "🥥", price: 4 }, { k: "suya", n: "Suya", e: "🍢", price: 6 }, { k: "chapman", n: "Chapman", e: "🍹", price: 5 }, { k: "corn", n: "Roasted corn", e: "🌽", price: 3 }],
};
export const SKINS = ["#FBE0CF", "#F1C4A0", "#D9A07A", "#B07850", "#8A5A3B", "#5E3B26"];
export const HAIR_COLORS = ["#1A1210", "#3B2416", "#7A4A28", "#D9A35B", "#B5452A", "#E9E3DA"];
export const HAIR_STYLES = [
  { k: "afro", l: "Afro" }, { k: "long", l: "Long" }, { k: "braids", l: "Braids" }, { k: "bun", l: "Bun" },
  { k: "short", l: "Short" }, { k: "fade", l: "Low cut" }, { k: "curly", l: "Curly" }, { k: "locs", l: "Locs" },
];
