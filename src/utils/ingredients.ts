import {IngredientItem} from '../types';
import {IngredientRuleId, TranslationBundle} from '../i18n/types';
import {EN_BUNDLE} from '../i18n/locales/en';

interface RuleEntry {
  id: IngredientRuleId;
  pattern: RegExp;
  role: IngredientItem['role'];
}

const INGREDIENT_RULES: RuleEntry[] = [
  {
    id: 'corn_syrup',
    pattern: /\b(high fructose corn syrup|corn syrup|glucose syrup|invert sugar|dextrose|fructose|maltose|sucrose)\b/i,
    role: 'Sweetener',
  },
  {
    id: 'added_sugar',
    pattern: /\b(cane sugar|sugar|brown sugar|honey|maple syrup|agave|date syrup|molasses)\b/i,
    role: 'Sweetener',
  },
  {
    id: 'low_cal_sweetener',
    pattern: /\b(stevia|sucralose|aspartame|acesulfame|erythritol|allulose|monk fruit|sorbitol|xylitol)\b/i,
    role: 'Sweetener',
  },
  {
    id: 'whole_grain',
    pattern: /\b(whole grain|whole wheat|rolled oats|whole oats|oats|quinoa|brown rice|barley|rye)\b/i,
    role: 'Base',
  },
  {
    id: 'flour_starch',
    pattern: /\b(enriched.*flour|wheat flour|corn flour|rice flour|cornmeal|semolina|starch|tapioca)\b/i,
    role: 'Base',
  },
  {
    id: 'dairy',
    pattern: /\b(milk|cream|buttermilk|yogurt|whey|casein|milk protein|cheese|butter)\b/i,
    role: 'Base',
  },
  {
    id: 'protein_source',
    pattern: /\b(pea protein|soy protein|whey protein|protein isolate|protein concentrate|almond|peanut|cashew|hazelnut|pistachio|lentil|chickpea|black bean|soybean)\b/i,
    role: 'Nutrient',
  },
  {
    id: 'oil_fat',
    pattern: /\b(olive oil|avocado oil|sunflower oil|canola oil|rapeseed oil|soybean oil|corn oil|palm oil|coconut oil|vegetable oil|cocoa butter)\b/i,
    role: 'Base',
  },
  {
    id: 'salt',
    pattern: /\b(salt|sea salt|sodium chloride)\b/i,
    role: 'Flavoring',
  },
  {
    id: 'emulsifier',
    pattern: /\b(lecithin|mono-? and diglycerides|polysorbate|datem|sodium stearoyl)\b/i,
    role: 'Additive',
  },
  {
    id: 'thickener',
    pattern: /\b(xanthan gum|guar gum|gellan gum|locust bean gum|carrageenan|pectin|cellulose gum|arabic gum|acacia)\b/i,
    role: 'Additive',
  },
  {
    id: 'food_acid',
    pattern: /\b(citric acid|malic acid|lactic acid|phosphoric acid|ascorbic acid|tartaric acid|vinegar)\b/i,
    role: 'Additive',
  },
  {
    id: 'preservative',
    pattern: /\b(sodium benzoate|potassium sorbate|calcium propionate|tocopherol|rosemary extract|bht|bha|tbhq|sulfite)\b/i,
    role: 'Additive',
  },
  {
    id: 'leavening',
    pattern: /\b(baking soda|sodium bicarbonate|baking powder|monocalcium phosphate|sodium acid pyrophosphate|yeast)\b/i,
    role: 'Additive',
  },
  {
    id: 'modified_starch',
    pattern: /\b(maltodextrin|modified.*starch)\b/i,
    role: 'Additive',
  },
  {
    id: 'savory_enhancer',
    pattern: /\b(monosodium glutamate|msg|yeast extract|disodium inosinate|disodium guanylate|hydrolyzed)\b/i,
    role: 'Flavoring',
  },
  {
    id: 'flavoring',
    pattern: /\b(natural flavor|artificial flavor|vanilla|cocoa|chocolate|cinnamon|paprika|garlic|onion|spice|pepper|turmeric|ginger|lime|lemon|berry|strawberry|blueberry|tomato)\b/i,
    role: 'Flavoring',
  },
  {
    id: 'vitamin_mineral',
    pattern: /\b(niacin|iron|folic acid|riboflavin|thiamin|vitamin|calcium carbonate|zinc|pyridoxine|cyanocobalamin|beta carotene)\b/i,
    role: 'Nutrient',
  },
  {
    id: 'water',
    pattern: /\b(carbonated water|filtered water|sparkling water|water)\b/i,
    role: 'Base',
  },
  {
    id: 'coloring',
    pattern: /\b(red 40|yellow 5|yellow 6|blue 1|caramel color|annatto|beet juice|turmeric extract|color added)\b/i,
    role: 'Additive',
  },
];

/**
 * Splits a real ingredients string cleanly at top-level commas/semicolons
 * and attaches simple explanations in the user's selected language while
 * preserving original ingredient names.
 */
export function parseAndExplainIngredients(
  ingredientsText: string | null,
  bundle: TranslationBundle = EN_BUNDLE,
): IngredientItem[] {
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

  const seen = new Set<string>();
  const results: IngredientItem[] = [];

  for (const rawName of parts) {
    const formatted = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    const key = formatted.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const matched = INGREDIENT_RULES.find((r) => r.pattern.test(rawName));
    const ruleId: IngredientRuleId = matched ? matched.id : 'default';
    results.push({
      name: formatted,
      role: matched ? matched.role : 'Other',
      explanation: bundle.ingredientExplanations[ruleId] ?? EN_BUNDLE.ingredientExplanations[ruleId],
    });

    if (results.length >= 20) break;
  }

  return results;
}
