import { createWorker } from 'tesseract.js';

let cachedWorker: any = null;
let workerInitPromise: Promise<any> | null = null;

/**
 * Pre-warms the Tesseract OCR worker in the background on app mount.
 * This completely eliminates the 4-8 second worker initialization lag
 * when the user attaches a screenshot.
 */
export async function initOCRWorker(): Promise<any> {
  if (cachedWorker) return cachedWorker;
  if (!workerInitPromise) {
    workerInitPromise = (async () => {
      try {
        console.log('[OCR] Pre-warming Tesseract worker...');
        const worker = await createWorker('eng');
        cachedWorker = worker;
        console.log('[OCR] Tesseract worker ready');
        return worker;
      } catch (err) {
        console.warn('[OCR] Worker pre-warm failed:', err);
        workerInitPromise = null;
        return null;
      }
    })();
  }
  return workerInitPromise;
}

async function getOCRWorker() {
  if (cachedWorker) return cachedWorker;
  if (workerInitPromise) return await workerInitPromise;
  return await initOCRWorker();
}

/**
 * High-precision financial amount parser.
 * Strict priority: "Capture the amount after the rupee symbol"
 * Excludes promotional banners, dates, UTRs, timestamps, phone numbers, and account numbers.
 */
export function parseAmountPrecision(rawText: string): string | null {
  if (!rawText) return null;

  // 1. Remove promo / marketing lines that contain misleading numbers
  const filteredLines = rawText.split('\n').filter((line) => {
    return !/(?:SIP|Funds|Grow your money|Best SIP|Liquid Funds|Cashback|scratch|Enjoy seamless|Pay securely with fingerprint|Sponsored|Move it to Liquid Funds|Powered by|Start with just|gold loan|insurance|payments upto|safer payments)/i.test(line);
  });
  const text = filteredLines.join('\n');

  // 2. Normalize currency symbols:
  // - ₹ and unicode \u20B9
  // - Rs. / Re. / INR
  // - Misread symbols: % and ¥ before digits (PhonePe/GPay)
  // - Misread glyph 'R' before 3+ digits (BHIM: R30300.00 -> ₹ 30300)
  // - Stray hash/asterisk before numbers
  const normalized = text
    .replace(/["'“”‘’]/g, ' ')
    .replace(/\u20B9/g, ' ₹ ')
    .replace(/₹/g, ' ₹ ')
    .replace(/\bRs\.?/gi, ' ₹ ')
    .replace(/\bRe\.?/gi, ' ₹ ')
    .replace(/\bINR\b/gi, ' ₹ ')
    .replace(/[%¥]\s*([0-9])/g, ' ₹ $1')
    .replace(/\bR([0-9]{3,})/g, ' ₹ $1')
    .replace(/#\s*([0-9])/g, ' ₹ $1')
    .replace(/\*\s*([0-9])/g, ' ₹ $1');

  // Multi-line currency symbol check: "Rs.\n4999" or "₹\n50,000"
  const multiLineNormalized = normalized.replace(/(₹)\s*\n\s*([0-9])/g, '$1 $2');
  const lines = multiLineNormalized.split('\n').map((l) => l.trim()).filter(Boolean);

  const cleanNum = (str: string): string | null => {
    if (!str) return null;
    let s = str.trim();
    // Clean trailing decimals and OCR noise like .00, ,00, co, oo, o, c
    s = s.replace(/[,.]\s*(?:00|co|oo|o|c)$/i, '');
    const valStr = s.replace(/,/g, '');
    const num = parseFloat(valStr);
    if (isNaN(num)) return null;
    return String(Math.floor(num));
  };

  const isValidAmount = (num: string): boolean => {
    const val = parseFloat(num);
    if (isNaN(val) || val <= 0 || val > 100000000) return false;
    // Exclude current years
    if (val >= 2023 && val <= 2027) return false;
    // Exclude phone numbers / long reference numbers
    if (val >= 1000000000) return false;
    return true;
  };

  // Indian and international number pattern:
  // Requires at least one comma group if comma is present, or continuous digits
  const numRegexStr = '([0-9]{1,3}(?:,[0-9]{2,3})+(?:\\.[0-9]{1,2})?|[0-9]+(?:\\.[0-9]{1,2})?)';
  const candidates: { val: string; priority: number; reason: string }[] = [];

  // STRATEGY 1: EXPLICIT RUPEE / CURRENCY SYMBOL (TOP PRIORITY: 100)
  // Strictly captures the amount immediately after the Rupee symbol
  const symRegex = new RegExp(`(?:₹|[$#*])\\s*[:.\\-–—/]?\\s*${numRegexStr}`, 'gi');
  let m;
  while ((m = symRegex.exec(multiLineNormalized)) !== null) {
    const rawValStr = m[1];
    const cleaned = cleanNum(rawValStr);
    if (!cleaned || !isValidAmount(cleaned)) continue;
    candidates.push({ val: cleaned, priority: 100, reason: `after rupee symbol: ${m[0]}` });
  }

  // STRATEGY 2: Bank balance line (PRIORITY 99)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/(?:balance fetched|account balance|available balance)/i.test(line)) {
      for (let j = i; j <= Math.min(i + 3, lines.length - 1); j++) {
        const targetLine = lines[j];
        if (/(?:bank of|account|ending in|a\/c)/i.test(targetLine) && !/[₹%¥]/.test(targetLine)) continue;
        const balRegex = new RegExp(`(?:₹\\s*)?${numRegexStr}`, 'g');
        let bm;
        while ((bm = balRegex.exec(targetLine)) !== null) {
          const cleaned = cleanNum(bm[1]);
          if (cleaned && isValidAmount(cleaned)) {
            candidates.push({ val: cleaned, priority: 99, reason: `bank balance line: "${targetLine}"` });
          }
        }
      }
    }
  }

  // STRATEGY 3: Under Payment Confirmation Context (PRIORITY 95)
  const targetHeaderRegex = /(?:paid to|received from|payment to|payment of|payment successful|successfully sent|credited to|debited from)/i;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isTargetContext =
      targetHeaderRegex.test(line) ||
      (i > 0 && targetHeaderRegex.test(lines[i - 1])) ||
      (i > 1 && targetHeaderRegex.test(lines[i - 2]));

    if (isTargetContext) {
      if (/(?:UTR|Transaction ID|Date|Time|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|am|pm|upto|up to|seamless)/i.test(line)) continue;

      const cleanLine = line
        .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+/g, ' ')
        .replace(/\([0-9]+\)/g, ' ')
        .replace(/XXXX[X0-9]*/gi, ' ');

      const lineNumRegex = new RegExp(`\\b${numRegexStr}\\b`, 'g');
      let nm;
      while ((nm = lineNumRegex.exec(cleanLine)) !== null) {
        const rawVal = nm[1];
        const cleaned = cleanNum(rawVal);
        if (!cleaned || !isValidAmount(cleaned)) continue;

        // Discard 1-digit numbers under Paid To (e.g. Paid 2 50,000)
        if (parseFloat(cleaned) < 10) continue;

        const after = cleanLine.substring(nm.index + nm[0].length, nm.index + nm[0].length + 2);
        if (after.startsWith(':')) continue;
        const before = cleanLine.substring(Math.max(0, nm.index - 2), nm.index);
        if (before.endsWith(':') || before.endsWith('+')) continue;

        // In PhonePe dark mode, stylized ₹ glyph is sometimes misread as '2' or '3' (e.g. 21530 for 1530)
        const hasExplicitRupee = /₹/.test(cleanLine);
        if (!hasExplicitRupee && (cleaned.startsWith('2') || cleaned.startsWith('3')) && cleaned.length >= 4) {
          const stripped = cleaned.substring(1);
          if (isValidAmount(stripped) && parseFloat(stripped) >= 100) {
            candidates.push({ val: stripped, priority: 95, reason: `PhonePe dark mode stripped glyph: "${line}"` });
          }
        }
        candidates.push({ val: cleaned, priority: 92, reason: `targetContext number: "${line}"` });
      }
    }
  }

  // STRATEGY 4: Prominent standalone number on top lines (PRIORITY 85)
  for (let i = 0; i < Math.min(6, lines.length); i++) {
    const line = lines[i];
    if (/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|am|pm)/i.test(line)) continue;
    const match = line.match(new RegExp(`^[\\s₹Rs.\\-–—*#]*${numRegexStr}[\\s/*\\-–—&]*$`, 'i'));
    if (match) {
      const cleaned = cleanNum(match[1]);
      if (cleaned && isValidAmount(cleaned)) {
        candidates.push({ val: cleaned, priority: 85, reason: `standalone header: "${line}"` });
      }
    }
  }

  // STRATEGY 5: Low-resolution / generic fallback (PRIORITY 70)
  for (const line of lines) {
    if (/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|am|pm|hrs|upto|seamless)/i.test(line)) continue;
    const lineNumRegex = new RegExp(`\\b${numRegexStr}\\b`, 'g');
    let nm;
    while ((nm = lineNumRegex.exec(line)) !== null) {
      const rawVal = nm[1];
      if (rawVal.startsWith('0')) continue;
      const cleaned = cleanNum(rawVal);
      if (!cleaned || !isValidAmount(cleaned)) continue;
      const numVal = parseFloat(cleaned);
      if (numVal < 50) continue;
      const after = line.substring(nm.index + nm[0].length, nm.index + nm[0].length + 2);
      if (after.startsWith(':')) continue;
      const before = line.substring(Math.max(0, nm.index - 2), nm.index);
      if (before.endsWith(':') || before.endsWith('+')) continue;
      candidates.push({ val: cleaned, priority: 70, reason: `generic fallback: "${line}"` });
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.priority - a.priority);
    return candidates[0].val;
  }
  return null;
}

// Backwards compatibility alias
export const parseAmountAfterRupee = parseAmountPrecision;

/**
 * Automated single-pass canvas image optimizer.
 * - Detects solid green header cards (BHIM ₹30,300) and crops the banner.
 * - Upscales microscopic thumbnails (< 300px) 3x for sharp glyph resolution.
 */
async function preprocessImageForOCR(imgSrc: string): Promise<string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return imgSrc;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(imgSrc);
        ctx.drawImage(img, 0, 0);

        // Check top 35% banner for solid green (BHIM)
        const topHeight = Math.round(img.height * 0.35);
        const topData = ctx.getImageData(0, 0, img.width, topHeight).data;
        let greenPixels = 0;
        const total = topData.length / 4;
        for (let i = 0; i < topData.length; i += 4) {
          const r = topData[i];
          const g = topData[i + 1];
          const b = topData[i + 2];
          if (g > 80 && g > r * 1.2 && g > b * 1.2) greenPixels++;
        }
        const greenRatio = greenPixels / total;

        if (greenRatio > 0.40) {
          // Solid green banner (BHIM): crop top 35% and upscale to 1000px
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = 1000;
          cropCanvas.height = Math.round((topHeight * 1000) / img.width);
          const cCtx = cropCanvas.getContext('2d');
          if (cCtx) {
            cCtx.imageSmoothingEnabled = true;
            cCtx.imageSmoothingQuality = 'high';
            cCtx.drawImage(img, 0, 0, img.width, topHeight, 0, 0, cropCanvas.width, cropCanvas.height);
            return resolve(cropCanvas.toDataURL('image/png'));
          }
        }

        // Tiny image (under 300px), upscale 3x for crisp Tesseract glyph recognition
        if (img.width < 300) {
          const upCanvas = document.createElement('canvas');
          upCanvas.width = img.width * 3;
          upCanvas.height = img.height * 3;
          const uCtx = upCanvas.getContext('2d');
          if (uCtx) {
            uCtx.imageSmoothingEnabled = true;
            uCtx.imageSmoothingQuality = 'high';
            uCtx.drawImage(img, 0, 0, upCanvas.width, upCanvas.height);
            return resolve(upCanvas.toDataURL('image/png'));
          }
        }

        resolve(imgSrc);
      } catch {
        resolve(imgSrc);
      }
    };
    img.onerror = () => resolve(imgSrc);
    img.src = imgSrc;
  });
}

/**
 * Fast, high-accuracy amount extractor.
 * Pre-processes the image in one pass, runs OCR through pre-warmed worker,
 * and parses the exact rupee amount.
 */
export async function extractAmountFromImage(
  imageSource: string | File
): Promise<string | null> {
  try {
    let srcToRecognize: string = '';

    if (typeof window !== 'undefined' && imageSource instanceof File) {
      srcToRecognize = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(imageSource);
      });
    } else if (typeof imageSource === 'string') {
      srcToRecognize = imageSource;
    } else {
      return null;
    }

    // 1. Single-pass fast preprocessing (crops green banner / upscales thumbnails)
    const processedSrc = await preprocessImageForOCR(srcToRecognize);

    // 2. OCR Recognition (instant with pre-warmed worker)
    const worker = await getOCRWorker();
    const ret = await worker.recognize(processedSrc);
    const text = ret.data.text;

    // 3. High-precision extraction
    const amount = parseAmountPrecision(text);
    return amount;
  } catch (err) {
    console.error('[OCR] Extraction error:', err);
    return null;
  }
}
