import {LanguageCode} from '../types';
import {TranslationBundle} from './types';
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

export type {TranslationBundle} from './types';
export {formatMsg} from './types';
export {SUPPORTED_LANGUAGES, getLanguageMeta} from './languages';

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: EN_BUNDLE,
  hi: HI_BUNDLE,
  kn: KN_BUNDLE,
  te: TE_BUNDLE,
  ta: TA_BUNDLE,
  ml: ML_BUNDLE,
  mr: MR_BUNDLE,
  bn: BN_BUNDLE,
  gu: GU_BUNDLE,
  pa: PA_BUNDLE,
  es: ES_BUNDLE,
  fr: FR_BUNDLE,
};
