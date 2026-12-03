export type GameZoneCategoryKey =
  | 'racing'
  | 'action'
  | 'shooting'
  | 'puzzle'
  | 'sports'
  | 'arcade'
  | 'multiplayer'
  | 'adventure'
  | 'strategy'
  | 'kids';

export type GameZoneProviderKey = 'gamedistribution' | 'playgama' | 'itchio';

export interface SeedGameZoneGame {
  id: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  category: GameZoneCategoryKey;
  provider: GameZoneProviderKey;
  providerGameId: string;
  thumbnailUrl: string;
  embedUrl: string;
  attributionText: string;
  instructionsEn: string;
  instructionsBn: string;
  accessTier: 'free' | 'premium';
  featured: boolean;
  mobileSupported: boolean;
  requiresLandscape: boolean;
  aspectRatio: string;
  sortOrder: number;
}

export interface SeedGameZonePackage {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  durationDays: number;
  priceBdt: number;
  badgeTextEn: string;
  badgeTextBn: string;
  featuresEn: string[];
  featuresBn: string[];
  sortOrder: number;
}

export const DEFAULT_GAME_ZONE_PACKAGES: SeedGameZonePackage[] = [
  {
    id: 'gz_pkg_weekly',
    slug: 'weekly',
    nameEn: 'Weekly Game Pass',
    nameBn: 'সাপ্তাহিক গেম পাস',
    durationDays: 7,
    priceBdt: 50,
    badgeTextEn: 'Starter Pass',
    badgeTextBn: 'স্টার্টার পাস',
    featuresEn: [
      '7 days unlimited play across all premium games',
      'Instant browser & mobile touch gameplay',
      'Ad-free embedded Digital Hub player',
    ],
    featuresBn: [
      '৭ দিন সব প্রিমিয়াম গেমে আনলিমিটেড অ্যাক্সেস',
      'ব্রাউজার ও মোবাইলে তাৎক্ষণিক টাচ গেমপ্লে',
      'নিজস্ব ফাস্ট প্লেয়ার ও ফেভারিট সেভ সুবিধা',
    ],
    sortOrder: 1,
  },
  {
    id: 'gz_pkg_monthly',
    slug: 'monthly',
    nameEn: 'Monthly Pro Pass',
    nameBn: 'মাসিক প্রো পাস',
    durationDays: 30,
    priceBdt: 150,
    badgeTextEn: 'Most Popular',
    badgeTextBn: 'সবচেয়ে জনপ্রিয়',
    featuresEn: [
      '30 days full access to all 10 game categories',
      'Priority access to newly added HTML5 titles',
      'Mobile landscape & fullscreen game mode',
    ],
    featuresBn: [
      '৩০ দিন ১০টি ক্যাটাগরির সব গেমে সম্পূর্ণ অ্যাক্সেস',
      'নতুন যুক্ত হওয়া সব প্রিমিয়াম গেমে প্রায়োরিটি প্লে',
      'মোবাইল ল্যান্ডস্কেপ ও ফুলস্ক্রিন গেমিং মোড',
    ],
    sortOrder: 2,
  },
  {
    id: 'gz_pkg_3months',
    slug: '3_months',
    nameEn: '3 Months Value Pass',
    nameBn: '৩ মাস ভ্যালু পাস',
    durationDays: 90,
    priceBdt: 399,
    badgeTextEn: 'Save 11%',
    badgeTextBn: '১১% সাশ্রয়',
    featuresEn: [
      '90 days uninterrupted Premium Game Zone access',
      'Tracks recently played & favorite library',
      'Best value quarterly membership',
    ],
    featuresBn: [
      '৯০ দিন নিরবচ্ছিন্ন প্রিমিয়াম গেম জোন মেম্বারশিপ',
      'ফেভারিট ও রিসেন্ট প্লেড হিস্টোরি সিঙ্ক',
      'সাশ্রয়ী কোয়ার্টারলি সাবস্ক্রিপশন',
    ],
    sortOrder: 3,
  },
  {
    id: 'gz_pkg_yearly',
    slug: 'yearly',
    nameEn: 'Yearly VIP Pass',
    nameBn: 'বার্ষিক ভিআইপি পাস',
    durationDays: 365,
    priceBdt: 1299,
    badgeTextEn: 'Best Deal',
    badgeTextBn: 'সেরা অফার',
    featuresEn: [
      '365 days VIP access to every licensed HTML5 game',
      'Lowest monthly cost across the entire platform',
      'Includes all future Game Zone catalog expansions',
    ],
    featuresBn: [
      '৩৬৫ দিন সব লাইসেন্সকৃত গেমে ভিআইপি অ্যাক্সেস',
      'সর্বনিম্ন মাসিক খরচে পুরো বছরের গেমিং',
      'ভবিষ্যতে যুক্ত হওয়া সব গেমে অটো-অ্যাক্সেস',
    ],
    sortOrder: 4,
  },
];

// Every item below was empirically verified against GameDistribution catalog + HEAD 200 (iframe & 512x384 thumb)
export const DEFAULT_GAME_ZONE_GAMES: SeedGameZoneGame[] = [
  {
    id: 'gz_turbo_traffic',
    slug: 'turbo-traffic',
    titleEn: 'Turbo Traffic',
    titleBn: 'টার্বো ট্র্যাফিক রেসিং',
    descriptionEn:
      'Dodge busy highway lanes at full throttle, collect nitro boosts, and beat top speed records.',
    descriptionBn:
      'ব্যস্ত হাইওয়ের ট্র্যাফিক পাশ কাটিয়ে দ্রুত গতিতে গাড়ি চালান ও নাইট্রো সংগ্রহ করুন।',
    category: 'racing',
    provider: 'gamedistribution',
    providerGameId: '0e567541f8fc471bb13ddebc0ee6351c',
    thumbnailUrl: 'https://img.gamedistribution.com/0e567541f8fc471bb13ddebc0ee6351c-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/0e567541f8fc471bb13ddebc0ee6351c/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap left/right on touch screens or use A/D / Arrow keys to steer and dodge traffic.',
    instructionsBn: 'টাচ স্ক্রিনে বাম/ডান ট্যাপ করুন অথবা কীবোর্ডের Arrow কী ব্যবহার করে গাড়ি চালান।',
    accessTier: 'free',
    featured: true,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 1,
  },
  {
    id: 'gz_tiny_drifterz',
    slug: 'tiny-drifterz',
    titleEn: 'Tiny Drifterz',
    titleBn: 'টিনি ড্রিফটার্জ',
    descriptionEn:
      'Master precision corner drifts across tight circuits and leave rival racers in the dust.',
    descriptionBn:
      'চ্যালেঞ্জিং বাঁকে নিখুঁত ড্রিফট করে প্রতিদ্বন্দ্বীদের পেছনে ফেলে চ্যাম্পিয়ন হন।',
    category: 'racing',
    provider: 'gamedistribution',
    providerGameId: '84c2cc4d30de48cea65045219680bf8b',
    thumbnailUrl: 'https://img.gamedistribution.com/84c2cc4d30de48cea65045219680bf8b-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/84c2cc4d30de48cea65045219680bf8b/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Hold touch or Spacebar into corners to initiate smooth high-speed drifts.',
    instructionsBn: 'বাঁকে প্রবেশের সময় স্ক্রিন ধরে রাখুন অথবা Spacebar চেপে ড্রিফট করুন।',
    accessTier: 'premium',
    featured: true,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 2,
  },
  {
    id: 'gz_warlord',
    slug: 'warlord',
    titleEn: 'Warlord Arena',
    titleBn: 'ওয়ারলর্ড অ্যারেনা',
    descriptionEn:
      'Command your warrior hero through wave-based combat arenas, upgrade armor, and conquer bosses.',
    descriptionBn:
      'যুদ্ধক্ষেত্রে শত্রুদের পরাজিত করে অস্ত্র আপগ্রেড করুন এবং বসদের পরাস্ত করুন।',
    category: 'action',
    provider: 'gamedistribution',
    providerGameId: '430f69f075844383ad3aad6bd16814d7',
    thumbnailUrl: 'https://img.gamedistribution.com/430f69f075844383ad3aad6bd16814d7-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/430f69f075844383ad3aad6bd16814d7/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Drag virtual joystick on mobile or use WASD + Mouse to fight and upgrade gear.',
    instructionsBn: 'মোবাইলে জয়স্টিক ড্র্যাগ করুন বা WASD + মাউস দিয়ে যুদ্ধ ও আপগ্রেড করুন।',
    accessTier: 'premium',
    featured: true,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 3,
  },
  {
    id: 'gz_jelly_sandbox',
    slug: 'jelly-sandbox-playground',
    titleEn: 'Jelly Sandbox Playground',
    titleBn: 'জেলি স্যান্ডবক্স প্লেগ্রাউন্ড',
    descriptionEn:
      'Physics-driven action sandbox where you spawn contraptions, test impacts, and smash obstacles.',
    descriptionBn:
      'ফিজিক্স-ভিত্তিক অ্যাকশন স্যান্ডবক্সে বিভিন্ন অবজেক্ট তৈরি করে মজার চ্যালেঞ্জ খেলুন।',
    category: 'action',
    provider: 'gamedistribution',
    providerGameId: '9ddd6780bfbc4ffba2932a30b625e6de',
    thumbnailUrl: 'https://img.gamedistribution.com/9ddd6780bfbc4ffba2932a30b625e6de-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/9ddd6780bfbc4ffba2932a30b625e6de/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap and drag tools from the spawn bar to build, launch, and interact.',
    instructionsBn: 'টুলবার থেকে আইটেম ট্যাপ ও ড্র্যাগ করে স্যান্ডবক্সে অ্যাকশন তৈরি করুন।',
    accessTier: 'premium',
    featured: false,
    mobileSupported: true,
    requiresLandscape: false,
    aspectRatio: '4:3',
    sortOrder: 4,
  },
  {
    id: 'gz_desert_heli_strike',
    slug: 'desert-heli-strike-3d',
    titleEn: 'Desert Heli Strike 3D: Gunship',
    titleBn: 'ডেজার্ট হেলি স্ট্রাইক ৩ডি',
    descriptionEn:
      'Pilot an armored attack gunship across desert missions, locking onto convoys with rockets and cannons.',
    descriptionBn:
      'আধুনিক অ্যাটাক হেলিকপ্টার নিয়ে মরুভূমির মিশনে শত্রু ঘাঁটি ধ্বংস করুন।',
    category: 'shooting',
    provider: 'gamedistribution',
    providerGameId: 'edc096ebe3da4ecb9291ae1ec770fcd9',
    thumbnailUrl: 'https://img.gamedistribution.com/edc096ebe3da4ecb9291ae1ec770fcd9-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/edc096ebe3da4ecb9291ae1ec770fcd9/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Drag to aim reticle and tap fire buttons for gatling gun and guided missiles.',
    instructionsBn: 'টার্গেট লক করতে স্ক্রিনে ড্র্যাগ করুন এবং ফায়ার বাটনে ট্যাপ করে মিসাইল ছুঁড়ুন।',
    accessTier: 'premium',
    featured: true,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '4:3',
    sortOrder: 5,
  },
  {
    id: 'gz_blockcraft_shooter',
    slug: 'blockcraft-shooter-2027',
    titleEn: 'Blockcraft Shooter 2027',
    titleBn: 'ব্লকক্রাফট শুটার ২০২৭',
    descriptionEn:
      'Fast-paced voxel FPS arena combat featuring unlockable rifles, tactical cover, and sharp aim challenges.',
    descriptionBn:
      'ভক্সেল স্টাইল ফার্স্ট-পার্সন শুটার গেমে দ্রুত অ্যাকশন ও টার্গেট শুটিং খেলুন।',
    category: 'shooting',
    provider: 'gamedistribution',
    providerGameId: '8a55110e61c0493f8fa2566b74e85454',
    thumbnailUrl: 'https://img.gamedistribution.com/8a55110e61c0493f8fa2566b74e85454-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/8a55110e61c0493f8fa2566b74e85454/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Use WASD + Mouse on desktop or on-screen touch controls to move and fire.',
    instructionsBn: 'ডেস্কটপে WASD + মাউস বা মোবাইলে অন-স্ক্রিন বাটন দিয়ে খেলুন।',
    accessTier: 'premium',
    featured: false,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:10',
    sortOrder: 6,
  },
  {
    id: 'gz_block_drop_3d',
    slug: 'block-drop-3d-block-jam',
    titleEn: 'Block Drop 3D Block Jam',
    titleBn: 'ব্লক ড্রপ ৩ডি পাজল',
    descriptionEn:
      'Slide colorful 3D blocks into matching gates before time runs out in this crisp brain teaser.',
    descriptionBn:
      'সময় শেষ হওয়ার আগে রঙিন ৩ডি ব্লকগুলো সঠিক গেটে মিলিয়ে লেভেল জিতুন।',
    category: 'puzzle',
    provider: 'gamedistribution',
    providerGameId: 'c2f80447776248549dcf7481ca4ab409',
    thumbnailUrl: 'https://img.gamedistribution.com/c2f80447776248549dcf7481ca4ab409-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/c2f80447776248549dcf7481ca4ab409/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap and drag colored blocks along open paths toward matching exit gates.',
    instructionsBn: 'রঙিন ব্লক ট্যাপ ও স্লাইড করে একই রঙের গেটের দিকে নিয়ে যান।',
    accessTier: 'free',
    featured: true,
    mobileSupported: true,
    requiresLandscape: false,
    aspectRatio: '4:3',
    sortOrder: 7,
  },
  {
    id: 'gz_catculus',
    slug: 'catculus-puzzle',
    titleEn: 'CATCULUS',
    titleBn: 'ক্যাটকুলাস লজিক পাজল',
    descriptionEn:
      'Charming logic & number puzzle starring clever cats — plan every move to solve each grid.',
    descriptionBn:
      'বুদ্ধিদীপ্ত লজিক ও নম্বর পাজল গেম যেখানে প্রতিটি চালে নতুন ধাঁধা সমাধান করতে হবে।',
    category: 'puzzle',
    provider: 'gamedistribution',
    providerGameId: '302bbc506cb7479b9b18fa6d619a7415',
    thumbnailUrl: 'https://img.gamedistribution.com/302bbc506cb7479b9b18fa6d619a7415-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/302bbc506cb7479b9b18fa6d619a7415/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap or click tiles to combine numbers and reach target board goals.',
    instructionsBn: 'টাইলস ট্যাপ করে নম্বর মিলিয়ে বোর্ডের লক্ষ্য পূরণ করুন।',
    accessTier: 'premium',
    featured: false,
    mobileSupported: true,
    requiresLandscape: false,
    aspectRatio: '16:9',
    sortOrder: 8,
  },
  {
    id: 'gz_retro_football',
    slug: 'retro-football',
    titleEn: 'Retro Football',
    titleBn: 'রেট্রো ফুটবল চ্যাম্পিয়ন',
    descriptionEn:
      'Pass, dribble, and curl unstoppable goals past keepers in classic fast-action football tournaments.',
    descriptionBn:
      'পাস ও ড্রিবলিং করে দুর্দান্ত গোল করুন ক্লাসিক ফুটবল টুর্নামেন্টে।',
    category: 'sports',
    provider: 'gamedistribution',
    providerGameId: 'c92a606a82c247039ef28a2ecea5b745',
    thumbnailUrl: 'https://img.gamedistribution.com/c92a606a82c247039ef28a2ecea5b745-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/c92a606a82c247039ef28a2ecea5b745/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Swipe or use arrow keys + action button to pass, tackle, and shoot goals.',
    instructionsBn: 'পাস, ট্যাকল ও গোল করতে সোয়াইপ অথবা অ্যারো কী + শট বাটন ব্যবহার করুন।',
    accessTier: 'premium',
    featured: true,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '4:3',
    sortOrder: 9,
  },
  {
    id: 'gz_cricket_smash_heroes',
    slug: 'cricket-smash-heroes',
    titleEn: 'Cricket Smash Heroes',
    titleBn: 'ক্রিকেট স্ম্যাশ হিরোজ',
    descriptionEn:
      'Time sixes over the boundary, chase stadium targets, and dominate quick-fire cricket overs.',
    descriptionBn:
      'নিখুঁত টাইমিংয়ে ছক্কা হাঁকিয়ে স্টেডিয়াম জয় করুন এবং বড় টার্গেট চেজ করুন।',
    category: 'sports',
    provider: 'gamedistribution',
    providerGameId: 'f83f56314fa446d3bcad676b567a57d0',
    thumbnailUrl: 'https://img.gamedistribution.com/f83f56314fa446d3bcad676b567a57d0-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/f83f56314fa446d3bcad676b567a57d0/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Swipe or click in the batting direction at the exact moment the ball arrives.',
    instructionsBn: 'বল আসার সঠিক মুহূর্তে ব্যাটিং ডিরেকশনে সোয়াইপ বা ক্লিক করে শট খেলুন।',
    accessTier: 'premium',
    featured: true,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 10,
  },
  {
    id: 'gz_meadow_mini_golf',
    slug: 'meadow-mini-golf',
    titleEn: 'Meadow Mini Golf',
    titleBn: 'মেডো মিনি গল্ফ',
    descriptionEn:
      'Line up tricky bank shots across lush meadow greens and sink under-par putts.',
    descriptionBn:
      'সবুজ কোর্সে সঠিক কোণ ও শক্তি মেপে মিনি গল্ফ শট খেলুন।',
    category: 'sports',
    provider: 'gamedistribution',
    providerGameId: 'd85cf74cb0fd48c4bcad711968242b38',
    thumbnailUrl: 'https://img.gamedistribution.com/d85cf74cb0fd48c4bcad711968242b38-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/d85cf74cb0fd48c4bcad711968242b38/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Drag back from the ball to aim direction and power, then release to putt.',
    instructionsBn: 'বল থেকে পেছনে টেনে দিক ও শক্তি ঠিক করুন এবং ছেড়ে দিয়ে শট নিন।',
    accessTier: 'free',
    featured: false,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 11,
  },
  {
    id: 'gz_flappy_sheep',
    slug: 'flappy-sheep',
    titleEn: 'Flappy Sheep',
    titleBn: 'ফ্ল্যাপি শিপ আর্কেড',
    descriptionEn:
      'One-tap arcade classic! Soar through wooden fence gaps and chase an unbeatable high score.',
    descriptionBn:
      'সহজ ওয়ান-ট্যাপ আর্কেড গেম! বাধা এড়িয়ে যত দূর সম্ভব উড়ে সর্বোচ্চ স্কোর গড়ুন।',
    category: 'arcade',
    provider: 'gamedistribution',
    providerGameId: '2b94c1f7c1bf4c14812eb2fdd79154ea',
    thumbnailUrl: 'https://img.gamedistribution.com/2b94c1f7c1bf4c14812eb2fdd79154ea-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/2b94c1f7c1bf4c14812eb2fdd79154ea/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap anywhere or press Spacebar to flap through gaps cleanly.',
    instructionsBn: 'উড়তে স্ক্রিনে ট্যাপ করুন অথবা Spacebar চাপুন।',
    accessTier: 'free',
    featured: false,
    mobileSupported: true,
    requiresLandscape: false,
    aspectRatio: '4:3',
    sortOrder: 12,
  },
  {
    id: 'gz_blocky_pixel_run',
    slug: 'blocky-pixel-run',
    titleEn: 'Blocky Pixel Run',
    titleBn: 'ব্লকি পিক্সেল রান',
    descriptionEn:
      'Sprint, jump, and dodge traps across endless retro pixel tracks with rapid reflexes.',
    descriptionBn:
      'পিক্সেল ট্র্যাকে দৌড়ে ফাঁদ ও বাধা পেরিয়ে নতুন হাই-স্কোর তৈরি করুন।',
    category: 'arcade',
    provider: 'gamedistribution',
    providerGameId: '163916e22e5b4defbb393646a589eb08',
    thumbnailUrl: 'https://img.gamedistribution.com/163916e22e5b4defbb393646a589eb08-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/163916e22e5b4defbb393646a589eb08/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Swipe or press Up/Down/Left/Right to jump obstacles and switch lanes.',
    instructionsBn: 'লেন বদলাতে ও লাফ দিতে সোয়াইপ অথবা Arrow কী ব্যবহার করুন।',
    accessTier: 'premium',
    featured: false,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 13,
  },
  {
    id: 'gz_gunbox_io',
    slug: 'gunbox-io',
    titleEn: 'Gunbox.io Arena',
    titleBn: 'গানবক্স ডট আইও মাল্টিপ্লেয়ার',
    descriptionEn:
      'Online multiplayer .io arena! Pick power-ups, build defenses, and outshoot live challengers.',
    descriptionBn:
      'লাইভ মাল্টিপ্লেয়ার .io অ্যারেনায় পাওয়ার-আপ নিয়ে প্রতিদ্বন্দ্বীদের হারান।',
    category: 'multiplayer',
    provider: 'gamedistribution',
    providerGameId: '863b2970415845d1b91d59d317d63d3c',
    thumbnailUrl: 'https://img.gamedistribution.com/863b2970415845d1b91d59d317d63d3c-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/863b2970415845d1b91d59d317d63d3c/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Move with WASD/joystick and aim to eliminate rival players on the leaderboard.',
    instructionsBn: 'WASD বা জয়স্টিক দিয়ে নড়ুন এবং নিশানা করে লিডারবোর্ডের শীর্ষে উঠুন।',
    accessTier: 'premium',
    featured: true,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 14,
  },
  {
    id: 'gz_skyswarm_io',
    slug: 'skyswarm-io',
    titleEn: 'SkySwarm.io',
    titleBn: 'স্কাইসোয়ার্ম আইও',
    descriptionEn:
      'Glide through crowded skies, absorb energy orbs to grow your swarm, and ambush rival flyers.',
    descriptionBn:
      'আকাশে এনার্জি সংগ্রহ করে আপনার দল বড় করুন এবং প্রতিদ্বন্দ্বীদের ঘিরে ধরুন।',
    category: 'multiplayer',
    provider: 'gamedistribution',
    providerGameId: 'ab324539ab8a4489aa817f11620ffea6',
    thumbnailUrl: 'https://img.gamedistribution.com/ab324539ab8a4489aa817f11620ffea6-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/ab324539ab8a4489aa817f11620ffea6/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Drag mouse or touch finger to steer your swarm; tap/click for speed boost.',
    instructionsBn: 'মাউস বা আঙুল ড্র্যাগ করে দিক পরিবর্তন করুন এবং বুস্টের জন্য ট্যাপ করুন।',
    accessTier: 'premium',
    featured: false,
    mobileSupported: true,
    requiresLandscape: false,
    aspectRatio: '4:3',
    sortOrder: 15,
  },
  {
    id: 'gz_afterself',
    slug: 'afterself-adventure',
    titleEn: 'Afterself',
    titleBn: 'আফটারসেলফ অ্যাডভেঞ্চার',
    descriptionEn:
      'Atmospheric survival-adventure expedition filled with secret ruins, puzzles, and dynamic encounters.',
    descriptionBn:
      'রহস্যময় ধ্বংসাবশেষ ও ধাঁধা পেরিয়ে সারভাইভাল অ্যাডভেঞ্চার মিশন সম্পন্ন করুন।',
    category: 'adventure',
    provider: 'gamedistribution',
    providerGameId: 'eab740583f624bcb926b1e370e1cfff8',
    thumbnailUrl: 'https://img.gamedistribution.com/eab740583f624bcb926b1e370e1cfff8-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/eab740583f624bcb926b1e370e1cfff8/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Explore zones with touch/WASD, interact with glowing objects, and survive dangers.',
    instructionsBn: 'টাচ বা WASD দিয়ে এক্সপ্লোর করুন এবং প্রতিটি মিশন আনলক করুন।',
    accessTier: 'free',
    featured: false,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 16,
  },
  {
    id: 'gz_gopniks_funny_city',
    slug: 'gopniks-funny-city',
    titleEn: 'Gopniks: Funny City',
    titleBn: 'গপনিকস: ফানি সিটি',
    descriptionEn:
      'Open-neighborhood comedic adventure full of quests, wacky vehicles, and neighborhood exploration.',
    descriptionBn:
      'মজার সব কোয়েস্ট, গাড়ি ও শহরের নানা অধ্যায় ঘুরে দেখার অ্যাডভেঞ্চার গেম।',
    category: 'adventure',
    provider: 'gamedistribution',
    providerGameId: '75af3d13715144a08c8411a218a6c037',
    thumbnailUrl: 'https://img.gamedistribution.com/75af3d13715144a08c8411a218a6c037-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/75af3d13715144a08c8411a218a6c037/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Use touch controls or WASD to roam the city and complete humorous missions.',
    instructionsBn: 'টাচ কন্ট্রোল বা WASD ব্যবহার করে শহরে ঘুরে মজার মিশন সম্পন্ন করুন।',
    accessTier: 'premium',
    featured: false,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '4:3',
    sortOrder: 17,
  },
  {
    id: 'gz_clash_of_heroes',
    slug: 'clash-of-heroes-rpg',
    titleEn: 'Clash of Heroes: RPG Adventure',
    titleBn: 'ক্ল্যাশ অব হিরোজ: স্ট্র্যাটেজি',
    descriptionEn:
      'Assemble tactical squads, unleash elemental abilities, and outsmart enemy formations turn by turn.',
    descriptionBn:
      'সঠিক কৌশলে হিরো স্কোয়াড সাজান এবং শক্তিশালী দক্ষতা দিয়ে শত্রু বাহিনী পরাজিত করুন।',
    category: 'strategy',
    provider: 'gamedistribution',
    providerGameId: '78cfd1b25e3f4e67b86905935f85fa08',
    thumbnailUrl: 'https://img.gamedistribution.com/78cfd1b25e3f4e67b86905935f85fa08-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/78cfd1b25e3f4e67b86905935f85fa08/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap heroes and skill cards during tactical waves to build winning combos.',
    instructionsBn: 'ট্যাকটিক্যাল ওয়েভের সময় হিরো ও স্কিল কার্ড ট্যাপ করে কম্বো তৈরি করুন।',
    accessTier: 'premium',
    featured: true,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 18,
  },
  {
    id: 'gz_fortress_front',
    slug: 'fortress-front',
    titleEn: 'Fortress Front',
    titleBn: 'ফোর্ট্রেস ফ্রন্ট ডিফেন্স',
    descriptionEn:
      'Build smart grid defenses, deploy archers and artillery towers, and hold your stronghold.',
    descriptionBn:
      'দুর্গ রক্ষায় কৌশলগত ডিফেন্স টাওয়ার বসিয়ে আক্রমণ প্রতিহত করুন।',
    category: 'strategy',
    provider: 'gamedistribution',
    providerGameId: '32e427f35f9748c782693531c3da7e10',
    thumbnailUrl: 'https://img.gamedistribution.com/32e427f35f9748c782693531c3da7e10-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/32e427f35f9748c782693531c3da7e10/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap grid tiles to place and upgrade turrets before enemy waves arrive.',
    instructionsBn: 'গ্রিড টাইলসে ট্যাপ করে ডিফেন্স টাওয়ার বসান এবং আপগ্রেড করুন।',
    accessTier: 'premium',
    featured: false,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 19,
  },
  {
    id: 'gz_quiz_journey_kids',
    slug: 'quiz-journey-trivia',
    titleEn: 'Quiz Journey: Trivia Adventure',
    titleBn: 'কুইজ জার্নি: কিডস ট্রিভিয়া',
    descriptionEn:
      'Family-friendly visual trivia adventure exploring nature, science, geography, and fun facts.',
    descriptionBn:
      'শিশু ও পরিবারের সবার জন্য বিজ্ঞান, প্রকৃতি ও সাধারণ জ্ঞানের মজার কুইজ গেম।',
    category: 'kids',
    provider: 'gamedistribution',
    providerGameId: '2d60e7a62bb244f08137435f6cc2d50e',
    thumbnailUrl: 'https://img.gamedistribution.com/2d60e7a62bb244f08137435f6cc2d50e-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/2d60e7a62bb244f08137435f6cc2d50e/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap the right answer card to advance across bright interactive stages.',
    instructionsBn: 'সঠিক উত্তর কার্ডে ট্যাপ করে পরবর্তী ধাপে এগিয়ে যান।',
    accessTier: 'free',
    featured: false,
    mobileSupported: true,
    requiresLandscape: true,
    aspectRatio: '16:9',
    sortOrder: 20,
  },
  {
    id: 'gz_bubble_merge_word_sort',
    slug: 'bubble-merge-word-sort',
    titleEn: 'Bubble Merge: Word Sort',
    titleBn: 'বাবল মার্জ: ওয়ার্ড সর্ট',
    descriptionEn:
      'Sort colorful word bubbles into matching theme jars — relaxing vocabulary fun for kids & families.',
    descriptionBn:
      'রঙিন শব্দের বাবলগুলো মিলিয়ে সঠিক গ্রুপে সাজানোর মজাদার শিক্ষা ও কিডস গেম।',
    category: 'kids',
    provider: 'gamedistribution',
    providerGameId: 'db6824b2c52c4bf081628b1804713c18',
    thumbnailUrl: 'https://img.gamedistribution.com/db6824b2c52c4bf081628b1804713c18-512x384.jpg',
    embedUrl: 'https://html5.gamedistribution.com/db6824b2c52c4bf081628b1804713c18/',
    attributionText: 'Licensed HTML5 Game via GameDistribution',
    instructionsEn: 'Tap bubbles to sort matching words together cleanly with zero pressure.',
    instructionsBn: 'বাবল ট্যাপ করে একই ক্যাটাগরির শব্দগুলো একত্রে সাজিয়ে ফেলুন।',
    accessTier: 'premium',
    featured: false,
    mobileSupported: true,
    requiresLandscape: false,
    aspectRatio: '16:9',
    sortOrder: 21,
  },
];
