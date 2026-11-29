import React, {useState} from 'react';
import {Product} from '../types';

interface ProductVisualProps {
  product: Product;
  className?: string;
}

const ACCENT_BG: Record<Product['accentColor'], string> = {
  yellow: 'bg-[#FFF59D] dark:bg-[#3A3418]',
  pink: 'bg-[#FFD0E3] dark:bg-[#3A1E2D]',
  violet: 'bg-[#E5DBFF] dark:bg-[#2B2142]',
  mint: 'bg-[#C7F9E2] dark:bg-[#19382B]',
};

const PopPackageSvg: React.FC<{product: Product}> = ({product}) => {
  switch (product.illustrationVariant) {
    case 'oats':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAF7F0" />
          {/* Hard shadow */}
          <rect x="70" y="28" width="112" height="132" rx="14" fill="#141414" />
          {/* Bag */}
          <rect x="62" y="20" width="112" height="132" rx="14" fill="#38E59D" stroke="#141414" strokeWidth="4" />
          <path d="M62 44 H174" stroke="#141414" strokeWidth="4" />
          <rect x="76" y="56" width="84" height="58" rx="8" fill="#FAF7F0" stroke="#141414" strokeWidth="3.5" />
          <text x="118" y="82" textAnchor="middle" fill="#141414" fontSize="16" fontWeight="800" fontFamily="Bricolage Grotesque, sans-serif">
            MORNIN&apos;
          </text>
          <text x="118" y="102" textAnchor="middle" fill="#141414" fontSize="13" fontWeight="800" fontFamily="Bricolage Grotesque, sans-serif">
            OATS
          </text>
          {/* Oat grain stickers */}
          <ellipse cx="94" cy="132" rx="11" ry="6" transform="rotate(-20 94 132)" fill="#FFE600" stroke="#141414" strokeWidth="3" />
          <ellipse cx="120" cy="134" rx="11" ry="6" transform="rotate(14 120 134)" fill="#FFE600" stroke="#141414" strokeWidth="3" />
          <ellipse cx="144" cy="131" rx="11" ry="6" transform="rotate(-12 144 131)" fill="#FFE600" stroke="#141414" strokeWidth="3" />
        </svg>
      );
    case 'sparkling':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAF7F0" />
          <ellipse cx="132" cy="154" rx="44" ry="11" fill="#141414" />
          {/* Can body */}
          <rect x="84" y="26" width="72" height="126" rx="14" fill="#38E59D" stroke="#141414" strokeWidth="4" />
          <rect x="92" y="18" width="56" height="12" rx="5" fill="#E5E7EB" stroke="#141414" strokeWidth="3.5" />
          {/* Zigzag wave */}
          <path d="M84 98 L102 86 L120 98 L138 86 L156 98 L156 134 L84 134 Z" fill="#FFE600" stroke="#141414" strokeWidth="3.5" />
          {/* Lime wheel */}
          <circle cx="120" cy="64" r="20" fill="#FAF7F0" stroke="#141414" strokeWidth="3.5" />
          <circle cx="120" cy="64" r="13" fill="#38E59D" stroke="#141414" strokeWidth="2.5" />
          <path d="M120 51 V77 M107 64 H133" stroke="#141414" strokeWidth="2.5" />
          {/* Fizz dots */}
          <circle cx="66" cy="54" r="6" fill="#FFE600" stroke="#141414" strokeWidth="2.5" />
          <circle cx="176" cy="48" r="8" fill="#8B5CF6" stroke="#141414" strokeWidth="2.5" />
          <circle cx="172" cy="74" r="5" fill="#FF4D94" stroke="#141414" strokeWidth="2.5" />
        </svg>
      );
    case 'oat-latte':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAF7F0" />
          <rect x="86" y="42" width="76" height="114" rx="10" fill="#141414" />
          {/* Carton */}
          <path d="M80 42 L116 18 L152 42 Z" fill="#FFE600" stroke="#141414" strokeWidth="4" strokeLinejoin="round" />
          <rect x="80" y="42" width="72" height="108" rx="6" fill="#8B5CF6" stroke="#141414" strokeWidth="4" />
          <rect x="90" y="58" width="52" height="62" rx="8" fill="#FAF7F0" stroke="#141414" strokeWidth="3.5" />
          <circle cx="116" cy="82" r="13" fill="#141414" />
          <path d="M111 73 Q116 82 121 91" stroke="#FAF7F0" strokeWidth="2.5" fill="none" />
          <text x="116" y="111" textAnchor="middle" fill="#141414" fontSize="11" fontWeight="800" fontFamily="Bricolage Grotesque, sans-serif">
            OAT BREW
          </text>
          <rect x="94" y="128" width="44" height="12" rx="4" fill="#38E59D" stroke="#141414" strokeWidth="2.5" />
        </svg>
      );
    case 'chickpea':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAF7F0" />
          <rect x="74" y="30" width="106" height="126" rx="18" fill="#141414" />
          <rect x="66" y="22" width="106" height="126" rx="18" fill="#8B5CF6" stroke="#141414" strokeWidth="4" />
          <rect x="78" y="42" width="82" height="50" rx="10" fill="#FFE600" stroke="#141414" strokeWidth="3.5" />
          <text x="119" y="64" textAnchor="middle" fill="#141414" fontSize="14" fontWeight="800" fontFamily="Bricolage Grotesque, sans-serif">
            SNAPPEA
          </text>
          <text x="119" y="81" textAnchor="middle" fill="#141414" fontSize="11" fontWeight="800" fontFamily="Bricolage Grotesque, sans-serif">
            PUFFS
          </text>
          <circle cx="94" cy="118" r="12" fill="#38E59D" stroke="#141414" strokeWidth="3" />
          <circle cx="120" cy="124" r="13" fill="#FF4D94" stroke="#141414" strokeWidth="3" />
          <circle cx="145" cy="116" r="11" fill="#FFE600" stroke="#141414" strokeWidth="3" />
        </svg>
      );
    case 'skyr':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAF7F0" />
          <ellipse cx="130" cy="150" rx="54" ry="12" fill="#141414" />
          {/* Tub body */}
          <path d="M68 50 L172 50 L158 148 L82 148 Z" fill="#FAF7F0" stroke="#141414" strokeWidth="4" strokeLinejoin="round" />
          {/* Lid */}
          <rect x="60" y="34" width="120" height="20" rx="10" fill="#38E59D" stroke="#141414" strokeWidth="4" />
          {/* Label band */}
          <path d="M74 74 L166 74 L161 122 L79 122 Z" fill="#8B5CF6" stroke="#141414" strokeWidth="3.5" />
          <text x="120" y="97" textAnchor="middle" fill="#FAF7F0" fontSize="17" fontWeight="800" fontFamily="Bricolage Grotesque, sans-serif">
            SKYR
          </text>
          <text x="120" y="113" textAnchor="middle" fill="#FFE600" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            NORDIC PLAIN
          </text>
        </svg>
      );
    case 'ramen':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAF7F0" />
          <ellipse cx="128" cy="152" rx="50" ry="11" fill="#141414" />
          <path d="M68 46 L172 46 L154 148 L86 148 Z" fill="#FF4D94" stroke="#141414" strokeWidth="4" strokeLinejoin="round" />
          <rect x="62" y="32" width="116" height="18" rx="9" fill="#FFE600" stroke="#141414" strokeWidth="4" />
          {/* Wavy noodles */}
          <path d="M84 82 Q96 70 108 82 T132 82 T156 82" stroke="#FFE600" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M88 96 Q100 84 112 96 T136 96 T152 96" stroke="#FAF7F0" strokeWidth="4" fill="none" strokeLinecap="round" />
          <rect x="86" y="108" width="68" height="24" rx="6" fill="#141414" />
          <text x="120" y="124" textAnchor="middle" fill="#FFE600" fontSize="12" fontWeight="800" fontFamily="Bricolage Grotesque, sans-serif">
            VOLT CUP
          </text>
        </svg>
      );
    case 'lentil':
    default:
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAF7F0" />
          <rect x="66" y="40" width="118" height="114" rx="20" fill="#141414" />
          <rect x="58" y="32" width="118" height="114" rx="20" fill="#FFE600" stroke="#141414" strokeWidth="4" />
          <circle cx="117" cy="86" r="34" fill="#FAF7F0" stroke="#141414" strokeWidth="3.5" />
          <circle cx="105" cy="82" r="8" fill="#38E59D" stroke="#141414" strokeWidth="2.5" />
          <circle cx="127" cy="78" r="7" fill="#FF4D94" stroke="#141414" strokeWidth="2.5" />
          <circle cx="118" cy="98" r="8" fill="#8B5CF6" stroke="#141414" strokeWidth="2.5" />
          <rect x="78" y="120" width="78" height="18" rx="6" fill="#141414" />
          <text x="117" y="133" textAnchor="middle" fill="#FAF7F0" fontSize="10" fontWeight="800" fontFamily="Bricolage Grotesque, sans-serif">
            SUNGRAIN
          </text>
        </svg>
      );
  }
};

export const ProductVisual: React.FC<ProductVisualProps> = ({product, className = ''}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden border-2 border-[#141414] dark:border-[#3E3A4D] ${ACCENT_BG[product.accentColor]} ${className}`}
    >
      {product.imageUrl && !imgFailed ? (
        <img
          src={product.imageUrl}
          alt={`${product.name} by ${product.brand} — demonstration product illustration`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <PopPackageSvg product={product} />
      )}
    </div>
  );
};
