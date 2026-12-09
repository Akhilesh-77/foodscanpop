import QRCode from 'qrcode';
import {CatalogProductRecord} from '../types';

/**
 * Builds the canonical, scannable product URL encoded inside every FoodScan QR code.
 * Uses the existing product UPC/barcode as the exact stable identifier so scanning it
 * in FoodScan (or any phone camera) resolves straight to that exact product.
 */
export function buildProductQrUrl(barcode: string): string {
  const cleanCode = barcode.trim();
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://foodscan.app';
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
      dark: '#0F172A',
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
 * Renders a crisp, printable FoodScan QR Card PNG (including product name, QR, and UPC)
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

  // Clean neutral canvas
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Outer card with subtle hairline border
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(36, 36, width - 72, height - 72);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Forest-teal header bar
  ctx.fillStyle = '#0F766E';
  ctx.fillRect(36, 36, width - 72, 78);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FoodScan  ·  Product QR Code', width / 2, 85);

  // Brand & Product Title
  ctx.fillStyle = '#475569';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(product.brand, width / 2, 158);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 32px system-ui, -apple-system, sans-serif';
  const titleLines = wrapCanvasText(ctx, product.name, width - 140, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, 204 + idx * 40);
  });

  // High-contrast QR container
  const qrSize = 480;
  const qrX = Math.round((width - qrSize) / 2);
  const qrY = titleLines.length > 1 ? 276 : 254;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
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
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(116, upcBoxY, width - 232, 62);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(116, upcBoxY, width - 232, 62);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`UPC  ${product.barcode}`, width / 2, upcBoxY + 41);

  // Subtle scan prompt footer
  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Scan with FoodScan to view nutrition, health score, and ingredients',
    width / 2,
    upcBoxY + 102,
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export QR PNG'));
    }, 'image/png');
  });
}
