import {Product} from '../types';

const DEMO_SOURCE =
  'FoodScan POP Demonstration Dataset (Fictional sample packaged-food data created for prototype testing — not verified real-world manufacturer labels).';

export const DEMO_PRODUCTS: Product[] = [
  {
    id: 'zap-os-honey',
    barcode: '5901234123457',
    name: "ZAP O's Honey Crunch",
    brand: 'ZapCo Foods',
    category: 'Cereals',
    priceUsd: 4.29,
    servingLabel: '1 cup (40g)',
    servingGrams: 40,
    unitType: 'g',
    imageUrl: '/src/assets/images/prod_cereal_crunch_1795961760204.jpg',
    illustrationVariant: 'cereal',
    accentColor: 'yellow',
    per100: {
      calories: 392,
      sugar: 29.0,
      salt: 1.1,
      fat: 4.5,
      saturatedFat: 0.9,
      protein: 7.2,
      fiber: 4.8,
    },
    perServing: {
      calories: 157,
      sugar: 11.6,
      salt: 0.44,
      fat: 1.8,
      saturatedFat: 0.36,
      protein: 2.9,
      fiber: 1.9,
    },
    ingredients: [
      {
        name: 'Whole Grain Corn Flour',
        explanation: 'Finely milled whole corn kernels that form the crunchy ring base.',
        role: 'Base',
      },
      {
        name: 'Cane Sugar',
        explanation: 'Refined sucrose added for sweetness and a crisp glaze coating.',
        role: 'Sweetener',
      },
      {
        name: 'Golden Honey (4%)',
        explanation: 'Natural flower nectar sweetener that gives the cereal its honey aroma.',
        role: 'Sweetener',
      },
      {
        name: 'Maltodextrin',
        explanation: 'Fast-digesting starch carbohydrate used to help glaze stick evenly.',
        role: 'Additive',
      },
      {
        name: 'Sunflower Oil',
        explanation: 'Plant oil lightly sprayed before toasting to keep rings crisp in milk.',
        role: 'Base',
      },
      {
        name: 'Sea Salt',
        explanation: 'Balances the sweet glaze and boosts toasted grain flavor.',
        role: 'Flavoring',
      },
      {
        name: 'Iron & B-Vitamin Blend',
        explanation: 'Added micronutrients (niacin, B6, iron) commonly fortified into breakfast cereals.',
        role: 'Nutrient',
      },
    ],
    dietaryTags: ['Vegetarian', 'Dairy-Free', 'Nut-Free'],
    allergens: ['May contain traces of wheat'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Sweetened toasted honey-glazed ring cereal.',
  },
  {
    id: 'oats-plain-pop',
    barcode: '5901234123464',
    name: "Mornin' Raw Rolled Oats",
    brand: 'FieldCraft Mill',
    category: 'Cereals',
    priceUsd: 3.19,
    servingLabel: '1/2 cup dry (45g)',
    servingGrams: 45,
    unitType: 'g',
    illustrationVariant: 'oats',
    accentColor: 'mint',
    per100: {
      calories: 374,
      sugar: 1.2,
      salt: 0.02,
      fat: 6.8,
      saturatedFat: 1.2,
      protein: 13.2,
      fiber: 10.4,
    },
    perServing: {
      calories: 168,
      sugar: 0.5,
      salt: 0.01,
      fat: 3.1,
      saturatedFat: 0.54,
      protein: 5.9,
      fiber: 4.7,
    },
    ingredients: [
      {
        name: '100% Certified Gluten-Free Rolled Oats',
        explanation: 'Steamed and flattened whole oat groats with no added sugar, salt, or oils.',
        role: 'Base',
      },
    ],
    dietaryTags: [
      'Vegetarian',
      'Vegan',
      'Gluten-Free',
      'Dairy-Free',
      'Nut-Free',
      'Low-Sugar Focus',
      'High-Protein Focus',
    ],
    allergens: ['None listed'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Single-ingredient unsweetened rolled oats.',
  },
  {
    id: 'berry-fizzz-soda',
    barcode: '5901234123471',
    name: 'Berry Fizzz Sparkling Soda',
    brand: 'FizzPop Co.',
    category: 'Beverages',
    priceUsd: 1.79,
    servingLabel: '1 can (355ml)',
    servingGrams: 355,
    unitType: 'ml',
    imageUrl: '/src/assets/images/prod_soda_fizz_1795961761046.jpg',
    illustrationVariant: 'soda',
    accentColor: 'pink',
    per100: {
      calories: 44,
      sugar: 10.6,
      salt: 0.04,
      fat: 0.0,
      saturatedFat: 0.0,
      protein: 0.0,
      fiber: 0.0,
    },
    perServing: {
      calories: 156,
      sugar: 37.6,
      salt: 0.14,
      fat: 0.0,
      saturatedFat: 0.0,
      protein: 0.0,
      fiber: 0.0,
    },
    ingredients: [
      {
        name: 'Carbonated Water',
        explanation: 'Filtered water infused with dissolved carbon dioxide gas for fizz.',
        role: 'Base',
      },
      {
        name: 'High-Fructose Corn Syrup',
        explanation: 'Liquid sweetener made from corn starch providing the primary sweetness.',
        role: 'Sweetener',
      },
      {
        name: 'Citric Acid',
        explanation: 'Tart organic acid that creates the sharp berry tang and preserves freshness.',
        role: 'Additive',
      },
      {
        name: 'Natural & Artificial Berry Flavor',
        explanation: 'Flavoring blend crafted to mimic mixed raspberry and blackberry notes.',
        role: 'Flavoring',
      },
      {
        name: 'Purple Carrot Juice Concentrate',
        explanation: 'Plant-derived pigment used to tint the soda vibrant purple-pink.',
        role: 'Flavoring',
      },
      {
        name: 'Sodium Benzoate',
        explanation: 'Common beverage preservative that prevents yeast and mold growth.',
        role: 'Additive',
      },
    ],
    dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Nut-Free'],
    allergens: ['None listed'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Sweetened mixed-berry carbonated soft drink.',
  },
  {
    id: 'citrus-spark-water',
    barcode: '5901234123488',
    name: 'ZestWave Lime Sparkling Water',
    brand: 'WaveLine',
    category: 'Beverages',
    priceUsd: 1.49,
    servingLabel: '1 can (355ml)',
    servingGrams: 355,
    unitType: 'ml',
    illustrationVariant: 'sparkling',
    accentColor: 'mint',
    per100: {
      calories: 0,
      sugar: 0.0,
      salt: 0.0,
      fat: 0.0,
      saturatedFat: 0.0,
      protein: 0.0,
      fiber: 0.0,
    },
    perServing: {
      calories: 0,
      sugar: 0.0,
      salt: 0.0,
      fat: 0.0,
      saturatedFat: 0.0,
      protein: 0.0,
      fiber: 0.0,
    },
    ingredients: [
      {
        name: 'Triple-Filtered Carbonated Water',
        explanation: 'Crisp sparkling water with high bubble retention.',
        role: 'Base',
      },
      {
        name: 'Cold-Pressed Lime Peel Essence',
        explanation: 'Aromatic oils distilled from lime rinds for citrus scent with zero sugar.',
        role: 'Flavoring',
      },
    ],
    dietaryTags: [
      'Vegetarian',
      'Vegan',
      'Gluten-Free',
      'Dairy-Free',
      'Nut-Free',
      'Low-Sugar Focus',
    ],
    allergens: ['None listed'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Unsweetened sparkling water with lime peel essence.',
  },
  {
    id: 'oat-latte-cold',
    barcode: '5901234123495',
    name: 'Velvet Oat Cold Brew',
    brand: 'Roam Coffee Lab',
    category: 'Beverages',
    priceUsd: 3.49,
    servingLabel: '1 carton (250ml)',
    servingGrams: 250,
    unitType: 'ml',
    illustrationVariant: 'oat-latte',
    accentColor: 'violet',
    per100: {
      calories: 48,
      sugar: 4.2,
      salt: 0.11,
      fat: 1.6,
      saturatedFat: 0.2,
      protein: 1.1,
      fiber: 0.8,
    },
    perServing: {
      calories: 120,
      sugar: 10.5,
      salt: 0.28,
      fat: 4.0,
      saturatedFat: 0.5,
      protein: 2.8,
      fiber: 2.0,
    },
    ingredients: [
      {
        name: 'Oat Base (Water, Oats 10%)',
        explanation: 'Blended oats and water naturally broken down for creamy texture.',
        role: 'Base',
      },
      {
        name: 'Cold-Brewed Arabica Coffee (28%)',
        explanation: 'Slow-steeped coffee extract delivering smooth caffeine with lower acidity.',
        role: 'Base',
      },
      {
        name: 'Organic Cane Sugar',
        explanation: 'Small amount of sugar added to balance coffee bitterness.',
        role: 'Sweetener',
      },
      {
        name: 'Rapeseed Oil',
        explanation: 'Neutral plant oil added so the oat latte pours smoothly without separating.',
        role: 'Base',
      },
      {
        name: 'Gellan Gum',
        explanation: 'Plant-fermented thickener keeping fine coffee particles suspended evenly.',
        role: 'Additive',
      },
    ],
    dietaryTags: ['Vegetarian', 'Vegan', 'Dairy-Free', 'Nut-Free', 'Low-Sugar Focus'],
    allergens: ['Contains oats'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Lightly sweetened plant-based oat coffee drink.',
  },
  {
    id: 'crunchy-triangles-nacho',
    barcode: '5901234123501',
    name: 'Crunchy Triangles Nacho Cheese',
    brand: 'Pop Snacks',
    category: 'Snacks',
    priceUsd: 3.99,
    servingLabel: 'About 12 chips (28g)',
    servingGrams: 28,
    unitType: 'g',
    imageUrl: '/src/assets/images/prod_chips_nacho_1795961761890.jpg',
    illustrationVariant: 'chips',
    accentColor: 'yellow',
    per100: {
      calories: 508,
      sugar: 3.6,
      salt: 1.82,
      fat: 26.4,
      saturatedFat: 3.8,
      protein: 6.8,
      fiber: 3.5,
    },
    perServing: {
      calories: 142,
      sugar: 1.0,
      salt: 0.51,
      fat: 7.4,
      saturatedFat: 1.06,
      protein: 1.9,
      fiber: 1.0,
    },
    ingredients: [
      {
        name: 'Ground Corn',
        explanation: 'Stone-ground maize baked and fried into triangular tortilla chips.',
        role: 'Base',
      },
      {
        name: 'Vegetable Oil (Corn & Sunflower)',
        explanation: 'Frying oils responsible for crispiness and most of the fat content.',
        role: 'Base',
      },
      {
        name: 'Cheddar Cheese Powder & Whey',
        explanation: 'Dehydrated dairy powders providing salty savory nacho flavor.',
        role: 'Flavoring',
      },
      {
        name: 'Maltodextrin',
        explanation: 'Carrier powder that helps seasoning coat the chip surface evenly.',
        role: 'Additive',
      },
      {
        name: 'Monosodium Glutamate (MSG)',
        explanation: 'Umami flavor enhancer widely used in savory snacks to amplify cheesiness.',
        role: 'Additive',
      },
      {
        name: 'Paprika & Annatto Extract',
        explanation: 'Spice and seed extracts creating the bright orange-red dusting.',
        role: 'Flavoring',
      },
    ],
    dietaryTags: ['Vegetarian', 'Gluten-Free', 'Nut-Free'],
    allergens: ['Contains milk'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Seasoned fried tortilla chips with cheese dusting.',
  },
  {
    id: 'oat-almond-bar',
    barcode: '5901234123518',
    name: 'Oat & Almond Protein Bar',
    brand: 'MintCrunch Studio',
    category: 'Snacks',
    priceUsd: 2.69,
    servingLabel: '1 bar (60g)',
    servingGrams: 60,
    unitType: 'g',
    imageUrl: '/src/assets/images/prod_granola_bar_1795961761118.jpg',
    illustrationVariant: 'bar',
    accentColor: 'mint',
    per100: {
      calories: 388,
      sugar: 9.0,
      salt: 0.52,
      fat: 14.5,
      saturatedFat: 2.1,
      protein: 25.0,
      fiber: 9.5,
    },
    perServing: {
      calories: 233,
      sugar: 5.4,
      salt: 0.31,
      fat: 8.7,
      saturatedFat: 1.26,
      protein: 15.0,
      fiber: 5.7,
    },
    ingredients: [
      {
        name: 'Roasted Almonds (26%)',
        explanation: 'Whole and chopped almonds providing crunch, plant fats, and vitamin E.',
        role: 'Base',
      },
      {
        name: 'Pea & Whey Protein Crisps',
        explanation: 'Concentrated protein puffs that raise protein to 15g per bar.',
        role: 'Nutrient',
      },
      {
        name: 'Rolled Oats (20%)',
        explanation: 'Whole grain oats adding chewy texture and slow-release carbs.',
        role: 'Base',
      },
      {
        name: 'Chicory Root Fiber',
        explanation: 'Prebiotic plant fiber (inulin) that binds the bar and adds mild sweetness.',
        role: 'Nutrient',
      },
      {
        name: 'Date Syrup',
        explanation: 'Concentrated fruit syrup used as a natural binder and sweetener.',
        role: 'Sweetener',
      },
      {
        name: 'Sunflower Lecithin',
        explanation: 'Plant emulsifier helping oils and syrups blend smoothly.',
        role: 'Additive',
      },
    ],
    dietaryTags: ['Vegetarian', 'High-Protein Focus'],
    allergens: ['Contains tree nuts (almonds), milk, and oats'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Crunchy oat and almond bar with 15g protein per bar.',
  },
  {
    id: 'roasted-chickpea-puffs',
    barcode: '5901234123525',
    name: 'SnapPea Sea Salt Chickpea Puffs',
    brand: 'PulsePop',
    category: 'Snacks',
    priceUsd: 3.29,
    servingLabel: '1 pouch (30g)',
    servingGrams: 30,
    unitType: 'g',
    illustrationVariant: 'chickpea',
    accentColor: 'violet',
    per100: {
      calories: 416,
      sugar: 2.8,
      salt: 0.85,
      fat: 11.2,
      saturatedFat: 1.1,
      protein: 16.4,
      fiber: 8.2,
    },
    perServing: {
      calories: 125,
      sugar: 0.8,
      salt: 0.26,
      fat: 3.4,
      saturatedFat: 0.33,
      protein: 4.9,
      fiber: 2.5,
    },
    ingredients: [
      {
        name: 'Chickpea Flour (62%)',
        explanation: 'Ground garbanzo beans puffed with hot air for an airy crunch and plant protein.',
        role: 'Base',
      },
      {
        name: 'Brown Rice Flour',
        explanation: 'Whole-grain rice flour that lightens the puff texture.',
        role: 'Base',
      },
      {
        name: 'High-Oleic Sunflower Oil',
        explanation: 'Lightly misted after baking rather than deep-fried, lowering total fat.',
        role: 'Base',
      },
      {
        name: 'Fine Sea Salt',
        explanation: 'Provides a clean savory finish with moderate sodium.',
        role: 'Flavoring',
      },
      {
        name: 'Rosemary Extract',
        explanation: 'Natural herb antioxidant used to keep baked oils tasting fresh.',
        role: 'Additive',
      },
    ],
    dietaryTags: [
      'Vegetarian',
      'Vegan',
      'Gluten-Free',
      'Dairy-Free',
      'Nut-Free',
      'Low-Sugar Focus',
      'High-Protein Focus',
    ],
    allergens: ['None listed'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Air-baked chickpea puffs with lower fat than fried chips.',
  },
  {
    id: 'cloud-greek-berry',
    barcode: '5901234123532',
    name: 'Cloud Greek Yogurt Berry Swirl',
    brand: 'MeadowPop',
    category: 'Dairy & Yogurt',
    priceUsd: 2.49,
    servingLabel: '1 cup (150g)',
    servingGrams: 150,
    unitType: 'g',
    imageUrl: '/src/assets/images/prod_yogurt_cup_1795961762655.jpg',
    illustrationVariant: 'yogurt',
    accentColor: 'violet',
    per100: {
      calories: 98,
      sugar: 8.4,
      salt: 0.12,
      fat: 2.2,
      saturatedFat: 1.4,
      protein: 9.5,
      fiber: 0.6,
    },
    perServing: {
      calories: 147,
      sugar: 12.6,
      salt: 0.18,
      fat: 3.3,
      saturatedFat: 2.1,
      protein: 14.3,
      fiber: 0.9,
    },
    ingredients: [
      {
        name: 'Cultured Pasteurized Milk',
        explanation: 'Strained milk fermented with live yogurt cultures for thick texture and protein.',
        role: 'Base',
      },
      {
        name: 'Blueberry & Blackberry Puree (12%)',
        explanation: 'Crushed berries cooked down into a fruit swirl layer.',
        role: 'Base',
      },
      {
        name: 'Cane Sugar',
        explanation: 'Sweetens the tart berry puree; contributes roughly half of total cup sugars.',
        role: 'Sweetener',
      },
      {
        name: 'Fruit Pectin',
        explanation: 'Natural apple/citrus fiber that thickens the fruit compote gently.',
        role: 'Additive',
      },
      {
        name: 'Live Active Cultures',
        explanation: 'Beneficial fermentation bacteria (L. bulgaricus, S. thermophilus).',
        role: 'Nutrient',
      },
    ],
    dietaryTags: ['Vegetarian', 'Gluten-Free', 'Nut-Free', 'High-Protein Focus'],
    allergens: ['Contains milk'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Strained Greek yogurt swirled with sweetened berry puree.',
  },
  {
    id: 'plain-skyr-tub',
    barcode: '5901234123549',
    name: 'Nordic Plain Skyr Culture',
    brand: 'Fjell Creamery',
    category: 'Dairy & Yogurt',
    priceUsd: 2.89,
    servingLabel: '1 cup (150g)',
    servingGrams: 150,
    unitType: 'g',
    illustrationVariant: 'skyr',
    accentColor: 'mint',
    per100: {
      calories: 64,
      sugar: 3.6,
      salt: 0.1,
      fat: 0.4,
      saturatedFat: 0.2,
      protein: 11.2,
      fiber: 0.0,
    },
    perServing: {
      calories: 96,
      sugar: 5.4,
      salt: 0.15,
      fat: 0.6,
      saturatedFat: 0.3,
      protein: 16.8,
      fiber: 0.0,
    },
    ingredients: [
      {
        name: 'Cultured Skim Milk',
        explanation: 'Heavily strained skim milk yielding dense spoonable texture and 16.8g protein.',
        role: 'Base',
      },
      {
        name: 'Icelandic Skyr Cultures',
        explanation: 'Traditional live dairy cultures; sugars present are naturally occurring milk lactose.',
        role: 'Nutrient',
      },
    ],
    dietaryTags: [
      'Vegetarian',
      'Gluten-Free',
      'Nut-Free',
      'Low-Sugar Focus',
      'High-Protein Focus',
    ],
    allergens: ['Contains milk'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Unsweetened cultured skyr with naturally occurring lactose only.',
  },
  {
    id: 'spicy-cup-noodles',
    barcode: '5901234123556',
    name: 'Volt Spice Instant Ramen Cup',
    brand: 'QuickSlurp',
    category: 'Instant Meals',
    priceUsd: 1.99,
    servingLabel: '1 cup dry (70g)',
    servingGrams: 70,
    unitType: 'g',
    illustrationVariant: 'ramen',
    accentColor: 'pink',
    per100: {
      calories: 446,
      sugar: 4.5,
      salt: 2.9,
      fat: 18.2,
      saturatedFat: 8.6,
      protein: 8.8,
      fiber: 2.9,
    },
    perServing: {
      calories: 312,
      sugar: 3.2,
      salt: 2.03,
      fat: 12.7,
      saturatedFat: 6.02,
      protein: 6.2,
      fiber: 2.0,
    },
    ingredients: [
      {
        name: 'Enriched Wheat Flour',
        explanation: 'Refined wheat flour formed into quick-rehydrating curly noodles.',
        role: 'Base',
      },
      {
        name: 'Palm Oil',
        explanation: 'Flash-frying oil used to dehydrate noodles quickly; raises saturated fat.',
        role: 'Base',
      },
      {
        name: 'Chili & Soy Seasoning Packet',
        explanation: 'Concentrated spice, salt, and hydrolyzed soy protein driving the high salt level.',
        role: 'Flavoring',
      },
      {
        name: 'Dehydrated Scallion & Corn',
        explanation: 'Freeze-dried vegetable flakes that rehydrate in boiling water.',
        role: 'Base',
      },
      {
        name: 'Potassium Carbonate',
        explanation: 'Alkaline mineral salt giving ramen noodles their springy bounce and yellow hue.',
        role: 'Additive',
      },
    ],
    dietaryTags: ['Vegetarian', 'Vegan', 'Dairy-Free', 'Nut-Free'],
    allergens: ['Contains wheat and soy'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Quick 3-minute instant noodle cup with spicy broth sachet.',
  },
  {
    id: 'lentil-quinoa-bowl',
    barcode: '5901234123563',
    name: 'SunGrain Spiced Lentil & Quinoa Cup',
    brand: 'WarmSpoon',
    category: 'Instant Meals',
    priceUsd: 3.79,
    servingLabel: '1 pouch (220g prepared)',
    servingGrams: 220,
    unitType: 'g',
    illustrationVariant: 'lentil',
    accentColor: 'yellow',
    per100: {
      calories: 138,
      sugar: 2.1,
      salt: 0.65,
      fat: 3.1,
      saturatedFat: 0.4,
      protein: 8.5,
      fiber: 6.8,
    },
    perServing: {
      calories: 304,
      sugar: 4.6,
      salt: 1.43,
      fat: 6.8,
      saturatedFat: 0.88,
      protein: 18.7,
      fiber: 15.0,
    },
    ingredients: [
      {
        name: 'Cooked Green Lentils (45%)',
        explanation: 'Whole legumes steamed in-pouch providing substantial plant protein and fiber.',
        role: 'Base',
      },
      {
        name: 'Tri-Color Quinoa (25%)',
        explanation: 'Complete-protein seed grain that stays fluffy when heated.',
        role: 'Base',
      },
      {
        name: 'Roasted Tomato & Cumin Sauce',
        explanation: 'Savory vegetable and spice base with moderate salt and zero frying oil.',
        role: 'Flavoring',
      },
      {
        name: 'Extra Virgin Olive Oil',
        explanation: 'Cold-pressed olive oil contributing mostly unsaturated fats.',
        role: 'Base',
      },
      {
        name: 'Garlic & Smoked Paprika',
        explanation: 'Aromatic spices adding warmth without heavy sodium.',
        role: 'Flavoring',
      },
    ],
    dietaryTags: [
      'Vegetarian',
      'Vegan',
      'Gluten-Free',
      'Dairy-Free',
      'Nut-Free',
      'Low-Sugar Focus',
      'High-Protein Focus',
    ],
    allergens: ['None listed'],
    dataSource: DEMO_SOURCE,
    isDemoData: true,
    shortNote: 'Ready-to-heat plant protein grain and lentil meal cup.',
  },
];

export function getProductById(id: string): Product | undefined {
  return DEMO_PRODUCTS.find((p) => p.id === id);
}

export function getProductByBarcode(code: string): Product | undefined {
  const cleaned = code.trim();
  return DEMO_PRODUCTS.find((p) => p.barcode === cleaned);
}

export function getNutritionalHighlights(product: Product): {
  label: string;
  detail: string;
  tone: 'mint' | 'yellow' | 'pink' | 'violet';
}[] {
  const {sugar, salt, fat, protein, fiber} = product.per100;
  const highlights: {
    label: string;
    detail: string;
    tone: 'mint' | 'yellow' | 'pink' | 'violet';
  }[] = [];

  if (product.unitType === 'ml') {
    if (sugar === 0) {
      highlights.push({
        label: 'Zero Sugar',
        detail: '0g sugar per 100ml',
        tone: 'mint',
      });
    } else if (sugar > 7.5) {
      highlights.push({
        label: 'Elevated Sugar',
        detail: `${sugar}g per 100ml (${product.perServing.sugar}g per serving)`,
        tone: 'pink',
      });
    } else {
      highlights.push({
        label: 'Moderate Sugar',
        detail: `${sugar}g per 100ml`,
        tone: 'yellow',
      });
    }
  } else {
    if (sugar <= 5) {
      highlights.push({
        label: 'Low Sugar',
        detail: `${sugar}g per 100g (≤5g reference)`,
        tone: 'mint',
      });
    } else if (sugar >= 15) {
      highlights.push({
        label: 'High Sugar Content',
        detail: `${sugar}g per 100g (≥15g reference)`,
        tone: 'pink',
      });
    }
  }

  if (salt >= 1.5) {
    highlights.push({
      label: 'High Salt Content',
      detail: `${salt}g per 100${product.unitType} (≥1.5g reference)`,
      tone: 'pink',
    });
  } else if (salt <= 0.3 && product.unitType === 'g') {
    highlights.push({
      label: 'Low Salt',
      detail: `${salt}g per 100g (≤0.3g reference)`,
      tone: 'mint',
    });
  }

  if (protein >= 10 || product.perServing.protein >= 12) {
    highlights.push({
      label: 'Notable Protein',
      detail: `${product.perServing.protein}g per serving (${protein}g / 100${product.unitType})`,
      tone: 'violet',
    });
  }

  if (fiber >= 6) {
    highlights.push({
      label: 'High Fiber',
      detail: `${fiber}g per 100${product.unitType}`,
      tone: 'mint',
    });
  }

  if (fat >= 17.5) {
    highlights.push({
      label: 'Higher Fat Density',
      detail: `${fat}g fat per 100g`,
      tone: 'yellow',
    });
  }

  return highlights;
}
