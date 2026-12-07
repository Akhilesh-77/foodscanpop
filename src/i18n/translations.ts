import {LanguageCode} from '../types';

export interface TranslationBundle {
  tagline: string;
  navHome: string;
  navScan: string;
  navDirectory: string;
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
  dataNoticeShort: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: {
    tagline: "What's Really in Your Food?",
    navHome: 'Home',
    navScan: 'Scan',
    navDirectory: 'UPC List',
    navCompare: 'Compare',
    navHistory: 'History',
    navProfile: 'Profile',
    navAlternatives: 'Better Swaps',
    navReceipt: 'Receipt Scan',
    greetingMorning: 'Good morning',
    greetingAfternoon: 'Hey there',
    greetingEvening: 'Good evening',
    scanYourFood: 'Scan Your Food',
    searchPlaceholder: 'Search by product name or enter UPC barcode...',
    dataNoticeShort: 'Powered by Open Food Facts · 120 verified offline UPCs',
  },
  es: {
    tagline: '¿Qué hay realmente en tu comida?',
    navHome: 'Inicio',
    navScan: 'Escanear',
    navDirectory: 'Lista UPC',
    navCompare: 'Comparar',
    navHistory: 'Historial',
    navProfile: 'Perfil',
    navAlternatives: 'Alternativas',
    navReceipt: 'Recibo',
    greetingMorning: 'Buenos días',
    greetingAfternoon: 'Hola',
    greetingEvening: 'Buenas noches',
    scanYourFood: 'Escanea tu Comida',
    searchPlaceholder: 'Buscar por nombre o ingresar código UPC...',
    dataNoticeShort: 'Con datos de Open Food Facts · 120 UPCs verificados',
  },
  fr: {
    tagline: "Qu'y a-t-il vraiment dans vos aliments ?",
    navHome: 'Accueil',
    navScan: 'Scanner',
    navDirectory: 'Codes UPC',
    navCompare: 'Comparer',
    navHistory: 'Historique',
    navProfile: 'Profil',
    navAlternatives: 'Alternatives',
    navReceipt: 'Ticket',
    greetingMorning: 'Bonjour',
    greetingAfternoon: 'Salut',
    greetingEvening: 'Bonsoir',
    scanYourFood: 'Scanner un Produit',
    searchPlaceholder: 'Rechercher un produit ou saisir un code UPC...',
    dataNoticeShort: 'Alimenté par Open Food Facts · 120 UPC vérifiés',
  },
  hi: {
    tagline: 'आपके खाने में असल में क्या है?',
    navHome: 'होम',
    navScan: 'स्कैन',
    navDirectory: 'UPC सूची',
    navCompare: 'तुलना',
    navHistory: 'हिस्ट्री',
    navProfile: 'प्रोफ़ाइल',
    navAlternatives: 'बेहतर विकल्प',
    navReceipt: 'रसीद स्कैन',
    greetingMorning: 'सुप्रभात',
    greetingAfternoon: 'नमस्ते',
    greetingEvening: 'शुभ संध्या',
    scanYourFood: 'अपना खाना स्कैन करें',
    searchPlaceholder: 'उत्पाद का नाम या UPC बारकोड खोजें...',
    dataNoticeShort: 'Open Food Facts द्वारा संचालित · 120 सत्यापित UPC',
  },
};
