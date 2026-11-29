import {ReceiptLineItem} from '../types';

export interface SampleReceiptTemplate {
  id: string;
  title: string;
  storeName: string;
  dateLabel: string;
  description: string;
  accent: 'yellow' | 'pink' | 'mint';
  items: ReceiptLineItem[];
}

export const SAMPLE_RECEIPTS: SampleReceiptTemplate[] = [
  {
    id: 'campus-quick-run',
    title: 'Campus Quick Run',
    storeName: 'POP Mart Corner Grocer',
    dateLabel: 'Nov 28, 2026 · 14:22',
    description: 'Late-afternoon study snacks, soda, and instant cup noodles.',
    accent: 'pink',
    items: [
      {rawText: 'ZAP OS HONEY CRUNCH 340G', productId: 'zap-os-honey', quantity: 1, priceUsd: 4.29},
      {rawText: 'BERRY FIZZZ SODA 355ML', productId: 'berry-fizzz-soda', quantity: 2, priceUsd: 3.58},
      {rawText: 'CRUNCHY TRIANGLES NACHO', productId: 'crunchy-triangles-nacho', quantity: 1, priceUsd: 3.99},
      {rawText: 'VOLT SPICE RAMEN CUP', productId: 'spicy-cup-noodles', quantity: 1, priceUsd: 1.99},
      {rawText: 'REUSABLE TOTE BAG', productId: null, quantity: 1, priceUsd: 0.99},
    ],
  },
  {
    id: 'post-gym-basket',
    title: 'Post-Gym Snack Basket',
    storeName: 'FreshBeat Urban Market',
    dateLabel: 'Nov 27, 2026 · 18:45',
    description: 'Protein-focused yogurt, oat bars, chickpea puffs, and sparkling water.',
    accent: 'mint',
    items: [
      {rawText: 'NORDIC PLAIN SKYR 150G', productId: 'plain-skyr-tub', quantity: 2, priceUsd: 5.78},
      {rawText: 'OAT & ALMOND BAR 60G', productId: 'oat-almond-bar', quantity: 2, priceUsd: 5.38},
      {rawText: 'SNAPPEA CHICKPEA PUFFS', productId: 'roasted-chickpea-puffs', quantity: 1, priceUsd: 3.29},
      {rawText: 'ZESTWAVE LIME WATER', productId: 'citrus-spark-water', quantity: 2, priceUsd: 2.98},
      {rawText: 'SUNGRAIN LENTIL CUP', productId: 'lentil-quinoa-bowl', quantity: 1, priceUsd: 3.79},
    ],
  },
  {
    id: 'weekly-pantry-mix',
    title: 'Weekly Pantry Restock',
    storeName: 'MetroGrocer Supercenter',
    dateLabel: 'Nov 25, 2026 · 11:08',
    description: 'Balanced breakfast staples, iced oat coffee, yogurt swirl, and pantry cups.',
    accent: 'yellow',
    items: [
      {rawText: 'MORNIN ROLLED OATS 500G', productId: 'oats-plain-pop', quantity: 1, priceUsd: 3.19},
      {rawText: 'CLOUD GREEK BERRY 150G', productId: 'cloud-greek-berry', quantity: 2, priceUsd: 4.98},
      {rawText: 'VELVET OAT COLD BREW', productId: 'oat-latte-cold', quantity: 2, priceUsd: 6.98},
      {rawText: 'SUNGRAIN LENTIL QUINOA', productId: 'lentil-quinoa-bowl', quantity: 1, priceUsd: 3.79},
      {rawText: 'FRESH BANANAS BUNCH (UNPACKAGED)', productId: null, quantity: 1, priceUsd: 1.45},
    ],
  },
];
