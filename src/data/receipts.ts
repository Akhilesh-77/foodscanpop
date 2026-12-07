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
    dateLabel: 'Dec 06, 2026 · 14:22',
    description: 'Afternoon study snacks, soda, and crunchy chips matched to real verified UPCs.',
    accent: 'pink',
    items: [
      {rawText: 'CINNAMON TOAST CRUNCH', productId: '0016000122543', quantity: 1, priceUsd: 4.49},
      {rawText: 'COCA-COLA 12OZ CAN', productId: '0049000050103', quantity: 2, priceUsd: 3.18},
      {rawText: 'DORITOS NACHO CHIPS', productId: '0028400047456', quantity: 1, priceUsd: 4.29},
      {rawText: 'OREO COOKIES', productId: '0044000060237', quantity: 1, priceUsd: 3.99},
      {rawText: 'REUSABLE TOTE BAG', productId: null, quantity: 1, priceUsd: 0.99},
    ],
  },
  {
    id: 'post-gym-basket',
    title: 'Post-Gym Snack Basket',
    storeName: 'FreshBeat Urban Market',
    dateLabel: 'Dec 05, 2026 · 18:45',
    description: 'High-protein shake, RXBAR, Babybel cheese, and sparkling water.',
    accent: 'mint',
    items: [
      {rawText: 'FAIRLIFE CORE POWER 26G', productId: '0811620021968', quantity: 2, priceUsd: 6.98},
      {rawText: 'BLUEBERRY RXBAR', productId: '0857777004195', quantity: 2, priceUsd: 4.98},
      {rawText: 'BABYBEL ORIGINAL CHEESE', productId: '0041757026103', quantity: 1, priceUsd: 4.49},
      {rawText: 'LACROIX LIMONCELLO', productId: '0012993441111', quantity: 2, priceUsd: 2.50},
      {rawText: 'CAMPBELLS SIPPING SOUP', productId: '0051000246332', quantity: 1, priceUsd: 2.79},
    ],
  },
  {
    id: 'weekly-pantry-mix',
    title: 'Weekly Pantry Restock',
    storeName: 'MetroGrocer Supercenter',
    dateLabel: 'Dec 04, 2026 · 11:08',
    description: 'Breakfast staples, oat milk, peanut butter, and baked crackers.',
    accent: 'yellow',
    items: [
      {rawText: 'CHEERIOS ORIGINAL', productId: '0016000170032', quantity: 1, priceUsd: 4.29},
      {rawText: 'OATLY BARISTA OAT MILK', productId: '0190646631727', quantity: 1, priceUsd: 4.79},
      {rawText: 'JIF PEANUT BUTTER', productId: '0051500243213', quantity: 1, priceUsd: 3.69},
      {rawText: 'GOLDFISH BAKED CRACKERS', productId: '0014100085461', quantity: 1, priceUsd: 3.29},
      {rawText: 'FRESH BANANAS (UNPACKAGED)', productId: null, quantity: 1, priceUsd: 1.45},
    ],
  },
];
