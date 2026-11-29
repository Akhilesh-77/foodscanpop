import {LanguageCode} from '../types';

export interface TranslationBundle {
  tagline: string;
  navHome: string;
  navScan: string;
  navCompare: string;
  navHistory: string;
  navProfile: string;
  navAlternatives: string;
  navReceipt: string;
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  scanYourFood: string;
  searchPlaceholder: string;
  demoNoticeShort: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: {
    tagline: "What's Really in Your Food?",
    navHome: 'Home',
    navScan: 'Scan',
    navCompare: 'Compare',
    navHistory: 'History',
    navProfile: 'Profile',
    navAlternatives: 'Better Swaps',
    navReceipt: 'Receipt Scan',
    greetingMorning: 'Good morning',
    greetingAfternoon: 'Hey there',
    greetingEvening: 'Good evening',
    scanYourFood: 'Scan Your Food',
    searchPlaceholder: 'Search snacks, cereals, drinks, or barcodes...',
    demoNoticeShort: 'Prototype using demonstration packaged-food data',
  },
  es: {
    tagline: '¿Qué hay realmente en tu comida?',
    navHome: 'Inicio',
    navScan: 'Escanear',
    navCompare: 'Comparar',
    navHistory: 'Historial',
    navProfile: 'Perfil',
    navAlternatives: 'Alternativas',
    navReceipt: 'Recibo',
    greetingMorning: 'Buenos días',
    greetingAfternoon: 'Hola',
    greetingEvening: 'Buenas noches',
    scanYourFood: 'Escanea tu Comida',
    searchPlaceholder: 'Buscar productos, marcas o códigos de barras...',
    demoNoticeShort: 'Prototipo con datos de demostración de alimentos',
  },
  fr: {
    tagline: "Qu'y a-t-il vraiment dans vos aliments ?",
    navHome: 'Accueil',
    navScan: 'Scanner',
    navCompare: 'Comparer',
    navHistory: 'Historique',
    navProfile: 'Profil',
    navAlternatives: 'Alternatives',
    navReceipt: 'Ticket',
    greetingMorning: 'Bonjour',
    greetingAfternoon: 'Salut',
    greetingEvening: 'Bonsoir',
    scanYourFood: 'Scanner un Produit',
    searchPlaceholder: 'Rechercher un produit, une marque ou un code-barres...',
    demoNoticeShort: 'Prototype utilisant des données de démonstration',
  },
  hi: {
    tagline: 'आपके खाने में असल में क्या है?',
    navHome: 'होम',
    navScan: 'स्कैन',
    navCompare: 'तुलना',
    navHistory: 'हिस्ट्री',
    navProfile: 'प्रोफ़ाइल',
    navAlternatives: 'बेहतर विकल्प',
    navReceipt: 'रसीद स्कैन',
    greetingMorning: 'सुप्रभात',
    greetingAfternoon: 'नमस्ते',
    greetingEvening: 'शुभ संध्या',
    scanYourFood: 'अपना खाना स्कैन करें',
    searchPlaceholder: 'स्नैक्स, ड्रिंक्स या बारकोड खोजें...',
    demoNoticeShort: 'डेमो फूड डेटा के साथ प्रोटोटाइप',
  },
};
