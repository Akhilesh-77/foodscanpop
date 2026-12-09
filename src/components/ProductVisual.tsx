import React, {useEffect, useState} from 'react';
import {Package} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {CatalogProductRecord, ProductCategory} from '../types';

interface ProductVisualProps {
  product: CatalogProductRecord;
  className?: string;
}

const CATEGORY_BG: Record<ProductCategory, string> = {
  Cereals: 'bg-amber-50/70 dark:bg-amber-950/30',
  Beverages: 'bg-sky-50/70 dark:bg-sky-950/30',
  Snacks: 'bg-teal-50/70 dark:bg-teal-950/30',
  'Dairy & Yogurt': 'bg-indigo-50/70 dark:bg-indigo-950/30',
  'Instant Meals': 'bg-slate-100 dark:bg-slate-800/70',
};

export const ProductVisual: React.FC<ProductVisualProps> = ({product, className = ''}) => {
  const {t} = useApp();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [product.imageUrl, product.barcode]);

  const showRealPhoto = Boolean(product.imageUrl) && !imgFailed;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-800 ${
        showRealPhoto ? 'bg-white dark:bg-slate-950' : CATEGORY_BG[product.category]
      } ${className}`}
    >
      {showRealPhoto ? (
        <img
          src={product.imageUrl!}
          alt={`${product.name} — ${product.brand}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain p-2"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-2.5 text-center text-slate-700 dark:text-slate-300">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-400">
            <Package className="h-4 w-4" />
          </div>
          <p className="mt-1.5 line-clamp-2 text-[11px] font-semibold leading-tight">
            {product.name}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            {t.noPhotoListed}
          </p>
        </div>
      )}
    </div>
  );
};
