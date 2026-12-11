/**
 * Helper to get the current date or the override from URL `?today=YYYY-MM-DD`.
 * If present and matches YYYY-MM-DD exactly, returns local midnight Date built from parts.
 * If missing, malformed, or invalid date (e.g. 2026-13-45), returns `new Date()`.
 */
export function getToday(): Date {
  if (typeof window !== 'undefined' && window.location && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const todayParam = params.get('today');
    if (todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam)) {
      const [year, month, day] = todayParam.split('-').map(Number);
      const candidate = new Date(year, month - 1, day, 0, 0, 0, 0);
      if (
        candidate.getFullYear() === year &&
        candidate.getMonth() === month - 1 &&
        candidate.getDate() === day
      ) {
        return candidate;
      }
    }
  }
  return new Date();
}

export function getReferenceDate(): string {
  const d = getToday();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatRupees(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(amount);
}

export function buildWhatsAppLink(
  phone: string,
  customerName: string,
  balance: number,
  shopName: string = 'Bunty Kirana Store',
  upiId: string = 'merchant@upi',
  lang: 'en' | 'hi' | 'te' = 'en'
): string {
  const cleanPhone = phone.replace(/\D/g, '');
  const cleanShop = shopName.replace(/\s*\(fictional\)/gi, '').trim() || 'Bunty Kirana Store';
  const upiIntentLink = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(cleanShop)}&am=${balance}&cu=INR`;
  const upiWebLink = `https://upi.pe/${upiId}?am=${balance}&cu=INR`;

  let message = '';
  if (lang === 'hi') {
    // Respectful, natural conversational Hindi without grammatical errors
    message = `नमस्ते ${customerName} जी 🙏\n\n${cleanShop} की तरफ से आपका बकाया हिसाब ₹${balance} है।\n\nकृपया समय मिलते ही नीचे दिए गए UPI लिंक द्वारा भुगतान कर दीजिए:\n${upiWebLink}\n${upiIntentLink}\n\nधन्यवाद!`;
  } else if (lang === 'te') {
    // Respectful, natural conversational Telugu without grammatical errors
    message = `నమస్కారం ${customerName} గారు 🙏\n\n${cleanShop} నుండి మీ బాకీ మొత్తం ₹${balance}.\n\nదయచేసి క్రింది UPI లింక్ ద్వారా చెల్లింపు చేయగలరు:\n${upiWebLink}\n${upiIntentLink}\n\nధన్యవాదాలు!`;
  } else {
    // Conversational, polite English
    message = `Namaskar ${customerName} ji 🙏\n\nThis is a gentle reminder from ${cleanShop} regarding your pending balance of Rs. ${balance}.\n\nKindly clear the payment at your earliest convenience via this UPI link:\n${upiWebLink}\n${upiIntentLink}\n\nThank you!`;
  }

  return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export async function compressImage(file: File, maxWidth: number = 1000, quality: number = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Formats the reminder history timestamp line based on days difference from today.
 * Difference = current date minus stored reminder date, in whole days (ignoring time).
 * 0 days = Today, 1 day = Yesterday, 2+ days = X days ago.
 * Returns 'Never reminded' if no valid date string is provided (unreminded).
 */
export function formatReminderHistory(storedDateStr?: string, refDateStr: string = getReferenceDate()): string {
  if (!storedDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(storedDateStr)) {
    return 'Never reminded';
  }
  const [sYear, sMonth, sDay] = storedDateStr.split('-').map(Number);
  const [rYear, rMonth, rDay] = refDateStr.split('-').map(Number);

  const storedMidnight = new Date(sYear, sMonth - 1, sDay, 0, 0, 0, 0);
  const refMidnight = new Date(rYear, rMonth - 1, rDay, 0, 0, 0, 0);

  const diffTime = refMidnight.getTime() - storedMidnight.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  let relative = '';
  if (diffDays <= 0) {
    relative = 'Today';
  } else if (diffDays === 1) {
    relative = 'Yesterday';
  } else {
    relative = `${diffDays} days ago`;
  }

  return `Last reminded: ${relative}`;
}

import type { Entry } from './types';

export type PeriodType = 'today' | 'week' | 'month' | 'custom';

export interface PeriodSummaryResult {
  creditGiven: number;
  collected: number;
  startDate: string;
  endDate: string;
  creditEntries: Entry[];
  paymentEntries: Entry[];
}

/**
 * Calculates the total Credit Given and Collected in a specified period ('today' | 'week' | 'month' | 'custom').
 * - Today: Covers transactions recorded on today's date (refDateStr).
 * - This Week: From the most recent Sunday on or before today through the calendar week (Saturday),
 *   covering all entries within the week (both inclusive).
 * - This Month: From the 1st of the current calendar month through the end of the month (both inclusive).
 * - Custom: Between customFromStr and customToStr (both inclusive).
 * Honours ?today=YYYY-MM-DD via refDateStr.
 */
export function calculatePeriodSummary(
  entries: Array<{ type: 'credit' | 'payment'; amount: number; date: string }>,
  period: PeriodType,
  refDateStr: string = getReferenceDate(),
  customFromStr?: string,
  customToStr?: string
): PeriodSummaryResult {
  const [refYear, refMonth, refDay] = refDateStr.split('-').map(Number);
  const todayDate = new Date(refYear, refMonth - 1, refDay, 0, 0, 0, 0);

  let startDateStr = '';
  let endDateStr = '';

  if (period === 'today') {
    startDateStr = refDateStr;
    endDateStr = refDateStr;
  } else if (period === 'week') {
    // Week starts on Sunday.
    // If today is Sunday (e.g. 15 Nov 2026), the week starts on 15 Nov 2026!
    const dayOfWeek = todayDate.getDay(); // 0 is Sunday, 1 is Monday, ..., 6 is Saturday
    const sunday = new Date(todayDate);
    sunday.setDate(todayDate.getDate() - dayOfWeek);

    const sYear = sunday.getFullYear();
    const sMonth = String(sunday.getMonth() + 1).padStart(2, '0');
    const sDay = String(sunday.getDate()).padStart(2, '0');
    startDateStr = `${sYear}-${sMonth}-${sDay}`;

    // "This Week" covers from Sunday (start of week) up to today's date (refDateStr)
    endDateStr = refDateStr;
  } else if (period === 'month') {
    // 1st of current calendar month up to today (refDateStr)
    const mMonth = String(refMonth).padStart(2, '0');
    startDateStr = `${refYear}-${mMonth}-01`;
    endDateStr = refDateStr;
  } else if (period === 'custom') {
    const rawFrom = customFromStr || refDateStr;
    const rawTo = customToStr || refDateStr;
    if (rawFrom <= rawTo) {
      startDateStr = rawFrom;
      endDateStr = rawTo;
    } else {
      startDateStr = rawTo;
      endDateStr = rawFrom;
    }
  }

  let creditGiven = 0;
  let collected = 0;
  const creditEntries: any[] = [];
  const paymentEntries: any[] = [];

  for (const entry of entries) {
    if (!entry || !entry.date) continue;
    const entryDateStr = entry.date.slice(0, 10);
    if (entryDateStr >= startDateStr && entryDateStr <= endDateStr) {
      if (entry.type === 'credit') {
        creditGiven += Number(entry.amount) || 0;
        creditEntries.push(entry);
      } else if (entry.type === 'payment') {
        collected += Number(entry.amount) || 0;
        paymentEntries.push(entry);
      }
    }
  }

  // Sort newest first by date descending
  creditEntries.sort((a, b) => {
    const timeB = new Date(b.date.includes('T') ? b.date : b.date + 'T00:00:00').getTime() || 0;
    const timeA = new Date(a.date.includes('T') ? a.date : a.date + 'T00:00:00').getTime() || 0;
    const diff = timeB - timeA;
    if (diff !== 0) return diff;
    return (b.id || 0) - (a.id || 0);
  });

  paymentEntries.sort((a, b) => {
    const timeB = new Date(b.date.includes('T') ? b.date : b.date + 'T00:00:00').getTime() || 0;
    const timeA = new Date(a.date.includes('T') ? a.date : a.date + 'T00:00:00').getTime() || 0;
    const diff = timeB - timeA;
    if (diff !== 0) return diff;
    return (b.id || 0) - (a.id || 0);
  });

  return {
    creditGiven,
    collected,
    startDate: startDateStr,
    endDate: endDateStr,
    creditEntries,
    paymentEntries,
  };
}

