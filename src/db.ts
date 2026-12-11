import Dexie, { type Table } from 'dexie';
import type { Customer, Entry, ShopData, CustomerBalance } from './types';
import sampleDataRaw from './sample-data.json';
import { getReferenceDate } from './utils';

export class HisaabDatabase extends Dexie {
  customers!: Table<Customer, string>;
  entries!: Table<Entry, number>;
  meta!: Table<{ key: string; value: string }, string>;

  constructor() {
    super('HisaabDatabase');
    this.version(1).stores({
      customers: 'phone, name',
      entries: '++id, phone, type, amount, date',
      meta: 'key',
    });
  }
}

export const db = new HisaabDatabase();

// Check and seed sample data if empty
export async function initDatabase(): Promise<void> {
  const count = await db.customers.count();
  if (count === 0) {
    await seedSampleData();
  }
  // Auto-migrate old shop name if previously stored
  const row = await db.meta.get('shop_name');
  if (!row || row.value.toLowerCase().includes('lakshmi')) {
    await db.meta.put({ key: 'shop_name', value: 'Bunty Kirana Store' });
  }
}

export async function seedSampleData(): Promise<void> {
  const data = sampleDataRaw as ShopData;
  await db.transaction('rw', db.customers, db.entries, db.meta, async () => {
    await db.customers.clear();
    await db.entries.clear();
    await db.meta.clear();

    await db.meta.put({ key: 'shop_name', value: data.shop });
    await db.customers.bulkAdd(
      data.customers.map((c, idx) => ({
        ...c,
        createdAt: 1000 + idx,
      }))
    );
    await db.entries.bulkAdd(
      data.entries.map((entry, idx) => ({
        phone: entry.phone,
        type: entry.type,
        amount: entry.amount,
        date: entry.date,
        note: entry.note || '',
        screenshot: entry.screenshot,
        createdAt: 1000000 + idx,
      }))
    );
  });
  await syncEntriesToLocalStorage();
}

export async function getShopName(): Promise<string> {
  const row = await db.meta.get('shop_name');
  if (!row || row.value.toLowerCase().includes('lakshmi')) {
    await db.meta.put({ key: 'shop_name', value: 'Bunty Kirana Store' });
    return 'Bunty Kirana Store';
  }
  return row.value;
}

export async function setShopName(name: string): Promise<void> {
  await db.meta.put({ key: 'shop_name', value: name });
}

export async function getAllCustomers(): Promise<Customer[]> {
  return await db.customers.toArray();
}

export async function addCustomer(name: string, phone: string): Promise<Customer> {
  const trimmedPhone = phone.trim();
  if (!/^\d{10}$/.test(trimmedPhone)) {
    throw new Error('Phone number must be exactly 10 digits');
  }
  const cleanPhone = trimmedPhone;
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error('Customer name cannot be empty');
  }
  const existing = await db.customers.get(cleanPhone);
  if (existing) {
    throw new Error(`Phone number ${cleanPhone} already registered to ${existing.name}`);
  }

  const customer: Customer = { name: cleanName, phone: cleanPhone, createdAt: Date.now() };
  await db.customers.add(customer);
  return customer;
}

export async function updateCustomer(
  oldPhone: string,
  newName: string,
  newPhone: string
): Promise<Customer> {
  const cleanPhone = newPhone.trim().replace(/\D/g, '');
  if (cleanPhone.length !== 10) {
    throw new Error('Phone number must be exactly 10 digits');
  }
  const cleanName = newName.trim();
  if (!cleanName) {
    throw new Error('Customer name cannot be empty');
  }

  // If changing phone number, check if new phone already exists
  if (cleanPhone !== oldPhone) {
    const existing = await db.customers.get(cleanPhone);
    if (existing) {
      throw new Error(`Phone number ${cleanPhone} already registered to ${existing.name}`);
    }
  }

  const existingCustomer = await db.customers.get(oldPhone);
  const updated: Customer = {
    name: cleanName,
    phone: cleanPhone,
    createdAt: existingCustomer?.createdAt || Date.now(),
  };

  await db.transaction('rw', db.customers, db.entries, async () => {
    if (cleanPhone !== oldPhone) {
      await db.customers.delete(oldPhone);
      await db.customers.put(updated);
      // Migrate all entries to new phone
      const entries = await db.entries.where('phone').equals(oldPhone).toArray();
      for (const entry of entries) {
        if (entry.id) {
          await db.entries.update(entry.id, { phone: cleanPhone });
        }
      }
    } else {
      await db.customers.put(updated);
    }
  });

  return updated;
}

export async function getEntriesForCustomer(phone: string): Promise<Entry[]> {
  const entries = await db.entries.where('phone').equals(phone).toArray();
  // Newest first by date descending, then by creation timestamp / id descending
  return entries.sort((a, b) => {
    const timeB = new Date(b.date.includes('T') ? b.date : b.date + 'T00:00:00').getTime() || 0;
    const timeA = new Date(a.date.includes('T') ? a.date : a.date + 'T00:00:00').getTime() || 0;
    const diff = timeB - timeA;
    if (diff !== 0) return diff;
    const createdDiff = (b.createdAt || 0) - (a.createdAt || 0);
    if (createdDiff !== 0) return createdDiff;
    return (b.id || 0) - (a.id || 0);
  });
}

export async function syncEntriesToLocalStorage(): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      const all = await db.entries.toArray();
      localStorage.setItem('entries', JSON.stringify(all));
    } catch {}
  }
}

export async function getAllEntries(): Promise<Entry[]> {
  const dbEntries = await db.entries.toArray();
  const custCount = await db.customers.count();
  if ((dbEntries && dbEntries.length > 0) || custCount > 0) {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('entries', JSON.stringify(dbEntries));
      } catch {}
    }
    return dbEntries;
  }

  // Fallback to localStorage only if IndexedDB has not been initialized yet
  const localEntries: Entry[] = [];
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('entries');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          localEntries.push(...parsed);
        }
      }
    } catch {}
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('entries_') || key.startsWith('entry_'))) {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) localEntries.push(...parsed);
            else if (parsed && typeof parsed === 'object' && parsed.amount && parsed.type) localEntries.push(parsed);
          }
        }
      }
    } catch {}
  }

  return localEntries;
}

export async function addEntry(entry: Omit<Entry, 'id'>): Promise<number> {
  if (entry.amount <= 0) {
    throw new Error('Amount must be greater than zero');
  }
  const entryToAdd: Entry = {
    ...entry,
    createdAt: Date.now(),
  };
  const id = (await db.entries.add(entryToAdd)) as number;
  await syncEntriesToLocalStorage();
  return id;
}

export async function updateEntry(id: number, changes: Partial<Entry>): Promise<number> {
  const count = await db.entries.update(id, changes);
  await syncEntriesToLocalStorage();
  return count;
}

export async function deleteEntry(id: number): Promise<void> {
  await db.entries.delete(id);
  await syncEntriesToLocalStorage();
}

export async function calculateBalances(referenceDateStr: string = getReferenceDate()): Promise<{
  totalOutstanding: number;
  customerBalances: Record<string, CustomerBalance>;
  allEntries: Entry[];
}> {
  const customers = await db.customers.toArray();
  const allEntries = await getAllEntries();

  const refDate = new Date(referenceDateStr + 'T00:00:00');

  const customerBalances: Record<string, CustomerBalance> = {};
  let totalOutstanding = 0;

  for (const c of customers) {
    if (!c.createdAt) {
      c.createdAt = c.phone.startsWith('900000010') ? 1000 : (Date.now() - 60000);
    }
    customerBalances[c.phone] = {
      customer: c,
      totalCredit: 0,
      totalPayment: 0,
      balance: 0,
      daysSinceLastPayment: 999999, // default if never paid
      entryCount: 0,
      latestActivityTime: c.createdAt,
    };
  }

  for (const e of allEntries) {
    const cb = customerBalances[e.phone];
    if (!cb) continue;

    cb.entryCount++;
    const entryTime = new Date(e.date.includes('T') ? e.date : e.date + 'T00:00:00').getTime() || 0;
    if (!cb.latestActivityTime || entryTime > cb.latestActivityTime) {
      cb.latestActivityTime = entryTime;
    }
    if (e.type === 'credit') {
      cb.totalCredit += e.amount;
      if (!cb.lastCreditDate || new Date(e.date) > new Date(cb.lastCreditDate)) {
        cb.lastCreditDate = e.date;
      }
    } else if (e.type === 'payment') {
      cb.totalPayment += e.amount;
      if (!cb.lastPaymentDate || new Date(e.date) > new Date(cb.lastPaymentDate)) {
        cb.lastPaymentDate = e.date;
      }
    }
  }

  for (const phone of Object.keys(customerBalances)) {
    const cb = customerBalances[phone];
    cb.balance = cb.totalCredit - cb.totalPayment;
    totalOutstanding += cb.balance;

    if (cb.lastPaymentDate) {
      const pDate = new Date(cb.lastPaymentDate + 'T00:00:00');
      const diffDays = Math.floor((refDate.getTime() - pDate.getTime()) / (1000 * 3600 * 24));
      cb.daysSinceLastPayment = Math.max(0, diffDays);
    } else if (cb.lastCreditDate) {
      // If never paid, measure from oldest credit date or recent credit
      const cDate = new Date(cb.lastCreditDate + 'T00:00:00');
      const diffDays = Math.floor((refDate.getTime() - cDate.getTime()) / (1000 * 3600 * 24));
      cb.daysSinceLastPayment = 10000 + Math.max(0, diffDays); // prioritize as overdue
    }
  }

  return { totalOutstanding, customerBalances, allEntries };
}

export async function importShopData(rawInput: string | any): Promise<{ customerCount: number; entryCount: number; shopName: string }> {
  let shopName = 'Imported Kirana Store';
  let customers: { name: string; phone: string }[] = [];
  let entries: { phone: string; type: 'credit' | 'payment'; amount: number; date: string; note: string; screenshot?: string }[] = [];

  let isJson = false;
  let parsedJson: any = null;

  if (typeof rawInput === 'object' && rawInput !== null) {
    isJson = true;
    parsedJson = rawInput;
  } else if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        parsedJson = JSON.parse(trimmed);
        isJson = true;
      } catch {
        isJson = false;
      }
    }
  }

  if (isJson && parsedJson) {
    // 1. JSON Import Format
    if (parsedJson.shop) {
      shopName = String(parsedJson.shop).trim();
    }
    if (Array.isArray(parsedJson.customers)) {
      customers = parsedJson.customers.map((c: any) => ({
        name: String(c.name || 'Unknown').trim(),
        phone: String(c.phone || '').trim().replace(/\D/g, '').slice(-10),
      })).filter((c: any) => c.phone.length > 0);
    }
    if (Array.isArray(parsedJson.entries)) {
      entries = parsedJson.entries.map((e: any) => ({
        phone: String(e.phone || '').trim().replace(/\D/g, '').slice(-10),
        type: e.type === 'payment' ? 'payment' : 'credit',
        amount: Number(e.amount) || 0,
        date: String(e.date || getReferenceDate()).trim(),
        note: String(e.note || '').trim(),
        screenshot: e.screenshot,
      })).filter((e: any) => e.phone.length > 0 && e.amount > 0);
    } else if (Array.isArray(parsedJson)) {
      // Direct array of entries
      for (const item of parsedJson) {
        const phone = String(item.phone || item.mobile || '').replace(/\D/g, '').slice(-10);
        if (!phone) continue;
        const name = String(item.name || item.customer || 'Customer').trim();
        customers.push({ name, phone });
        entries.push({
          phone,
          type: item.type === 'payment' ? 'payment' : 'credit',
          amount: Number(item.amount) || 0,
          date: String(item.date || getReferenceDate()).trim(),
          note: String(item.note || item.description || '').trim(),
        });
      }
    }
  } else {
    // 2. Delimited Text Import (Excel Copy-Paste TSV or CSV)
    const rawText = String(rawInput || '').trim();
    if (!rawText) {
      throw new Error('No data provided to import.');
    }

    let lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) {
      throw new Error('Empty data provided.');
    }

    // Check if line 0 is a shop title, e.g. "Shop: Sharma Kirana Store" or "Sharma General Store"
    if (/^(shop|store)\s*:\s*/i.test(lines[0]) || (!lines[0].includes('\t') && !lines[0].includes(',') && lines.length > 1)) {
      shopName = lines[0].replace(/^(shop|store)\s*:\s*/i, '').trim();
      lines = lines.slice(1);
    }

    if (lines.length === 0) {
      throw new Error('No table rows found in data.');
    }

    // Detect delimiter
    const firstLine = lines[0];
    const tabCount = (firstLine.match(/\t/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    const semicolonCount = (firstLine.match(/;/g) || []).length;

    const delimiter = (tabCount >= commaCount && tabCount >= semicolonCount && tabCount > 0)
      ? '\t'
      : (semicolonCount > commaCount && semicolonCount > 0)
        ? ';'
        : ',';

    const parseRow = (line: string): string[] => {
      if (delimiter === '\t') {
        return line.split('\t').map(c => c.trim().replace(/^["']|["']$/g, ''));
      }
      const values: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === delimiter && !inQuotes) {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim());
      return values.map(c => c.trim().replace(/^["']|["']$/g, ''));
    };

    const headerCells = parseRow(lines[0]);
    const normHeaders = headerCells.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

    // Find column indexes
    let dateIdx = normHeaders.findIndex(h => h === 'date' || h === 'dt' || h.includes('date'));
    let phoneIdx = normHeaders.findIndex(h => h.includes('phone') || h.includes('mobile') || h.includes('contact') || h === 'mob');
    let nameIdx = normHeaders.findIndex(h => (h.includes('customer') || h.includes('name') || h.includes('party')) && !h.includes('phone'));
    let typeIdx = normHeaders.findIndex(h => h === 'type' || h.includes('type') || h === 'crdr');
    let amountIdx = normHeaders.findIndex(h => h === 'amount' || h.includes('amount') || h === 'rs' || h.includes('inr') || h.includes('rupees'));
    let noteIdx = normHeaders.findIndex(h => h === 'note' || h.includes('note') || h.includes('desc') || h.includes('remark') || h === 'item');
    let balanceIdx = normHeaders.findIndex(h => h === 'balance' || h.includes('balance') || h.includes('bal'));

    let startIndex = 1;
    // Fallback if line 0 was not a header
    if (phoneIdx === -1 && amountIdx === -1 && nameIdx === -1) {
      startIndex = 0; // treat line 0 as data
      dateIdx = 0;
      phoneIdx = 1;
      nameIdx = 2;
      typeIdx = 3;
      amountIdx = 4;
      noteIdx = 5;
    }

    const customerMap = new Map<string, string>();
    let autoPhoneCounter = 9000000100;

    for (let i = startIndex; i < lines.length; i++) {
      const cells = parseRow(lines[i]);
      if (cells.length < 2 || cells.every(c => !c)) continue;

      let rawPhone = phoneIdx >= 0 && cells[phoneIdx] ? cells[phoneIdx].replace(/\D/g, '') : '';
      let rawName = nameIdx >= 0 && cells[nameIdx] ? cells[nameIdx].trim() : '';

      // If phone wasn't detected, check if another cell looks like a 10-digit phone
      if (!rawPhone || rawPhone.length < 10) {
        const foundPhone = cells.find(c => c.replace(/\D/g, '').length === 10);
        if (foundPhone) rawPhone = foundPhone.replace(/\D/g, '');
      }

      // If still no phone, synthesize one for the customer name
      if (!rawPhone) {
        if (!rawName) continue;
        autoPhoneCounter++;
        rawPhone = String(autoPhoneCounter);
      }
      const phone = rawPhone.slice(-10);

      if (!rawName) {
        rawName = customerMap.get(phone) || `Customer ${phone.slice(-4)}`;
      }
      customerMap.set(phone, rawName);

      // Amount parsing
      let amount = 0;
      if (amountIdx >= 0 && cells[amountIdx]) {
        amount = Number(cells[amountIdx].replace(/[^0-9.]/g, '')) || 0;
      } else if (balanceIdx >= 0 && cells[balanceIdx]) {
        amount = Number(cells[balanceIdx].replace(/[^0-9.]/g, '')) || 0;
      }

      // Type parsing
      let type: 'credit' | 'payment' = 'credit';
      if (typeIdx >= 0 && cells[typeIdx]) {
        const tStr = cells[typeIdx].toLowerCase();
        if (tStr.includes('pay') || tStr.includes('jama') || tStr.includes('rec') || tStr === 'cr') {
          type = 'payment';
        } else {
          type = 'credit';
        }
      }

      // Date parsing
      let date = getReferenceDate();
      if (dateIdx >= 0 && cells[dateIdx]) {
        const dStr = cells[dateIdx].trim();
        // Match YYYY-MM-DD or DD/MM/YYYY or DD-MM-YYYY
        if (/^\d{4}-\d{2}-\d{2}$/.test(dStr)) {
          date = dStr;
        } else if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(dStr)) {
          const parts = dStr.split(/[/-]/);
          date = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
      }

      // Note parsing
      let note = '';
      if (noteIdx >= 0 && cells[noteIdx]) {
        note = cells[noteIdx].trim();
      }

      if (amount > 0) {
        entries.push({
          phone,
          type,
          amount,
          date,
          note,
        });
      }
    }

    customers = Array.from(customerMap.entries()).map(([phone, name]) => ({ phone, name }));
  }

  // Deduplicate customers by phone
  const uniqueCustomerMap = new Map<string, { name: string; phone: string }>();
  for (const c of customers) {
    if (!uniqueCustomerMap.has(c.phone)) {
      uniqueCustomerMap.set(c.phone, c);
    }
  }

  // Ensure every entry has a matching customer
  for (const e of entries) {
    if (!uniqueCustomerMap.has(e.phone)) {
      uniqueCustomerMap.set(e.phone, { phone: e.phone, name: `Customer ${e.phone.slice(-4)}` });
    }
  }

  const finalCustomers: Customer[] = Array.from(uniqueCustomerMap.values()).map((c, idx) => ({
    name: c.name,
    phone: c.phone,
    createdAt: (c as any).createdAt || (1000 + idx),
  }));

  if (finalCustomers.length === 0) {
    throw new Error('No customer records could be identified from the input.');
  }

  // Save to Dexie transactionally
  await db.transaction('rw', db.customers, db.entries, db.meta, async () => {
    await db.customers.clear();
    await db.entries.clear();
    await db.meta.clear();

    await db.meta.put({ key: 'shop_name', value: shopName });
    await db.customers.bulkAdd(finalCustomers);
    if (entries.length > 0) {
      await db.entries.bulkAdd(entries);
    }
  });

  await syncEntriesToLocalStorage();
  return { customerCount: finalCustomers.length, entryCount: entries.length, shopName };
}

// Backwards compatibility alias
export async function importShopJSON(input: string | any): Promise<{ customerCount: number; entryCount: number; shopName: string }> {
  return importShopData(input);
}

export async function exportCSV(referenceDateStr: string = getReferenceDate()): Promise<string> {
  const customers = await db.customers.toArray();
  const entries = await db.entries.toArray();
  const { customerBalances } = await calculateBalances(referenceDateStr);

  const customerMap = new Map<string, string>();
  for (const c of customers) {
    customerMap.set(c.phone, c.name);
  }

  // Sort newest first by date, then id descending
  entries.sort((a, b) => {
    const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (diff !== 0) return diff;
    return (b.id || 0) - (a.id || 0);
  });

  const rows: string[] = [];
  rows.push('Date,Customer Phone,Customer Name,Type,Amount (Rs),Current Balance (Rs),Note');

  for (const e of entries) {
    const name = customerMap.get(e.phone) || '';
    const safeNote = `"${(e.note || '').replace(/"/g, '""')}"`;
    const curBal = customerBalances[e.phone]?.balance ?? '';
    rows.push(`${e.date},${e.phone},"${name}",${e.type},${e.amount},${curBal},${safeNote}`);
  }

  return rows.join('\n');
}

export async function exportCustomerBalancesCSV(referenceDateStr: string = getReferenceDate()): Promise<string> {
  const { customerBalances } = await calculateBalances(referenceDateStr);
  const rows: string[] = [];
  rows.push('Customer Name,Phone,Current Balance (Rs),Total Credit (Rs),Total Payment (Rs),Days Overdue');
  const sorted = Object.values(customerBalances).sort((a, b) => b.balance - a.balance);
  for (const cb of sorted) {
    const overdue = cb.daysSinceLastPayment < 10000 ? `${cb.daysSinceLastPayment}` : 'Never paid';
    rows.push(`"${cb.customer.name}",${cb.customer.phone},${cb.balance},${cb.totalCredit},${cb.totalPayment},${overdue}`);
  }
  return rows.join('\n');
}
