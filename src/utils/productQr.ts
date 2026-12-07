import QRCode from 'qrcode';
import {CatalogProductRecord} from '../types';

/**
 * Builds the canonical, scannable product URL encoded inside every FoodScan POP QR code.
 * Uses the existing product UPC/barcode as the exact stable identifier so scanning it
 * in FoodScan POP (or any phone camera) resolves straight to that exact product.
 */
export function buildProductQrUrl(barcode: string): string {
  const cleanCode = barcode.trim();
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://foodscan-pop.app';
  return `${origin}/product/${encodeURIComponent(cleanCode)}`;
}

/**
 * Generates a high-contrast, scannable QR code PNG data URL dynamically from a product's barcode.
 */
export async function generateProductQrDataUrl(barcode: string): Promise<string> {
  const payload = buildProductQrUrl(barcode);
  return QRCode.toDataURL(payload, {
    width: 640,
    margin: 4,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth) {
      let trimmed = last;
      while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
        trimmed = trimmed.slice(0, -1);
      }
      lines[maxLines - 1] = `${trimmed}...`;
    }
  }
  return lines;
}

/**
 * Renders a crisp, printable FoodScan POP QR Card PNG (including product name, QR, and UPC)
 * for downloading or sharing across devices.
 */
export async function renderProductQrCardBlob(
  product: CatalogProductRecord,
  qrDataUrl: string,
): Promise<Blob> {
  const width = 760;
  const height = 960;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas rendering unavailable.');
  }

  // Off-white FoodScan POP backdrop
  ctx.fillStyle = '#FAF7F0';
  ctx.fillRect(0, 0, width, height);

  // Neo-brutalist hard shadow + outer card
  ctx.fillStyle = '#141414';
  ctx.fillRect(42, 42, width - 72, height - 72);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(32, 32, width - 72, height - 72);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 6;
  ctx.strokeRect(32, 32, width - 72, height - 72);

  // Electric yellow header strip
  ctx.fillStyle = '#FFE600';
  ctx.fillRect(35, 35, width - 78, 76);
  ctx.beginPath();
  ctx.moveTo(32, 111);
  ctx.lineTo(width - 40, 111);
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#141414';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FOODSCAN POP  ·  PRODUCT QR', width / 2 - 4, 83);

  // Brand & Product Title
  ctx.fillStyle = '#6B21A8';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(product.brand.toUpperCase(), width / 2 - 4, 158);

  ctx.fillStyle = '#141414';
  ctx.font = '800 34px system-ui, -apple-system, sans-serif';
  const titleLines = wrapCanvasText(ctx, product.name, width - 140, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2 - 4, 202 + idx * 42);
  });

  // High-contrast QR container
  const qrSize = 480;
  const qrX = Math.round((width - qrSize) / 2) - 4;
  const qrY = titleLines.length > 1 ? 276 : 254;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 5;
  ctx.strokeRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load QR image'));
    el.src = qrDataUrl;
  });
  ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

  // Existing UPC Barcode Strip
  const upcBoxY = qrY + qrSize + 36;
  ctx.fillStyle = '#C7F9E2';
  ctx.fillRect(116, upcBoxY, width - 240, 64);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 4;
  ctx.strokeRect(116, upcBoxY, width - 240, 64);

  ctx.fillStyle = '#141414';
  ctx.font = '800 28px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`UPC  ${product.barcode}`, width / 2 - 4, upcBoxY + 42);

  // Subtle scan prompt footer
  ctx.fillStyle = '#4B5563';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Scan with FoodScan POP to open verified nutrition & ingredients',
    width / 2 - 4,
    upcBoxY + 104,
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export QR PNG'));
    }, 'image/png');
  });
}
