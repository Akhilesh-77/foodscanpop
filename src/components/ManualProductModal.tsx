import React, {useState} from 'react';
import {PlusCircle, X} from 'lucide-react';
import {useApp} from '../context/AppContext';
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
  const {t} = useApp();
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
  const [saturatedFat, setSaturatedFat] = useState('');
  const [protein, setProtein] = useState('');
  const [fiber, setFiber] = useState('');
  const [allergensInput, setAllergensInput] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = normalizeBarcode(barcode);
    if (!cleanedCode || cleanedCode.length < 4) {
      setError(t.errEnterBarcode);
      return;
    }
    if (!name.trim()) {
      setError(t.errEnterName);
      return;
    }

    const per100 = {
      calories: parseOptionalNumber(calories),
      sugar: parseOptionalNumber(sugar),
      salt: parseOptionalNumber(salt),
      fat: parseOptionalNumber(fat),
      saturatedFat: parseOptionalNumber(saturatedFat),
      protein: parseOptionalNumber(protein),
      fiber: parseOptionalNumber(fiber),
    };

    const allergens = allergensInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const record: CatalogProductRecord = {
      id: cleanedCode,
      barcode: cleanedCode,
      name: name.trim(),
      brand: brand.trim() || t.brandNotListed,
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
      allergens,
      dietaryTags: [],
      verificationStatus: 'user_submitted',
      dataSource: t.userAddedRecord,
      cachedAt: new Date().toISOString(),
    };

    onSave(record);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-product-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fs-card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              {t.addProductSubtitle}
            </p>
            <h2 id="manual-product-title" className="mt-0.5 font-display text-xl font-bold">
              {t.addProductTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {t.addProductDesc}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mp-barcode" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.fieldBarcode} *
              </label>
              <input
                id="mp-barcode"
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                required
                placeholder="0016000170032"
                className="fs-input mt-1 min-h-[42px] w-full px-3 font-mono-num text-sm font-semibold"
              />
            </div>

            <div>
              <label htmlFor="mp-category" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.fieldCategory}
              </label>
              <select
                id="mp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="fs-input mt-1 min-h-[42px] w-full px-3 text-sm font-medium"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mp-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.fieldProductName} *
              </label>
              <input
                id="mp-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="fs-input mt-1 min-h-[42px] w-full px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mp-brand" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.fieldBrand}
              </label>
              <input
                id="mp-brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="fs-input mt-1 min-h-[42px] w-full px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mp-serving" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.fieldServing}
              </label>
              <input
                id="mp-serving"
                type="text"
                value={servingLabel}
                onChange={(e) => setServingLabel(e.target.value)}
                className="fs-input mt-1 min-h-[42px] w-full px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mp-unit" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.fieldUnit}
              </label>
              <select
                id="mp-unit"
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as 'g' | 'ml')}
                className="fs-input mt-1 min-h-[42px] w-full px-3 text-sm font-medium"
              >
                <option value="g">{t.unitSolid}</option>
                <option value="ml">{t.unitLiquid}</option>
              </select>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {t.optionalNutrition}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {t.manualLabelTip}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                {id: 'mp-cal', label: t.calories, val: calories, set: setCalories},
                {id: 'mp-sug', label: t.sugar, val: sugar, set: setSugar},
                {id: 'mp-sal', label: t.salt, val: salt, set: setSalt},
                {id: 'mp-fat', label: t.fat, val: fat, set: setFat},
                {id: 'mp-sfat', label: t.fieldSaturatedFat, val: saturatedFat, set: setSaturatedFat},
                {id: 'mp-pro', label: t.protein, val: protein, set: setProtein},
                {id: 'mp-fib', label: t.fieldFiber, val: fiber, set: setFiber},
              ].map((f) => (
                <div key={f.id}>
                  <label htmlFor={f.id} className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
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
                    className="fs-input mt-1 min-h-[38px] w-full px-2.5 font-mono-num text-xs font-semibold"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="mp-allergens" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.fieldAllergens}
            </label>
            <input
              id="mp-allergens"
              type="text"
              value={allergensInput}
              onChange={(e) => setAllergensInput(e.target.value)}
              className="fs-input mt-1 min-h-[42px] w-full px-3 text-xs"
            />
          </div>

          <div>
            <label htmlFor="mp-ingredients" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.fieldIngredients}
            </label>
            <textarea
              id="mp-ingredients"
              rows={3}
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              className="fs-input mt-1 w-full p-3 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{t.saveAndOpen}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
