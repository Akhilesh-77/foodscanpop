import React, {useEffect, useState} from 'react';
import {Package} from 'lucide-react';
import {CatalogProductRecord, ProductCategory} from '../types';

interface ProductVisualProps {
  product: CatalogProductRecord;
  className?: string;
}

const CATEGORY_BG: Record<ProductCategory, string> = {
  Cereals: 'bg-[#FFF59D] dark:bg-[#3A3418]',
  Beverages: 'bg-[#C7F9E2] dark:bg-[#19382B]',
  Snacks: 'bg-[#FFD0E3] dark:bg-[#3A1E2D]',
  'Dairy & Yogurt': 'bg-[#E5DBFF] dark:bg-[#2B2142]',
  'Instant Meals': 'bg-[#FFE600]/45 dark:bg-[#352E18]',
};

export const ProductVisual: React.FC<ProductVisualProps> = ({product, className = ''}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [product.imageUrl, product.barcode]);

  const showRealPhoto = Boolean(product.imageUrl) && !imgFailed;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden border-2 border-[#141414] dark:border-[#3E3A4D] ${
        showRealPhoto ? 'bg-white dark:bg-[#FAF7F0]' : CATEGORY_BG[product.category]
      } ${className}`}
    >
      {showRealPhoto ? (
        <img
          src={product.imageUrl!}
          alt={`${product.name} by ${product.brand} product photograph`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain p-2"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-3 text-center text-[#141414] dark:text-[#FAF7F0]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#141414] bg-[#FFE600] text-[#141414] shadow-[2px_2px_0px_#141414]">
            <Package className="h-5 w-5" />
          </div>
          <p className="mt-2 line-clamp-2 font-display text-xs font-extrabold leading-tight">
            {product.name}
          </p>
          <p className="mt-0.5 font-mono-num text-[10px] opacity-70">
            No photo listed
          </p>
        </div>
      )}
    </div>
  );
};
