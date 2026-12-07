import {IngredientItem} from '../types';

interface RuleEntry {
  pattern: RegExp;
  role: IngredientItem['role'];
  explanation: string;
}

const INGREDIENT_RULES: RuleEntry[] = [
  {
    pattern: /\b(high fructose corn syrup|corn syrup|glucose syrup|invert sugar|dextrose|fructose|maltose|sucrose)\b/i,
    role: 'Sweetener',
    explanation: 'Concentrated carbohydrate sweetener added for sweetness, browning, or soft texture.',
  },
  {
    pattern: /\b(cane sugar|sugar|brown sugar|honey|maple syrup|agave|date syrup|molasses)\b/i,
    role: 'Sweetener',
    explanation: 'Added sugar or sweet syrup contributing sweetness and quick energy.',
  },
  {
    pattern: /\b(stevia|sucralose|aspartame|acesulfame|erythritol|allulose|monk fruit|sorbitol|xylitol)\b/i,
    role: 'Sweetener',
    explanation: 'Low- or zero-calorie sweetener used to sweeten without adding regular sugar.',
  },
  {
    pattern: /\b(whole grain|whole wheat|rolled oats|whole oats|oats|quinoa|brown rice|barley|rye)\b/i,
    role: 'Base',
    explanation: 'Whole-grain ingredient supplying complex carbohydrates and natural dietary fiber.',
  },
  {
    pattern: /\b(enriched.*flour|wheat flour|corn flour|rice flour|cornmeal|semolina|starch|tapioca)\b/i,
    role: 'Base',
    explanation: 'Milled grain flour or starch forming the primary structure and crunch of the food.',
  },
  {
    pattern: /\b(milk|cream|buttermilk|yogurt|whey|casein|milk protein|cheese|butter)\b/i,
    role: 'Base',
    explanation: 'Dairy ingredient providing protein, richness, or cultured flavor (contains milk allergen).',
  },
  {
    pattern: /\b(pea protein|soy protein|whey protein|protein isolate|protein concentrate|almond|peanut|cashew|hazelnut|pistachio|lentil|chickpea|black bean|soybean)\b/i,
    role: 'Nutrient',
    explanation: 'Protein-rich nut, legume, or concentrated protein ingredient.',
  },
  {
    pattern: /\b(olive oil|avocado oil|sunflower oil|canola oil|rapeseed oil|soybean oil|corn oil|palm oil|coconut oil|vegetable oil|cocoa butter)\b/i,
    role: 'Base',
    explanation: 'Culinary oil or fat used for cooking, crispness, mouthfeel, or moisture retention.',
  },
  {
    pattern: /\b(salt|sea salt|sodium chloride)\b/i,
    role: 'Flavoring',
    explanation: 'Mineral seasoning that enhances flavor and helps preserve freshness.',
  },
  {
    pattern: /\b(lecithin|mono-? and diglycerides|polysorbate|datem|sodium stearoyl)\b/i,
    role: 'Additive',
    explanation: 'Emulsifier that helps oil and water ingredients blend smoothly without separating.',
  },
  {
    pattern: /\b(xanthan gum|guar gum|gellan gum|locust bean gum|carrageenan|pectin|cellulose gum|arabic gum|acacia)\b/i,
    role: 'Additive',
    explanation: 'Plant- or fermentation-derived thickener/stabilizer that maintains smooth consistency.',
  },
  {
    pattern: /\b(citric acid|malic acid|lactic acid|phosphoric acid|ascorbic acid|tartaric acid|vinegar)\b/i,
    role: 'Additive',
    explanation: 'Food acid added to provide bright tartness and balance pH for shelf stability.',
  },
  {
    pattern: /\b(sodium benzoate|potassium sorbate|calcium propionate|tocopherol|rosemary extract|bht|bha|tbhq|sulfite)\b/i,
    role: 'Additive',
    explanation: 'Preservative or antioxidant included to slow spoilage and keep oils/flavors fresh.',
  },
  {
    pattern: /\b(baking soda|sodium bicarbonate|baking powder|monocalcium phosphate|sodium acid pyrophosphate|yeast)\b/i,
    role: 'Additive',
    explanation: 'Leavening agent that creates tiny air bubbles for lightness and rise during baking.',
  },
  {
    pattern: /\b(maltodextrin|modified.*starch)\b/i,
    role: 'Additive',
    explanation: 'Processed starch carbohydrate used as a thickener, filler, or seasoning carrier.',
  },
  {
    pattern: /\b(monosodium glutamate|msg|yeast extract|disodium inosinate|disodium guanylate|hydrolyzed)\b/i,
    role: 'Flavoring',
    explanation: 'Savory umami flavor enhancer commonly used in snacks, broths, and seasonings.',
  },
  {
    pattern: /\b(natural flavor|artificial flavor|vanilla|cocoa|chocolate|cinnamon|paprika|garlic|onion|spice|pepper|turmeric|ginger|lime|lemon|berry|strawberry|blueberry|tomato)\b/i,
    role: 'Flavoring',
    explanation: 'Aromatic spice, fruit, cocoa, or flavoring component giving the product its taste profile.',
  },
  {
    pattern: /\b(niacin|iron|folic acid|riboflavin|thiamin|vitamin|calcium carbonate|zinc|pyridoxine|cyanocobalamin|beta carotene)\b/i,
    role: 'Nutrient',
    explanation: 'Added vitamin or mineral fortification commonly included in packaged foods.',
  },
  {
    pattern: /\b(carbonated water|filtered water|sparkling water|water)\b/i,
    role: 'Base',
    explanation: 'Primary liquid base for hydration, texture, or carbonation.',
  },
  {
    pattern: /\b(red 40|yellow 5|yellow 6|blue 1|caramel color|annatto|beet juice|turmeric extract|color added)\b/i,
    role: 'Additive',
    explanation: 'Food coloring used to give the product a consistent visual appearance.',
  },
];

/**
 * Splits a real ingredients string cleanly at top-level commas/semicolons
 * (ignoring commas nested inside parentheses) and attaches plain-language explanations.
 */
export function parseAndExplainIngredients(ingredientsText: string | null): IngredientItem[] {
  if (!ingredientsText || !ingredientsText.trim()) return [];

  const cleaned = ingredientsText
    .replace(/^ingredients\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  const parts: string[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);

    if ((ch === ',' || ch === ';') && depth === 0) {
      const piece = current.trim().replace(/\.$/, '');
      if (piece.length >= 2) parts.push(piece);
      current = '';
    } else {
      current += ch;
    }
  }
  const last = current.trim().replace(/\.$/, '');
  if (last.length >= 2) parts.push(last);

  // Deduplicate and cap at 20 displayed ingredients for readability
  const seen = new Set<string>();
  const results: IngredientItem[] = [];

  for (const rawName of parts) {
    const formatted = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    const key = formatted.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const matched = INGREDIENT_RULES.find((r) => r.pattern.test(rawName));
    results.push({
      name: formatted,
      role: matched ? matched.role : 'Other',
      explanation: matched
        ? matched.explanation
        : 'Listed packaged-food ingredient contributing to the recipe’s base, texture, or flavor.',
    });

    if (results.length >= 20) break;
  }

  return results;
}
