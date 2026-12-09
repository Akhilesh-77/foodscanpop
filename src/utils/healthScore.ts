import {CatalogProductRecord, NullableNutritionValues} from '../types';

export type HealthVerdict = 'recommended' | 'limit' | 'avoid' | 'insufficient';

export type ScoreFactorKey =
  | 'sugar_low'
  | 'sugar_moderate'
  | 'sugar_high'
  | 'sugar_very_high'
  | 'sat_fat_low'
  | 'sat_fat_moderate'
  | 'sat_fat_high'
  | 'total_fat_high'
  | 'salt_low'
  | 'salt_moderate'
  | 'salt_high'
  | 'salt_very_high'
  | 'calories_high'
  | 'calories_moderate'
  | 'fiber_good'
  | 'fiber_high'
  | 'protein_good'
  | 'protein_high'
  | 'ingredients_whole_grain'
  | 'ingredients_refined_sweetener'
  | 'ingredients_additives';

export interface ScoreFactor {
  key: ScoreFactorKey;
  metric: 'sugar' | 'saturatedFat' | 'fat' | 'salt' | 'calories' | 'fiber' | 'protein' | 'ingredients';
  impact: number; // positive adds points, negative deducts points
  measuredValue: string;
  direction: 'positive' | 'negative' | 'neutral';
}

export interface HealthScoreResult {
  score: number | null; // 0-100 integer, or null if insufficient nutrition data
  verdict: HealthVerdict;
  baseline: number;
  knownNutrientCount: number;
  totalTrackedNutrients: number;
  unitType: 'g' | 'ml';
  sodiumMgPer100: number | null;
  factors: ScoreFactor[];
  netAdjustment: number;
}

export const HEALTH_SCORE_CONFIG = {
  BASELINE_SCORE: 70,
  MIN_NUTRIENTS_REQUIRED: 2,
  RECOMMENDED_MIN: 70,
  LIMIT_MIN: 45,
} as const;

/**
 * Converts salt in grams to sodium in milligrams using standard food-labeling stoichiometry
 * (1 g salt = 400 mg sodium; NaCl is ~39.3% sodium by mass).
 */
export function saltToSodiumMg(saltGrams: number | null): number | null {
  if (saltGrams === null || !Number.isFinite(saltGrams) || saltGrams < 0) return null;
  return Math.round(saltGrams * 400);
}

/**
 * Counts how many of the 7 tracked nutrition fields are genuinely present (non-null).
 */
export function countAvailableNutrients(values: NullableNutritionValues): number {
  const fields: (number | null)[] = [
    values.calories,
    values.sugar,
    values.salt,
    values.fat,
    values.saturatedFat,
    values.protein,
    values.fiber,
  ];
  return fields.filter((v) => v !== null && Number.isFinite(v)).length;
}

/**
 * Deterministic, auditable 0–100% Food Health Score & Eat/Limit/Avoid classifier.
 *
 * Methodology:
 * - Standardizes strictly on real per-100g (solid) or per-100ml (beverage) nutrition label values.
 * - Never fabricates missing nutrients; if fewer than 2 nutrition metrics exist, returns
 *   `verdict: 'insufficient'` and `score: null`.
 * - Starts from a neutral baseline of 70 points, applies documented threshold-based deductions
 *   for nutrients to limit (sugar, saturated/total fat, salt/sodium, high energy density,
 *   refined syrups/additives) and credits for beneficial nutrients (dietary fiber, protein,
 *   whole-grain base ingredients), inspired by UK FSA / Nutri-Score per-100g benchmarks.
 * - Clamps final score to [0, 100]:
 *     70–100% => Recommended
 *     45–69%  => Limit / Be Cautious
 *     0–44%   => Avoid / Not Recommended
 */
export function calculateFoodHealthScore(product: CatalogProductRecord): HealthScoreResult {
  const n = product.per100;
  const isLiquid = product.unitType === 'ml';
  const unitLabel = isLiquid ? '100ml' : '100g';
  const knownNutrientCount = countAvailableNutrients(n);
  const sodiumMgPer100 = saltToSodiumMg(n.salt);

  if (knownNutrientCount < HEALTH_SCORE_CONFIG.MIN_NUTRIENTS_REQUIRED) {
    return {
      score: null,
      verdict: 'insufficient',
      baseline: HEALTH_SCORE_CONFIG.BASELINE_SCORE,
      knownNutrientCount,
      totalTrackedNutrients: 7,
      unitType: product.unitType,
      sodiumMgPer100,
      factors: [],
      netAdjustment: 0,
    };
  }

  let adjustment = 0;
  const factors: ScoreFactor[] = [];

  // 1. Sugar (calibrated separately for beverages vs solid foods)
  if (n.sugar !== null) {
    if (isLiquid) {
      if (n.sugar <= 2.5) {
        adjustment += 8;
        factors.push({
          key: 'sugar_low',
          metric: 'sugar',
          impact: 8,
          measuredValue: `${n.sugar}g / ${unitLabel}`,
          direction: 'positive',
        });
      } else if (n.sugar > 10) {
        const penalty = -Math.min(34, Math.round(24 + (n.sugar - 10) * 1.4));
        adjustment += penalty;
        factors.push({
          key: 'sugar_very_high',
          metric: 'sugar',
          impact: penalty,
          measuredValue: `${n.sugar}g / ${unitLabel}`,
          direction: 'negative',
        });
      } else if (n.sugar > 5) {
        const penalty = -Math.round(10 + (n.sugar - 5) * 2.4);
        adjustment += penalty;
        factors.push({
          key: 'sugar_high',
          metric: 'sugar',
          impact: penalty,
          measuredValue: `${n.sugar}g / ${unitLabel}`,
          direction: 'negative',
        });
      } else {
        adjustment -= 4;
        factors.push({
          key: 'sugar_moderate',
          metric: 'sugar',
          impact: -4,
          measuredValue: `${n.sugar}g / ${unitLabel}`,
          direction: 'neutral',
        });
      }
    } else {
      if (n.sugar <= 5) {
        adjustment += 7;
        factors.push({
          key: 'sugar_low',
          metric: 'sugar',
          impact: 7,
          measuredValue: `${n.sugar}g / ${unitLabel}`,
          direction: 'positive',
        });
      } else if (n.sugar >= 22.5) {
        const penalty = -Math.min(34, Math.round(22 + (n.sugar - 22.5) * 0.55));
        adjustment += penalty;
        factors.push({
          key: 'sugar_very_high',
          metric: 'sugar',
          impact: penalty,
          measuredValue: `${n.sugar}g / ${unitLabel}`,
          direction: 'negative',
        });
      } else if (n.sugar >= 12.5) {
        const penalty = -Math.round(10 + (n.sugar - 12.5) * 1.1);
        adjustment += penalty;
        factors.push({
          key: 'sugar_high',
          metric: 'sugar',
          impact: penalty,
          measuredValue: `${n.sugar}g / ${unitLabel}`,
          direction: 'negative',
        });
      } else {
        const penalty = -Math.round((n.sugar - 5) * 0.8);
        if (penalty < 0) {
          adjustment += penalty;
          factors.push({
            key: 'sugar_moderate',
            metric: 'sugar',
            impact: penalty,
            measuredValue: `${n.sugar}g / ${unitLabel}`,
            direction: 'neutral',
          });
        }
      }
    }
  }

  // 2. Saturated Fat (or Total Fat fallback only if Saturated Fat is absent)
  if (n.saturatedFat !== null) {
    const lowCap = isLiquid ? 0.75 : 1.5;
    const highCap = isLiquid ? 2.5 : 5;
    if (n.saturatedFat <= lowCap) {
      adjustment += 5;
      factors.push({
        key: 'sat_fat_low',
        metric: 'saturatedFat',
        impact: 5,
        measuredValue: `${n.saturatedFat}g / ${unitLabel}`,
        direction: 'positive',
      });
    } else if (n.saturatedFat > highCap) {
      const penalty = -Math.min(20, Math.round(8 + (n.saturatedFat - highCap) * 1.2));
      adjustment += penalty;
      factors.push({
        key: 'sat_fat_high',
        metric: 'saturatedFat',
        impact: penalty,
        measuredValue: `${n.saturatedFat}g / ${unitLabel}`,
        direction: 'negative',
      });
    } else {
      adjustment -= 4;
      factors.push({
        key: 'sat_fat_moderate',
        metric: 'saturatedFat',
        impact: -4,
        measuredValue: `${n.saturatedFat}g / ${unitLabel}`,
        direction: 'neutral',
      });
    }
  } else if (n.fat !== null && n.fat > (isLiquid ? 5 : 17.5)) {
    const penalty = -Math.min(12, Math.round(5 + (n.fat - (isLiquid ? 5 : 17.5)) * 0.35));
    adjustment += penalty;
    factors.push({
      key: 'total_fat_high',
      metric: 'fat',
      impact: penalty,
      measuredValue: `${n.fat}g / ${unitLabel}`,
      direction: 'negative',
    });
  }

  // 3. Salt & Sodium
  if (n.salt !== null) {
    if (n.salt <= 0.3) {
      adjustment += 5;
      factors.push({
        key: 'salt_low',
        metric: 'salt',
        impact: 5,
        measuredValue: `${n.salt}g (${sodiumMgPer100}mg Na) / ${unitLabel}`,
        direction: 'positive',
      });
    } else if (n.salt >= 2.0) {
      const penalty = -Math.min(22, Math.round(14 + (n.salt - 2.0) * 3.5));
      adjustment += penalty;
      factors.push({
        key: 'salt_very_high',
        metric: 'salt',
        impact: penalty,
        measuredValue: `${n.salt}g (${sodiumMgPer100}mg Na) / ${unitLabel}`,
        direction: 'negative',
      });
    } else if (n.salt >= 1.2) {
      const penalty = -Math.round(7 + (n.salt - 1.2) * 8);
      adjustment += penalty;
      factors.push({
        key: 'salt_high',
        metric: 'salt',
        impact: penalty,
        measuredValue: `${n.salt}g (${sodiumMgPer100}mg Na) / ${unitLabel}`,
        direction: 'negative',
      });
    } else if (n.salt > 0.6) {
      adjustment -= 3;
      factors.push({
        key: 'salt_moderate',
        metric: 'salt',
        impact: -3,
        measuredValue: `${n.salt}g (${sodiumMgPer100}mg Na) / ${unitLabel}`,
        direction: 'neutral',
      });
    }
  }

  // 4. Energy density (Calories per 100g / 100ml)
  if (n.calories !== null) {
    if (isLiquid) {
      if (n.calories >= 55) {
        const penalty = -Math.min(14, Math.round(5 + (n.calories - 55) * 0.18));
        adjustment += penalty;
        factors.push({
          key: 'calories_high',
          metric: 'calories',
          impact: penalty,
          measuredValue: `${n.calories} kcal / ${unitLabel}`,
          direction: 'negative',
        });
      }
    } else {
      if (n.calories >= 450) {
        const penalty = -Math.min(14, Math.round(6 + (n.calories - 450) * 0.04));
        adjustment += penalty;
        factors.push({
          key: 'calories_high',
          metric: 'calories',
          impact: penalty,
          measuredValue: `${n.calories} kcal / ${unitLabel}`,
          direction: 'negative',
        });
      } else if (n.calories >= 360) {
        adjustment -= 4;
        factors.push({
          key: 'calories_moderate',
          metric: 'calories',
          impact: -4,
          measuredValue: `${n.calories} kcal / ${unitLabel}`,
          direction: 'neutral',
        });
      }
    }
  }

  // 5. Beneficial Fiber (positive credit)
  if (n.fiber !== null) {
    if (n.fiber >= 6) {
      const credit = Math.min(16, Math.round(10 + (n.fiber - 6) * 0.8));
      adjustment += credit;
      factors.push({
        key: 'fiber_high',
        metric: 'fiber',
        impact: credit,
        measuredValue: `${n.fiber}g / ${unitLabel}`,
        direction: 'positive',
      });
    } else if (n.fiber >= 3) {
      adjustment += 6;
      factors.push({
        key: 'fiber_good',
        metric: 'fiber',
        impact: 6,
        measuredValue: `${n.fiber}g / ${unitLabel}`,
        direction: 'positive',
      });
    }
  }

  // 6. Beneficial Protein (positive credit)
  if (n.protein !== null) {
    const highProt = isLiquid ? 5 : 12;
    const goodProt = isLiquid ? 2.5 : 6;
    if (n.protein >= highProt) {
      const credit = Math.min(14, Math.round(9 + (n.protein - highProt) * 0.35));
      adjustment += credit;
      factors.push({
        key: 'protein_high',
        metric: 'protein',
        impact: credit,
        measuredValue: `${n.protein}g / ${unitLabel}`,
        direction: 'positive',
      });
    } else if (n.protein >= goodProt) {
      adjustment += 5;
      factors.push({
        key: 'protein_good',
        metric: 'protein',
        impact: 5,
        measuredValue: `${n.protein}g / ${unitLabel}`,
        direction: 'positive',
      });
    }
  }

  // 7. Ingredient-level deterministic signals (only when ingredientsText is actually present)
  if (product.ingredientsText && product.ingredientsText.trim().length > 0) {
    const ingLower = product.ingredientsText.toLowerCase();
    if (/\b(whole grain|whole wheat|whole oats|rolled oats|quinoa|brown rice)\b/.test(ingLower)) {
      adjustment += 5;
      factors.push({
        key: 'ingredients_whole_grain',
        metric: 'ingredients',
        impact: 5,
        measuredValue: 'Whole-grain base',
        direction: 'positive',
      });
    }
    if (/\b(high fructose corn syrup|corn syrup|glucose-fructose|invert sugar)\b/.test(ingLower)) {
      adjustment -= 6;
      factors.push({
        key: 'ingredients_refined_sweetener',
        metric: 'ingredients',
        impact: -6,
        measuredValue: 'Refined syrup',
        direction: 'negative',
      });
    }
    const additiveHits = (
      ingLower.match(
        /\b(red 40|yellow 5|yellow 6|blue 1|caramel color|bht|bha|tbhq|sodium benzoate|potassium sorbate|monosodium glutamate|partially hydrogenated)\b/g,
      ) || []
    ).length;
    if (additiveHits > 0) {
      const penalty = -Math.min(8, additiveHits * 3);
      adjustment += penalty;
      factors.push({
        key: 'ingredients_additives',
        metric: 'ingredients',
        impact: penalty,
        measuredValue: `${additiveHits}`,
        direction: 'negative',
      });
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(HEALTH_SCORE_CONFIG.BASELINE_SCORE + adjustment)));
  const verdict: HealthVerdict =
    score >= HEALTH_SCORE_CONFIG.RECOMMENDED_MIN
      ? 'recommended'
      : score >= HEALTH_SCORE_CONFIG.LIMIT_MIN
        ? 'limit'
        : 'avoid';

  // Sort factors by absolute impact descending so the most decisive reasons lead
  factors.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  return {
    score,
    verdict,
    baseline: HEALTH_SCORE_CONFIG.BASELINE_SCORE,
    knownNutrientCount,
    totalTrackedNutrients: 7,
    unitType: product.unitType,
    sodiumMgPer100,
    factors,
    netAdjustment: adjustment,
  };
}
