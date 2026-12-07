import React, {useState} from 'react';
import {PlusCircle, X} from 'lucide-react';
import {CatalogProductRecord, ProductCategory} from '../types';
import {normalizeBarcode} from '../utils/barcode';

interface ManualProductModalProps {
  initialBarcode: string;
  onClose: () => void;
  onSave: (product: CatalogProductRecord) => void;
}

const CATEGORIES: ProductCategory[] = [
  'Snacks',
  'Cereals',
  'Beverages',
  'Dairy & Yogurt',
  'Instant Meals',
];

function parseOptionalNumber(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : null;
}

export const ManualProductModal: React.FC<ManualProductModalProps> = ({
  initialBarcode,
  onClose,
  onSave,
}) => {
  const [barcode, setBarcode] = useState(normalizeBarcode(initialBarcode));
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Snacks');
  const [unitType, setUnitType] = useState<'g' | 'ml'>('g');
  const [servingLabel, setServingLabel] = useState('');
  const [calories, setCalories] = useState('');
  const [sugar, setSugar] = useState('');
  const [salt, setSalt] = useState('');
  const [fat, setFat] = useState('');
  const [protein, setProtein] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = normalizeBarcode(barcode);
    if (!cleanedCode || cleanedCode.length < 4) {
      setError('Please enter a valid barcode / UPC string.');
      return;
    }
    if (!name.trim()) {
      setError('Please enter the product name.');
      return;
    }

    const per100 = {
      calories: parseOptionalNumber(calories),
      sugar: parseOptionalNumber(sugar),
      salt: parseOptionalNumber(salt),
      fat: parseOptionalNumber(fat),
      saturatedFat: null,
      protein: parseOptionalNumber(protein),
      fiber: null,
    };

    const record: CatalogProductRecord = {
      id: cleanedCode,
      barcode: cleanedCode,
      name: name.trim(),
      brand: brand.trim() || 'Brand not specified',
      category,
      imageUrl: null,
      servingLabel: servingLabel.trim() || null,
      servingGrams: null,
      unitType,
      per100,
      perServing: {
        calories: null,
        sugar: null,
        salt: null,
        fat: null,
        saturatedFat: null,
        protein: null,
        fiber: null,
      },
      ingredientsText: ingredientsText.trim() || null,
      allergens: [],
      dietaryTags: [],
      verificationStatus: 'user_submitted',
      dataSource: 'User Submitted (Stored Locally on This Device)',
    };

    onSave(record);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-product-title"
    >
      <div className="pop-card max-h-[90vh] w-full max-w-lg overflow-y-auto bg-[#FAF7F0] dark:bg-[#1D1B24] p-6 text-[#141414] dark:text-[#FAF7F0]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
              Missing Product Submission · Saved Locally
            </p>
            <h2 id="manual-product-title" className="font-display text-2xl font-extrabold">
              Add Missing Product
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add product form"
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#141414] dark:border-[#4A455C] bg-white dark:bg-[#272433] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#141414]/75 dark:text-[#FAF7F0]/75">
          Enter details directly from the package label. Blank nutritional fields will be shown honestly as &ldquo;Not listed&rdquo;. This record is clearly marked as user-submitted local data.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border-2 border-[#141414] bg-[#FFD0E3] px-3.5 py-2.5 text-xs font-bold text-[#141414]"
            >
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mp-barcode" className="block text-xs font-bold">
                UPC / Barcode (string) *
              </label>
              <input
                id="mp-barcode"
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                required
                placeholder="0016000170032"
                className="pop-input mt-1 min-h-[44px] w-full bg-white dark:bg-[#272433] px-3 font-mono-num text-sm font-bold"
              />
            </div>

            <div>
              <label htmlFor="mp-category" className="block text-xs font-bold">
                Category
              </label>
              <select
                id="mp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="pop-input mt-1 min-h-[44px] w-full bg-white dark:bg-[#272433] px-3 text-sm font-bold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mp-name" className="block text-xs font-bold">
                Product Name *
              </label>
              <input
                id="mp-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. Organic Oat Crackers"
                className="pop-input mt-1 min-h-[44px] w-full bg-white dark:bg-[#272433] px-3 text-sm font-semibold"
              />
            </div>

            <div>
              <label htmlFor="mp-brand" className="block text-xs font-bold">
                Brand
              </label>
              <input
                id="mp-brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Harvest Mill"
                className="pop-input mt-1 min-h-[44px] w-full bg-white dark:bg-[#272433] px-3 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mp-serving" className="block text-xs font-bold">
                Serving Size (optional)
              </label>
              <input
                id="mp-serving"
                type="text"
                value={servingLabel}
                onChange={(e) => setServingLabel(e.target.value)}
                placeholder="e.g. 1 bar (40g)"
                className="pop-input mt-1 min-h-[44px] w-full bg-white dark:bg-[#272433] px-3 text-sm font-semibold"
              />
            </div>

            <div>
              <label htmlFor="mp-unit" className="block text-xs font-bold">
                Measurement Unit
              </label>
              <select
                id="mp-unit"
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as 'g' | 'ml')}
                className="pop-input mt-1 min-h-[44px] w-full bg-white dark:bg-[#272433] px-3 text-sm font-bold"
              >
                <option value="g">Solid food (per 100g)</option>
                <option value="ml">Beverage / liquid (per 100ml)</option>
              </select>
            </div>
          </div>

          <div className="border-t-2 border-[#141414]/15 dark:border-white/10 pt-3">
            <p className="text-xs font-extrabold">
              Optional Nutrition per 100{unitType} (leave blank if unavailable)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {[
                {id: 'mp-cal', label: 'kcal', val: calories, set: setCalories},
                {id: 'mp-sug', label: 'Sugar (g)', val: sugar, set: setSugar},
                {id: 'mp-sal', label: 'Salt (g)', val: salt, set: setSalt},
                {id: 'mp-fat', label: 'Fat (g)', val: fat, set: setFat},
                {id: 'mp-pro', label: 'Protein (g)', val: protein, set: setProtein},
              ].map((f) => (
                <div key={f.id}>
                  <label htmlFor={f.id} className="block text-[11px] font-bold">
                    {f.label}
                  </label>
                  <input
                    id={f.id}
                    type="number"
                    min="0"
                    step="0.1"
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    placeholder="—"
                    className="pop-input mt-1 min-h-[40px] w-full bg-white dark:bg-[#272433] px-2.5 font-mono-num text-xs font-bold"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="mp-ingredients" className="block text-xs font-bold">
              Ingredients List (optional, comma-separated)
            </label>
            <textarea
              id="mp-ingredients"
              rows={3}
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              placeholder="Whole grain oats, honey, sunflower oil, sea salt..."
              className="pop-input mt-1 w-full bg-white dark:bg-[#272433] p-3 text-xs font-semibold"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="pop-btn min-h-[44px] bg-white dark:bg-[#272433] px-5 py-2 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="pop-btn inline-flex min-h-[44px] items-center gap-2 bg-[#38E59D] px-6 py-2 text-xs font-extrabold text-[#141414] cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Save &amp; Open Product</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
