import {LanguageCode} from '../types';

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  bcp47: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  {code: 'en', nativeName: 'English', englishName: 'English', bcp47: 'en-IN'},
  {code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', bcp47: 'hi-IN'},
  {code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', bcp47: 'kn-IN'},
  {code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', bcp47: 'te-IN'},
  {code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', bcp47: 'ta-IN'},
  {code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', bcp47: 'ml-IN'},
  {code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', bcp47: 'mr-IN'},
  {code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', bcp47: 'bn-IN'},
  {code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', bcp47: 'gu-IN'},
  {code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', bcp47: 'pa-IN'},
  {code: 'es', nativeName: 'Español', englishName: 'Spanish', bcp47: 'es-ES'},
  {code: 'fr', nativeName: 'Français', englishName: 'French', bcp47: 'fr-FR'},
];

export function getLanguageMeta(code: LanguageCode): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0];
}
