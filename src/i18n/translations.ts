import {LanguageCode} from '../types';
import {ExtendedTranslationPart, FullTranslationBundle, TranslationBundle} from './types';
import {EN_BUNDLE} from './locales/en';
import {HI_BUNDLE} from './locales/hi';
import {KN_BUNDLE} from './locales/kn';
import {TE_BUNDLE} from './locales/te';
import {TA_BUNDLE} from './locales/ta';
import {ML_BUNDLE} from './locales/ml';
import {MR_BUNDLE} from './locales/mr';
import {BN_BUNDLE} from './locales/bn';
import {GU_BUNDLE} from './locales/gu';
import {PA_BUNDLE} from './locales/pa';
import {ES_BUNDLE} from './locales/es';
import {FR_BUNDLE} from './locales/fr';
import {EXTENDED_CORE} from './extendedCore';
import {EXTENDED_MORE} from './extendedMore';
import {WORKFLOW_CORE} from './workflowCore';
import {WORKFLOW_MORE} from './workflowMore';
import {WorkflowAndAiTranslationPart} from './types';

export type {FullTranslationBundle as TranslationBundle} from './types';
export {formatMsg} from './types';
export {SUPPORTED_LANGUAGES, getLanguageMeta} from './languages';

/**
 * Strips legacy "POP" suffix from brand strings across all 12 base locale bundles
 * so the rebranded professional FoodScan identity stays consistent in every language.
 */
function sanitizeBrandInBundle(base: TranslationBundle): TranslationBundle {
  const cleaned: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(base)) {
    if (typeof val === 'string') {
      cleaned[key] = val.replace(/\bFoodScan\s+POP\b/g, 'FoodScan').replace(/\bFOODSCAN\s+POP\b/g, 'FoodScan');
    } else {
      cleaned[key] = val;
    }
  }
  return cleaned as unknown as TranslationBundle;
}

function mergeBundle(
  base: TranslationBundle,
  ext: ExtendedTranslationPart,
  wf: WorkflowAndAiTranslationPart,
): FullTranslationBundle {
  return {
    ...sanitizeBrandInBundle(base),
    ...ext,
    ...wf,
  };
}

export const TRANSLATIONS: Record<LanguageCode, FullTranslationBundle> = {
  en: mergeBundle(EN_BUNDLE, EXTENDED_CORE.en, WORKFLOW_CORE.en),
  hi: mergeBundle(HI_BUNDLE, EXTENDED_CORE.hi, WORKFLOW_CORE.hi),
  kn: mergeBundle(KN_BUNDLE, EXTENDED_CORE.kn, WORKFLOW_CORE.kn),
  te: mergeBundle(TE_BUNDLE, EXTENDED_CORE.te, WORKFLOW_CORE.te),
  ta: mergeBundle(TA_BUNDLE, EXTENDED_CORE.ta, WORKFLOW_CORE.ta),
  ml: mergeBundle(ML_BUNDLE, EXTENDED_CORE.ml, WORKFLOW_CORE.ml),
  mr: mergeBundle(MR_BUNDLE, EXTENDED_MORE.mr, WORKFLOW_MORE.mr),
  bn: mergeBundle(BN_BUNDLE, EXTENDED_MORE.bn, WORKFLOW_MORE.bn),
  gu: mergeBundle(GU_BUNDLE, EXTENDED_MORE.gu, WORKFLOW_MORE.gu),
  pa: mergeBundle(PA_BUNDLE, EXTENDED_MORE.pa, WORKFLOW_MORE.pa),
  es: mergeBundle(ES_BUNDLE, EXTENDED_MORE.es, WORKFLOW_MORE.es),
  fr: mergeBundle(FR_BUNDLE, EXTENDED_MORE.fr, WORKFLOW_MORE.fr),
};
