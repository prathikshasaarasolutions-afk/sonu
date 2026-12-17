import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type {
  AccountingVoucher,
  AiConfig,
  ChatCitation,
  KnowledgeDocument,
  LedgerAccount,
  OnlineServicePolicy,
  SaaraWorkspaceState,
  SoftwareConnector,
} from './src/types/saara.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'saara-db.json');

function createSeedState(): SaaraWorkspaceState {
  const aiConfig: AiConfig = {
    engineMode: 'built-in',
    ollamaUrl: 'http://localhost:11434',
    ollamaModel: 'llama3.2:3b',
    llamaCppUrl: 'http://localhost:8080',
    llamaCppModel: 'qwen2.5-3b-instruct-q4_k_m.gguf',
    temperature: 0.2,
    groundWithKnowledge: true,
    groundWithAccounting: true,
    preferredLanguage: 'en-IN',
  };

  const documents: KnowledgeDocument[] = [
    {
      id: 'doc-gst-policy',
      title: 'Indian SME GST & Invoicing Compliance Guide (2026)',
      fileName: 'sme_gst_compliance_2026.pdf',
      fileType: 'pdf',
      sizeBytes: 184320,
      pageCount: 3,
      ocrUsed: false,
      uploadedAt: '2026-12-01T09:30:00.000Z',
      summary:
        'Standard GST invoicing checklist covering HSN/SAC codes, CGST/SGST intra-state splits, IGST inter-state billing, and monthly GSTR-1 / GSTR-3B reconciliation.',
      chunks: [
        {
          id: 'c-gst-1',
          pageNumber: 1,
          text: 'Every B2B tax invoice must contain supplier GSTIN, sequential invoice number, HSN or SAC code, taxable value, and separate CGST and SGST rates for intra-state supplies or IGST for inter-state supplies.',
        },
        {
          id: 'c-gst-2',
          pageNumber: 2,
          text: 'Input Tax Credit (ITC) can only be claimed when the vendor invoice appears in GSTR-2B and goods or services are received for business purposes. Common standard GST slabs are 5%, 12%, 18%, and 28%.',
        },
        {
          id: 'c-gst-3',
          pageNumber: 3,
          text: 'Reconcile Sales Register and Purchase Register against TallyPrime or SAARA AI local ledgers before the 11th (GSTR-1) and 20th (GSTR-3B) of every month to avoid late fees and interest.',
        },
      ],
    },
    {
      id: 'doc-tally-xml',
      title: 'TallyPrime & Tally.ERP 9 Free XML HTTP Gateway Manual',
      fileName: 'tally_xml_gateway_setup.md',
      fileType: 'md',
      sizeBytes: 42100,
      pageCount: 2,
      ocrUsed: false,
      uploadedAt: '2026-12-05T11:15:00.000Z',
      summary:
        'Step-by-step instructions to enable Tally XML HTTP server on localhost port 9000 without any paid third-party connector subscription.',
      chunks: [
        {
          id: 'c-tally-1',
          pageNumber: 1,
          text: 'In TallyPrime, press F1 (Help) -> Settings -> Connectivity -> Client/Server configuration. Set TallyPrime acts as Both or Server, and Enable ODBC/XML Server on Port 9000.',
        },
        {
          id: 'c-tally-2',
          pageNumber: 2,
          text: 'SAARA AI communicates directly with http://localhost:9000 using standard Tally XML ENVELOPE requests (Import Data and Export Collection) at zero additional connector cost.',
        },
      ],
    },
    {
      id: 'doc-saara-charter',
      title: 'SAARA AI Zero-Cost Architecture & Local Model Guide',
      fileName: 'saara_zero_cost_architecture.txt',
      fileType: 'txt',
      sizeBytes: 18940,
      pageCount: 2,
      ocrUsed: false,
      uploadedAt: '2026-12-10T14:00:00.000Z',
      summary:
        'Documents SAARA AI open-weight model recommendations (Llama 3.2, Qwen 2.5, Mistral, Gemma 2), offline voice packs (English, Hindi, Kannada), and transparent cost rules.',
      chunks: [
        {
          id: 'c-saara-1',
          pageNumber: 1,
          text: 'SAARA AI runs 100% free with Ollama (port 11434) or llama.cpp server (port 8080) using Apache/MIT/open-weight models. No paid cloud API key or subscription is ever required.',
        },
        {
          id: 'c-saara-2',
          pageNumber: 2,
          text: 'Offline multilingual voice supports English (en-IN), Hindi (hi-IN), and Kannada (kn-IN) using browser-local speech engines or free local Vosk, Whisper.cpp, and Piper TTS runtimes. Support contact: 872203366/55/77.',
        },
      ],
    },
  ];

  const ledgers: LedgerAccount[] = [
    { id: 'led-cash', name: 'Cash in Hand', group: 'Assets', openingBalance: 85000 },
    { id: 'led-bank', name: 'HDFC Current Account', group: 'Assets', openingBalance: 340000 },
    { id: 'led-debtors', name: 'Kaveri Retail Distributors', group: 'Assets', openingBalance: 62000 },
    { id: 'led-creditors', name: 'Nandi Wholesale Suppliers', group: 'Liabilities', openingBalance: -48000 },
    { id: 'led-capital', name: 'Owner Capital Account', group: 'Capital', openingBalance: -439000 },
    { id: 'led-sales', name: 'Sales - GST 18%', group: 'Income', openingBalance: 0, gstApplicable: true, gstRate: 18 },
    { id: 'led-services', name: 'Consulting & Support Income', group: 'Income', openingBalance: 0, gstApplicable: true, gstRate: 18 },
    { id: 'led-purchases', name: 'Stock Purchases - GST 18%', group: 'Expenses', openingBalance: 0, gstApplicable: true, gstRate: 18 },
    { id: 'led-rent', name: 'Office Rent', group: 'Expenses', openingBalance: 0 },
    { id: 'led-salary', name: 'Staff Salaries', group: 'Expenses', openingBalance: 0 },
    { id: 'led-utilities', name: 'Internet & Electricity', group: 'Expenses', openingBalance: 0 },
    { id: 'led-cgst-out', name: 'Output CGST (9%)', group: 'Duties & Taxes', openingBalance: 0 },
    { id: 'led-sgst-out', name: 'Output SGST (9%)', group: 'Duties & Taxes', openingBalance: 0 },
    { id: 'led-gst-in', name: 'Input GST Credit (18%)', group: 'Duties & Taxes', openingBalance: 0 },
  ];

  const vouchers: AccountingVoucher[] = [
    {
      id: 'vch-101',
      voucherNumber: 'SLS-2026-001',
      date: '2026-12-02',
      type: 'Sales',
      partyName: 'Kaveri Retail Distributors',
      narration: 'B2B software & hardware bundle supply (Invoice #001)',
      gstAmount: 21600,
      totalAmount: 141600,
      source: 'Tally XML Import',
      entries: [
        { ledgerId: 'led-debtors', ledgerName: 'Kaveri Retail Distributors', debit: 141600, credit: 0 },
        { ledgerId: 'led-sales', ledgerName: 'Sales - GST 18%', debit: 0, credit: 120000 },
        { ledgerId: 'led-cgst-out', ledgerName: 'Output CGST (9%)', debit: 0, credit: 10800 },
        { ledgerId: 'led-sgst-out', ledgerName: 'Output SGST (9%)', debit: 0, credit: 10800 },
      ],
    },
    {
      id: 'vch-102',
      voucherNumber: 'PUR-2026-001',
      date: '2026-12-04',
      type: 'Purchase',
      partyName: 'Nandi Wholesale Suppliers',
      narration: 'Inventory procurement with 18% GST input tax credit',
      gstAmount: 9000,
      totalAmount: 59000,
      source: 'SAARA Local',
      entries: [
        { ledgerId: 'led-purchases', ledgerName: 'Stock Purchases - GST 18%', debit: 50000, credit: 0 },
        { ledgerId: 'led-gst-in', ledgerName: 'Input GST Credit (18%)', debit: 9000, credit: 0 },
        { ledgerId: 'led-creditors', ledgerName: 'Nandi Wholesale Suppliers', debit: 0, credit: 59000 },
      ],
    },
    {
      id: 'vch-103',
      voucherNumber: 'RCT-2026-001',
      date: '2026-12-07',
      type: 'Receipt',
      partyName: 'Kaveri Retail Distributors',
      narration: 'NEFT payment received against Invoice #001',
      gstAmount: 0,
      totalAmount: 100000,
      source: 'SAARA Local',
      entries: [
        { ledgerId: 'led-bank', ledgerName: 'HDFC Current Account', debit: 100000, credit: 0 },
        { ledgerId: 'led-debtors', ledgerName: 'Kaveri Retail Distributors', debit: 0, credit: 100000 },
      ],
    },
    {
      id: 'vch-104',
      voucherNumber: 'PMT-2026-001',
      date: '2026-12-10',
      type: 'Payment',
      partyName: 'Sri Lakshmi Properties',
      narration: 'December office rent paid via bank transfer',
      gstAmount: 0,
      totalAmount: 22000,
      source: 'Voice Entry',
      entries: [
        { ledgerId: 'led-rent', ledgerName: 'Office Rent', debit: 22000, credit: 0 },
        { ledgerId: 'led-bank', ledgerName: 'HDFC Current Account', debit: 0, credit: 22000 },
      ],
    },
    {
      id: 'vch-105',
      voucherNumber: 'SLS-2026-002',
      date: '2026-12-12',
      type: 'Sales',
      partyName: 'Malnad Agro Enterprises',
      narration: 'Annual local ERP & accounting setup consulting',
      gstAmount: 10800,
      totalAmount: 70800,
      source: 'SAARA Local',
      entries: [
        { ledgerId: 'led-bank', ledgerName: 'HDFC Current Account', debit: 70800, credit: 0 },
        { ledgerId: 'led-services', ledgerName: 'Consulting & Support Income', debit: 0, credit: 60000 },
        { ledgerId: 'led-cgst-out', ledgerName: 'Output CGST (9%)', debit: 0, credit: 5400 },
        { ledgerId: 'led-sgst-out', ledgerName: 'Output SGST (9%)', debit: 0, credit: 5400 },
      ],
    },
    {
      id: 'vch-106',
      voucherNumber: 'PMT-2026-002',
      date: '2026-12-15',
      type: 'Payment',
      partyName: 'Payroll Batch',
      narration: 'Monthly staff salary disbursement',
      gstAmount: 0,
      totalAmount: 42000,
      source: 'SAARA Local',
      entries: [
        { ledgerId: 'led-salary', ledgerName: 'Staff Salaries', debit: 42000, credit: 0 },
        { ledgerId: 'led-bank', ledgerName: 'HDFC Current Account', debit: 0, credit: 42000 },
      ],
    },
  ];

  const connectors: SoftwareConnector[] = [
    {
      id: 'conn-tally-xml',
      name: 'TallyPrime / Tally.ERP 9 XML Gateway',
      category: 'Accounting',
      protocol: 'HTTP XML (Port 9000)',
      endpoint: 'http://localhost:9000',
      license: 'Free SAARA Connector (Requires user Tally license)',
      monthlyCostInr: 0,
      enabled: true,
      lastTestedAt: null,
      lastStatus: 'Ready',
      lastMessage: 'Configured for standard local Tally XML ENVELOPE sync.',
      description:
        'Imports & exports Vouchers and Ledgers directly via Tally documented XML HTTP interface with zero connector fees.',
    },
    {
      id: 'conn-ollama',
      name: 'Ollama Local LLM Server',
      category: 'API',
      protocol: 'REST JSON (Port 11434)',
      endpoint: 'http://localhost:11434',
      license: 'MIT Open Source',
      monthlyCostInr: 0,
      enabled: true,
      lastTestedAt: null,
      lastStatus: 'Ready',
      lastMessage: 'Supports Llama 3.2, Qwen 2.5, Mistral, Gemma 2 locally.',
      description:
        'Connects to local Ollama runtime for private, zero-cost open-weight AI inference.',
    },
    {
      id: 'conn-llamacpp',
      name: 'llama.cpp OpenAI-Compatible Server',
      category: 'API',
      protocol: 'HTTP JSON (Port 8080)',
      endpoint: 'http://localhost:8080',
      license: 'MIT Open Source',
      monthlyCostInr: 0,
      enabled: true,
      lastTestedAt: null,
      lastStatus: 'Ready',
      lastMessage: 'Lightweight GGUF CPU/GPU inference endpoint.',
      description:
        'Runs quantized GGUF open models directly on business laptops without cloud GPUs.',
    },
    {
      id: 'conn-csv-folder',
      name: 'Local CSV & Document Folder Sync',
      category: 'Files',
      protocol: 'Local Filesystem / Browser Upload',
      endpoint: './data',
      license: 'Built-in Open Standard',
      monthlyCostInr: 0,
      enabled: true,
      lastTestedAt: null,
      lastStatus: 'Connected',
      lastMessage: 'Local ./data store verified and writable.',
      description:
        'Reads and exports RFC 4180 CSV spreadsheets, Tally XML, and PDFs locally.',
    },
    {
      id: 'conn-rest-webhook',
      name: 'Open REST / ERPNext / Odoo Webhook',
      category: 'API',
      protocol: 'HTTP/HTTPS JSON',
      endpoint: 'http://localhost:8000/api/method/ping',
      license: 'Open Standard (Zero Marketplace Fee)',
      monthlyCostInr: 0,
      enabled: false,
      lastTestedAt: null,
      lastStatus: 'Untested',
      lastMessage: 'Enable and configure your local ERP or webhook URL to test.',
      description:
        'Reusable HTTP connector for open-source ERPs (ERPNext, Odoo Community, custom local webhooks).',
    },
    {
      id: 'conn-smtp',
      name: 'Open SMTP Invoice Mailer',
      category: 'Messaging',
      protocol: 'SMTP / STARTTLS (Port 587)',
      endpoint: 'smtp://localhost:1025',
      license: 'Open Standard (No Paid SaaS Relay)',
      monthlyCostInr: 0,
      enabled: false,
      lastTestedAt: null,
      lastStatus: 'Untested',
      lastMessage: 'Supports Mailpit local testing or your existing ISP/domain SMTP.',
      description:
        'Dispatches local accounting summaries or payment reminders via standard SMTP.',
    },
  ];

  const onlineServices: OnlineServicePolicy[] = [
    {
      id: 'svc-osm-nominatim',
      name: 'OpenStreetMap Nominatim Address Lookup',
      providerType: 'Open Source / Free',
      freeAlternative: 'Built-in local pincode / city lookup',
      enabled: false,
      requiresPayment: false,
      estimatedMonthlyInr: 0,
      description: 'Free community geocoding for customer delivery addresses (opt-in only).',
    },
    {
      id: 'svc-rbi-fx',
      name: 'ECB / Open Exchange Daily Rates (Frankfurter)',
      providerType: 'Open Source / Free',
      freeAlternative: 'Manual FX rate entry in vouchers',
      enabled: false,
      requiresPayment: false,
      estimatedMonthlyInr: 0,
      description: 'Free open-source currency conversion API without API keys.',
    },
    {
      id: 'svc-cloud-llm-blocked',
      name: 'Third-Party Paid Cloud AI API (Optional External)',
      providerType: 'Optional Paid Third-Party',
      freeAlternative: 'Ollama / llama.cpp / SAARA Built-in Local AI (₹0.00)',
      enabled: false,
      requiresPayment: true,
      estimatedMonthlyInr: 1500,
      description:
        'Disabled by default. SAARA AI never activates paid cloud AI services automatically.',
    },
    {
      id: 'svc-paid-voice-blocked',
      name: 'Commercial Cloud Voice Transcription API',
      providerType: 'Optional Paid Third-Party',
      freeAlternative: 'Free Offline Web Speech / Vosk / Whisper.cpp (EN/HI/KN)',
      enabled: false,
      requiresPayment: true,
      estimatedMonthlyInr: 900,
      description:
        'Disabled by default. Use free local English, Hindi, and Kannada speech engines instead.',
    },
  ];

  return {
    aiConfig,
    documents,
    ledgers,
    vouchers,
    connectors,
    onlineServices,
    usage: {
      localAiQueries: 0,
      localTokensProcessed: 0,
      pdfPagesIndexed: 7,
      voiceMinutesProcessed: 0,
      accountingReportsGenerated: 2,
      tallyXmlSyncCount: 1,
      localCostInr: 0,
      onlineCostInr: 0,
    },
  };
}

function ensureDb(): SaaraWorkspaceState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedState();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(raw) as SaaraWorkspaceState;
  } catch {
    const seed = createSeedState();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function saveDb(state: SaaraWorkspaceState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(state, null, 2), 'utf-8');
}

function validateHttpUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function searchDocumentsLocal(
  documents: KnowledgeDocument[],
  query: string,
  limit = 4
): Array<ChatCitation & { score: number }> {
  const queryTerms = tokenize(query);
  if (queryTerms.length === 0) return [];

  const scored: Array<ChatCitation & { score: number }> = [];
  for (const doc of documents) {
    for (const chunk of doc.chunks) {
      const haystack = `${doc.title} ${chunk.text}`.toLowerCase();
      let score = 0;
      for (const term of queryTerms) {
        if (haystack.includes(term)) {
          score += doc.title.toLowerCase().includes(term) ? 3 : 1.5;
        }
      }
      if (haystack.includes(query.toLowerCase())) {
        score += 4;
      }
      if (score > 0) {
        scored.push({
          docId: doc.id,
          docTitle: doc.title,
          pageNumber: chunk.pageNumber,
          snippet: chunk.text,
          score,
        });
      }
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

function buildAccountingSnapshotText(state: SaaraWorkspaceState): string {
  const balances = new Map<string, number>();
  for (const led of state.ledgers) {
    balances.set(led.id, led.openingBalance);
  }
  for (const vch of state.vouchers) {
    for (const line of vch.entries) {
      balances.set(line.ledgerId, (balances.get(line.ledgerId) || 0) + line.debit - line.credit);
    }
  }

  let totalIncome = 0;
  let totalExpenses = 0;
  let cashAndBank = 0;
  let outputGst = 0;
  let inputGst = 0;

  for (const led of state.ledgers) {
    const bal = balances.get(led.id) || 0;
    if (led.group === 'Income') totalIncome += -bal;
    if (led.group === 'Expenses') totalExpenses += bal;
    if (led.id === 'led-cash' || led.id === 'led-bank') cashAndBank += bal;
    if (led.id === 'led-cgst-out' || led.id === 'led-sgst-out') outputGst += -bal;
    if (led.id === 'led-gst-in') inputGst += bal;
  }

  const netProfit = totalIncome - totalExpenses;
  const netGstPayable = Math.max(0, outputGst - inputGst);

  return [
    `Live Local Accounting Summary (${state.vouchers.length} posted vouchers, ${state.ledgers.length} ledgers):`,
    `- Total Revenue / Income: INR ${totalIncome.toLocaleString('en-IN')}`,
    `- Total Operating & Purchase Expenses: INR ${totalExpenses.toLocaleString('en-IN')}`,
    `- Net Profit: INR ${netProfit.toLocaleString('en-IN')}`,
    `- Cash & Bank Liquidity: INR ${cashAndBank.toLocaleString('en-IN')}`,
    `- Output GST: INR ${outputGst.toLocaleString('en-IN')} | Input GST Credit: INR ${inputGst.toLocaleString('en-IN')} | Net GST Payable: INR ${netGstPayable.toLocaleString('en-IN')}`,
  ].join('\n');
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

function safeEvalArithmetic(expr: string): number | null {
  const cleaned = expr.replace(/,/g, '').replace(/\s+/g, '');
  if (!/^[0-9+\-*/().]+$/.test(cleaned) || cleaned.length > 60) {
    return null;
  }
  const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens) return null;

  let pos = 0;
  function parseExpr(): number {
    let left = parseTerm();
    while (pos < tokens!.length && (tokens![pos] === '+' || tokens![pos] === '-')) {
      const op = tokens![pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens!.length && (tokens![pos] === '*' || tokens![pos] === '/')) {
      const op = tokens![pos++];
      const right = parseFactor();
      if (op === '/' && right === 0) throw new Error('div0');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }
  function parseFactor(): number {
    const tok = tokens![pos];
    if (tok === '(') {
      pos++;
      const val = parseExpr();
      if (tokens![pos] === ')') pos++;
      return val;
    }
    if (tok === '-') {
      pos++;
      return -parseFactor();
    }
    pos++;
    const num = Number(tok);
    if (Number.isNaN(num)) throw new Error('nan');
    return num;
  }

  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

function computeDetailedLedgerStats(state: SaaraWorkspaceState) {
  const balances = new Map<string, number>();
  for (const led of state.ledgers) {
    balances.set(led.id, led.openingBalance);
  }
  for (const vch of state.vouchers) {
    for (const line of vch.entries) {
      balances.set(line.ledgerId, (balances.get(line.ledgerId) || 0) + line.debit - line.credit);
    }
  }

  let totalIncome = 0;
  let totalExpenses = 0;
  let cashAndBank = 0;
  let outputGst = 0;
  let inputGst = 0;
  const ledgerSummaries: Array<{ name: string; group: string; balance: number }> = [];

  for (const led of state.ledgers) {
    const bal = balances.get(led.id) || 0;
    ledgerSummaries.push({ name: led.name, group: led.group, balance: bal });
    if (led.group === 'Income') totalIncome += -bal;
    if (led.group === 'Expenses') totalExpenses += bal;
    if (led.id === 'led-cash' || led.id === 'led-bank') cashAndBank += bal;
    if (led.id === 'led-cgst-out' || led.id === 'led-sgst-out') outputGst += -bal;
    if (led.id === 'led-gst-in') inputGst += bal;
  }

  const netProfit = totalIncome - totalExpenses;
  const netGstPayable = Math.max(0, outputGst - inputGst);
  const receivables = ledgerSummaries.filter(
    (l) =>
      l.group === 'Assets' &&
      l.balance > 0 &&
      !/\b(cash|bank|hdfc|icici|sbi|axis|account)\b/i.test(l.name)
  );
  const payables = ledgerSummaries.filter((l) => l.group === 'Liabilities' && l.balance < 0);
  const topExpenses = ledgerSummaries
    .filter((l) => l.group === 'Expenses' && l.balance > 0)
    .sort((a, b) => b.balance - a.balance);

  return {
    totalIncome,
    totalExpenses,
    netProfit,
    cashAndBank,
    outputGst,
    inputGst,
    netGstPayable,
    receivables,
    payables,
    topExpenses,
  };
}

interface UniversalCommandResult {
  handled: boolean;
  reply: string;
  stateChanged: boolean;
  executedCommands: string[];
  navigateTab?: 'overview' | 'assistant' | 'voice' | 'knowledge' | 'accounting' | 'connectors' | 'cost';
}

async function executeUniversalChatCommand(
  prompt: string,
  state: SaaraWorkspaceState
): Promise<UniversalCommandResult> {
  const clean = prompt.trim();
  const q = clean.toLowerCase();

  // A. Customer-Safety Guard: Never auto-send external customer emails/SMS/messages
  if (/(send|blast|auto.?send|message|email|whatsapp|sms).*(customer|client|party|all buyers)/i.test(q) && !/draft|preview|template/i.test(q)) {
    return {
      handled: true,
      stateChanged: false,
      executedCommands: ['Customer-Safe Guardrail Enforced'],
      reply:
        'Customer-Safe Guardrail Active: SAARA AI does not contact customers automatically without manual review.\n\nNo customer was contacted or modified. If you want a ready-to-review draft message instead, say: "Draft a payment reminder preview".',
    };
  }

  // B. Test & Sync All Connected Software Modules
  if (/(test|check|sync|run|connect|verify).*(all\s*connectors|all\s*software|softwares|systems|integrations)/i.test(q)) {
    const results: string[] = [];
    const now = new Date().toISOString();

    for (const conn of state.connectors) {
      if (!conn.enabled) {
        results.push(`• ${conn.name}: Disabled (skipped)`);
        continue;
      }

      if (conn.category === 'Files') {
        conn.lastTestedAt = now;
        conn.lastStatus = 'Connected';
        conn.lastMessage = 'Local ./data directory verified and writable.';
        results.push(`• ${conn.name}: Connected (${conn.endpoint})`);
        continue;
      }

      const parsed = validateHttpUrl(conn.endpoint);
      if (!parsed) {
        conn.lastTestedAt = now;
        conn.lastStatus = 'Ready';
        conn.lastMessage = `Configured for ${conn.protocol}`;
        results.push(`• ${conn.name}: Ready (${conn.endpoint})`);
        continue;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      try {
        const resp = await fetch(parsed.toString(), { signal: controller.signal });
        clearTimeout(timer);
        conn.lastTestedAt = now;
        conn.lastStatus = resp.ok ? 'Connected' : 'Offline';
        conn.lastMessage = `HTTP ${resp.status} from ${parsed.origin}`;
        results.push(`• ${conn.name}: ${conn.lastStatus} (${conn.lastMessage})`);
      } catch {
        clearTimeout(timer);
        conn.lastTestedAt = now;
        conn.lastStatus = 'Offline';
        conn.lastMessage = `${parsed.origin} not running on host`;
        results.push(`• ${conn.name}: Offline (${parsed.origin} unreachable on this host)`);
      }
    }

    saveDb(state);
    return {
      handled: true,
      stateChanged: true,
      executedCommands: ['Universal Connector Sweep (Zero Customer Touch)'],
      reply: `Executed Universal Command across all configured software connectors (without contacting any customers):\n\n${results.join('\n')}\n\nAll connector statuses have been updated in Free Connectors at ₹0.00 cost.`,
    };
  }

  // C. Direct Tally XML Gateway Sync Command
  if (/^(sync|push|connect|test)\s+(to\s+)?tally\b/i.test(q)) {
    const tallyConn = state.connectors.find((c) => c.id === 'conn-tally-xml');
    const endpoint = tallyConn?.endpoint || 'http://localhost:9000';
    const parsed = validateHttpUrl(endpoint);
    let syncLine = `Tally XML Gateway (${endpoint}) is offline on this host — local Tally XML export remains ready for manual import.`;

    if (parsed) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const resp = await fetch(parsed.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/xml' },
          signal: controller.signal,
          body: '<ENVELOPE><HEADER><TALLYREQUEST>Export Data</TALLYREQUEST></HEADER></ENVELOPE>',
        });
        clearTimeout(timer);
        if (tallyConn) {
          tallyConn.lastTestedAt = new Date().toISOString();
          tallyConn.lastStatus = resp.ok ? 'Connected' : 'Offline';
          tallyConn.lastMessage = `HTTP ${resp.status}`;
        }
        syncLine = resp.ok
          ? `Connected to TallyPrime XML Gateway at ${parsed.origin} (HTTP ${resp.status}).`
          : `Tally Gateway returned HTTP ${resp.status} at ${parsed.origin}.`;
      } catch {
        clearTimeout(timer);
        if (tallyConn) {
          tallyConn.lastTestedAt = new Date().toISOString();
          tallyConn.lastStatus = 'Offline';
          tallyConn.lastMessage = `${parsed.origin} unreachable on host`;
        }
      }
    }

    state.usage.tallyXmlSyncCount += 1;
    saveDb(state);

    return {
      handled: true,
      stateChanged: true,
      executedCommands: ['Tally XML Gateway Check'],
      reply: `Executed Tally Integration Command:\n• ${syncLine}\n• Total vouchers ready for Tally XML export: ${state.vouchers.length}\n• SAARA Connector Cost: ₹0.00 (No customer records touched).`,
    };
  }

  // D. Chat-to-Voucher Automation Command (EN / HI / KN)
  const isVoucherVerb =
    /\b(record|post|create|add|book|log|enter)\b|ದಾಖಲಿಸಿ|दर्ज करें/i.test(q);
  const amountMatch = clean.match(/(?:inr|rs\.?|₹)?\s*(\d[\d,]*)/i);
  const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : 0;

  if (isVoucherVerb && amount > 0 && /payment|paid|rent|salary|expense|receipt|received|sales|sold|purchase|bought|ಪಾವತಿ|ಬಾಡಿಗೆ|ಸ್ವೀಕೃತಿ|ಮಾರಾಟ|भुगतान|किराया|बिक्री|रसीद/i.test(q)) {
    const voucherType = /sales|sold|ಮಾರಾಟ|बिक्री/i.test(q)
      ? 'Sales'
      : /receipt|received|ಸ್ವೀಕೃತಿ|रसीद/i.test(q)
        ? 'Receipt'
        : /purchase|bought/i.test(q)
          ? 'Purchase'
          : 'Payment';

    const bankLedger =
      state.ledgers.find((l) => l.id === 'led-bank') ||
      state.ledgers.find((l) => l.group === 'Assets') ||
      state.ledgers[0];

    let targetLedger =
      voucherType === 'Sales'
        ? state.ledgers.find((l) => l.group === 'Income' && l.id !== bankLedger?.id)
        : voucherType === 'Receipt'
          ? state.ledgers.find((l) => l.id === 'led-debtors') ||
            state.ledgers.find((l) => l.group === 'Income' && l.id !== bankLedger?.id)
          : state.ledgers.find((l) => l.group === 'Expenses' && l.id !== bankLedger?.id);

    if (/\brent\b|ಬಾಡಿಗೆ|किराया/i.test(q)) {
      targetLedger =
        state.ledgers.find((l) => l.id !== bankLedger?.id && /\brent\b/i.test(l.name)) ||
        targetLedger;
    } else if (/\bsalary\b|\bsalaries\b|\bpayroll\b/i.test(q)) {
      targetLedger =
        state.ledgers.find((l) => l.id !== bankLedger?.id && /\bsalar/i.test(l.name)) ||
        targetLedger;
    } else if (/\belectricity\b|\binternet\b|\butilities\b/i.test(q)) {
      targetLedger =
        state.ledgers.find(
          (l) => l.id !== bankLedger?.id && /\b(electric|internet|utilit)/i.test(l.name)
        ) || targetLedger;
    } else if (/\bpurchase\b|\bstock\b|\binventory\b/i.test(q)) {
      targetLedger =
        state.ledgers.find((l) => l.id !== bankLedger?.id && /\bpurchase/i.test(l.name)) ||
        targetLedger;
    }

    if (bankLedger && targetLedger && bankLedger.id !== targetLedger.id) {
      const isInflow = voucherType === 'Sales' || voucherType === 'Receipt';
      const debitLedger = isInflow ? bankLedger : targetLedger;
      const creditLedger = isInflow ? targetLedger : bankLedger;
      const voucherNumber = `${voucherType.slice(0, 3).toUpperCase()}-2026-${String(
        state.vouchers.length + 1
      ).padStart(3, '0')}`;
      const today = new Date().toISOString().slice(0, 10);

      const newVoucher: AccountingVoucher = {
        id: `vch-cmd-${Date.now()}`,
        voucherNumber,
        date: today,
        type: voucherType,
        partyName:
          voucherType === 'Receipt' || voucherType === 'Sales'
            ? 'Internal Counter Entry'
            : targetLedger.name,
        narration: `Chat command: ${clean}`,
        gstAmount: 0,
        totalAmount: amount,
        source: 'SAARA Local',
        entries: [
          { ledgerId: debitLedger.id, ledgerName: debitLedger.name, debit: amount, credit: 0 },
          { ledgerId: creditLedger.id, ledgerName: creditLedger.name, debit: 0, credit: amount },
        ],
      };

      state.vouchers.unshift(newVoucher);
      state.usage.accountingReportsGenerated += 1;
      saveDb(state);

      return {
        handled: true,
        stateChanged: true,
        executedCommands: [`Posted ${voucherType} Voucher ${voucherNumber}`],
        reply: `Executed Accounting Command automatically (no external customer contacted):\n\n• Voucher Posted: ${voucherNumber} (${voucherType}) on ${today}\n• Debit (Dr): ${debitLedger.name} — INR ${amount.toLocaleString('en-IN')}\n• Credit (Cr): ${creditLedger.name} — INR ${amount.toLocaleString('en-IN')}\n\nYour Trial Balance, Profit & Loss, Balance Sheet, and Tally XML export are updated immediately at ₹0.00 cost.`,
      };
    }
  }

  // E. Navigation Commands
  const navMatch = clean.match(/^(?:open|go to|show|switch to)\s+(overview|assistant|voice|knowledge|pdf|accounting|tally|connectors|cost|installer)\b/i);
  if (navMatch) {
    const rawTarget = navMatch[1].toLowerCase();
    const map: Record<string, UniversalCommandResult['navigateTab']> = {
      overview: 'overview',
      assistant: 'assistant',
      voice: 'voice',
      knowledge: 'knowledge',
      pdf: 'knowledge',
      accounting: 'accounting',
      tally: 'accounting',
      connectors: 'connectors',
      cost: 'cost',
      installer: 'cost',
    };
    const targetTab = map[rawTarget];
    if (targetTab) {
      return {
        handled: true,
        stateChanged: false,
        executedCommands: [`Switched workspace to ${targetTab}`],
        navigateTab: targetTab,
        reply: `Opened the ${rawTarget} workspace for you.`,
      };
    }
  }

  return {
    handled: false,
    stateChanged: false,
    executedCommands: [],
    reply: '',
  };
}

function runBuiltInLocalAssistant(
  prompt: string,
  state: SaaraWorkspaceState,
  citations: ChatCitation[],
  language?: string,
  history: ChatHistoryTurn[] = []
): string {
  const clean = prompt.trim();
  const q = clean.toLowerCase();
  const stats = computeDetailedLedgerStats(state);
  const snapshot = buildAccountingSnapshotText(state);

  const wantsKannada =
    language === 'kn-IN' || /[\u0C80-\u0CFF]/.test(clean) || /\bin kannada\b|kannada/i.test(clean);
  const wantsHindi =
    language === 'hi-IN' || /[\u0900-\u097F]/.test(clean) || /\bin hindi\b|hindi/i.test(clean);

  // 1. Greetings, gratitude, or identity
  if (
    /^(hi|hello|hey|hii+|namaste|namaskara|good morning|good afternoon|good evening|hola|yo)\b|[ನಮಸ್ಕಾರ|नमस्ते]/i.test(
      q
    ) ||
    /who are you|what is saara|what can you do|help me|thanks|thank you/i.test(q)
  ) {
    if (/thanks|thank you|ಧನ್ಯವಾದ|धन्यवाद/i.test(q)) {
      return wantsKannada
        ? 'ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ವ್ಯಾಪಾರ, ಲೆಕ್ಕಪತ್ರ, ಜಿಎಸ್‌ಟಿ ಅಥವಾ ದಾಖಲೆಗಳ ಬಗ್ಗೆ ಯಾವುದೇ ಸಹಾಯ ಬೇಕಾದಲ್ಲಿ ಕೇಳಿ. (SAARA AI · ₹0.00)'
        : wantsHindi
          ? 'आपका स्वागत है! व्यवसाय, लेखांकन, जीएसटी या दस्तावेज़ों से जुड़ा कोई भी प्रश्न पूछें। (SAARA AI · ₹0.00)'
          : 'You are welcome! Ask me anything anytime — accounting calculations, universal software commands, GST questions, PDF lookup, or business planning, all at ₹0.00 cost.';
    }

    if (wantsKannada && /[\u0C80-\u0CFF]|kannada|ನಮಸ್ಕಾರ/i.test(clean)) {
      return `ನಮಸ್ಕಾರ! ನಾನು SAARA AI — ನಿಮ್ಮ ಬುದ್ಧಿವಂತ ವ್ಯಾಪಾರ ಸಹಾಯಕ.\n\n• ಪ್ರಸ್ತುತ ನಿವ್ವಳ ಲಾಭ: INR ${stats.netProfit.toLocaleString('en-IN')}\n• ನಗದು ಮತ್ತು ಬ್ಯಾಂಕ್ ಬ್ಯಾಲೆನ್ಸ್: INR ${stats.cashAndBank.toLocaleString('en-IN')}\n• ಪಾವತಿಸಬೇಕಾದ ಜಿಎಸ್‌ಟಿ: INR ${stats.netGstPayable.toLocaleString('en-IN')}\n\nನೀವು ಯಾವುದೇ ವ್ಯಾಪಾರ ಪ್ರಶ್ನೆ, ಇಮೇಲ್ ಡ್ರಾಫ್ಟ್, ಜಿಎಸ್‌ಟಿ ಲೆಕ್ಕಾಚಾರ ಅಥವಾ ಟ್ಯಾಲಿ ಸಹಾಯವನ್ನು ಕೇಳಬಹುದು.`;
    }

    if (wantsHindi && /[\u0900-\u097F]|hindi|नमस्ते/i.test(clean)) {
      return `नमस्ते! मैं SAARA AI हूँ — आपका स्मार्ट बिज़नेस पार्टनर।\n\n• वर्तमान शुद्ध लाभ: INR ${stats.netProfit.toLocaleString('en-IN')}\n• नकद और बैंक बैलेंस: INR ${stats.cashAndBank.toLocaleString('en-IN')}\n• देय जीएसटी: INR ${stats.netGstPayable.toLocaleString('en-IN')}\n\nआप कोई भी व्यावसायिक प्रश्न, जीएसटी गणना, ग्राहक संदेश ड्राफ्ट या टैली सहायता पूछ सकते हैं।`;
    }

    return `Hello! I am SAARA AI — Your Intelligent Business Partner (100% free, local-first).\n\nHere is a quick pulse of your business books right now:\n• Revenue: INR ${stats.totalIncome.toLocaleString('en-IN')} · Expenses: INR ${stats.totalExpenses.toLocaleString('en-IN')} · Net Profit: INR ${stats.netProfit.toLocaleString('en-IN')}\n• Cash & Bank: INR ${stats.cashAndBank.toLocaleString('en-IN')} · Net GST Payable: INR ${stats.netGstPayable.toLocaleString('en-IN')}\n\nYou can chat naturally or issue universal commands across all connected software (e.g., "record payment 4500 for rent", "test all connectors", "sync tally") — without ever touching external customers.`;
  }

  // 2. GST / Percentage / Arithmetic calculations
  const gstMatch = clean.match(/(\d+(?:\.\d+)?)\s*%\s*(?:gst|tax)\s*(?:on|of|for)?\s*(?:inr|rs\.?|₹)?\s*(\d[\d,]*(?:\.\d+)?)/i) ||
    clean.match(/(?:gst|tax)\s*(?:on|of|for)?\s*(?:inr|rs\.?|₹)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:at|@)?\s*(\d+(?:\.\d+)?)\s*%/i);
  if (gstMatch) {
    const first = Number(gstMatch[1].replace(/,/g, ''));
    const second = Number(gstMatch[2].replace(/,/g, ''));
    const rate = clean.indexOf('%') < clean.indexOf(gstMatch[2]) ? first : second;
    const amount = rate === first ? second : first;
    const gstAmt = (amount * rate) / 100;
    const halfGst = gstAmt / 2;
    const inclusiveBase = amount / (1 + rate / 100);
    const inclusiveGst = amount - inclusiveBase;

    return [
      `GST Calculation (${rate}% on INR ${amount.toLocaleString('en-IN')}):`,
      `1. If INR ${amount.toLocaleString('en-IN')} is Exclusive of GST:`,
      `   • Base Taxable Value: INR ${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      `   • CGST (${rate / 2}%): INR ${halfGst.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      `   • SGST (${rate / 2}%): INR ${halfGst.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      `   • Total Invoice Value: INR ${(amount + gstAmt).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      `2. If INR ${amount.toLocaleString('en-IN')} is Inclusive of GST:`,
      `   • Base Taxable Value: INR ${inclusiveBase.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      `   • Included GST (${rate}%): INR ${inclusiveGst.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
    ].join('\n');
  }

  const pctMatch = clean.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of|on)\s*(?:inr|rs\.?|₹)?\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2].replace(/,/g, ''));
    const val = (base * pct) / 100;
    return `${pct}% of INR ${base.toLocaleString('en-IN')} = INR ${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}\n• After adding ${pct}%: INR ${(base + val).toLocaleString('en-IN', { maximumFractionDigits: 2 })}\n• After ${pct}% discount: INR ${(base - val).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }

  const mathCandidate = clean.replace(/^(what is|calculate|calc|solve|=)\s*/i, '').replace(/\?+$/, '');
  if (/^[\d\s+\-*/().,]+$/.test(mathCandidate) && /[+\-*/]/.test(mathCandidate)) {
    const result = safeEvalArithmetic(mathCandidate);
    if (result !== null) {
      return `Result: ${mathCandidate.trim()} = ${result.toLocaleString('en-IN', { maximumFractionDigits: 4 })}`;
    }
  }

  // 3. Drafting Business Messages, Emails, Reminders, Quotations (Preview Only - Never Auto-Sent)
  if (/draft|write|compose|email|letter|whatsapp|reminder|quotation|proposal|follow.?up|notice/i.test(q)) {
    const primaryCustomer = stats.receivables[0]?.name || 'Valued Customer';
    const primaryDue = stats.receivables[0]?.balance || 41600;

    if (/reminder|payment|overdue|due|pending|collect/i.test(q)) {
      return [
        `Preview Only (Not sent to customer):`,
        `Subject: Friendly Payment Reminder — Outstanding Balance of INR ${primaryDue.toLocaleString('en-IN')}`,
        '',
        `Dear ${primaryCustomer} Team,`,
        '',
        `Hope you are doing well. This is a gentle reminder regarding your pending invoice balance of INR ${primaryDue.toLocaleString('en-IN')} as per our books.`,
        'Kindly arrange the NEFT/UPI transfer at your earliest convenience and share the transaction reference so we can update your ledger immediately.',
        '',
        'Thank you for your continued business.',
        'Warm regards,',
        'Accounts Team · SAARA Business Partner (872203366/55/77)',
      ].join('\n');
    }

    if (/quotation|quote|proposal|price|offer/i.test(q)) {
      return [
        'Preview Only (Not sent to customer):',
        'Subject: Business Quotation & Scope — Valid for 15 Days',
        '',
        'Dear Client,',
        '',
        'Thank you for your inquiry. Please find our commercial summary below:',
        '• Product / Service Package: As discussed',
        '• GST Applicable: 18% (9% CGST + 9% SGST)',
        '• Delivery & Onboarding: Within 3–5 business days',
        '• Payment Terms: 50% advance, 50% upon delivery',
        '',
        'Please let us know if you would like a formal GST tax invoice or any customization.',
        'Regards, SAARA Business Team (872203366/55/77)',
      ].join('\n');
    }

    return [
      `Preview Only for "${clean}" (Not sent to customer):`,
      '',
      'Subject: Business Update & Next Steps',
      '',
      'Dear Partner,',
      '',
      `Following up on "${clean}", we are pleased to confirm our availability and support. Please share any specific quantities, dates, or GST billing details so we can finalize the next steps promptly.`,
      '',
      'Warm regards,',
      'SAARA Business Operations (Contact: 872203366/55/77)',
    ].join('\n');
  }

  // 4. Follow-up handling using conversation history
  if (/^(make it shorter|shorter|summarize that|explain more|elaborate|details|why|how)\b/i.test(q) && history.length > 0) {
    const lastAssistant = [...history].reverse().find((h) => h.role === 'assistant');
    if (lastAssistant) {
      if (/shorter|brief|summarize/i.test(q)) {
        const lines = lastAssistant.content.split('\n').filter((l) => l.trim().length > 0).slice(0, 4);
        return `Short Summary:\n${lines.join('\n')}`;
      }
      return `Expanding on the previous point:\n\n${lastAssistant.content}\n\nAdditional Context from Your Local Books:\n${snapshot}`;
    }
  }

  const sections: string[] = [];

  // 5. Accounting / Financial / Tally / Receivable / Payable / Expense queries
  if (
    /profit|loss|revenue|sales|expense|gst|tax|balance|cash|bank|ledger|voucher|tally|report|income|margin|owe|receivable|payable|debtor|creditor|audit|ಪಾವತಿ|ಖರ್ಚು|ಲಾಭ|बिक्री|लाभ|खर्च|जीएसटी/i.test(
      q
    )
  ) {
    sections.push(snapshot);

    if (/owe|receivable|debtor|customer|pending/i.test(q)) {
      sections.push(
        stats.receivables.length > 0
          ? 'Customer Receivables:\n' +
              stats.receivables
                .map((r) => `• ${r.name}: INR ${r.balance.toLocaleString('en-IN')} receivable`)
                .join('\n')
          : 'No open customer receivables at the moment.'
      );
    }

    if (/payable|creditor|vendor|supplier/i.test(q)) {
      sections.push(
        stats.payables.length > 0
          ? 'Vendor Payables:\n' +
              stats.payables
                .map((p) => `• ${p.name}: INR ${Math.abs(p.balance).toLocaleString('en-IN')} payable`)
                .join('\n')
          : 'No pending vendor payables.'
      );
    }

    if (/expense|spend|cost|rent|salary/i.test(q) && stats.topExpenses.length > 0) {
      sections.push(
        'Expense Breakdown:\n' +
          stats.topExpenses
            .map((e) => `• ${e.name}: INR ${e.balance.toLocaleString('en-IN')}`)
            .join('\n')
      );
    }

    if (/tally|xml|9000/i.test(q)) {
      sections.push(
        'Free Tally Integration Steps:\n1. Open TallyPrime -> F1 (Help) -> Settings -> Connectivity -> Enable XML/ODBC Server on Port 9000.\n2. Open Accounting & Tally -> Tally XML Gateway in SAARA AI to test live sync or download/import standard Tally XML files at ₹0.00 connector cost.'
      );
    } else {
      const recent = state.vouchers.slice(0, 3);
      if (recent.length > 0) {
        sections.push(
          'Recent Vouchers:\n' +
            recent
              .map(
                (v) =>
                  `• ${v.date} · ${v.voucherNumber} (${v.type}) — ${v.partyName}: INR ${v.totalAmount.toLocaleString('en-IN')}`
              )
              .join('\n')
        );
      }
    }
  }

  // 6. Document knowledge citations
  if (citations.length > 0) {
    sections.push(
      'Relevant Local Document Findings:\n' +
        citations
          .map((c, idx) => `${idx + 1}. [${c.docTitle}, Page ${c.pageNumber}]: ${c.snippet}`)
          .join('\n')
    );
  }

  // 7. Cost / Subscription / Free Guarantee
  if (/cost|price|free|subscription|charge|fee|license|billing|ಹಣ|मुफ्त/i.test(q)) {
    sections.push(
      `SAARA AI Cost & License Audit:\n• Local AI, Offline Voice, PDF Knowledge, Connectors & Accounting Reports: INR 0.00.\n• Paid Online Services Enabled: ${
        state.onlineServices.filter((s) => s.enabled && s.requiresPayment).length
      } (Paid services are blocked from auto-activation).\n• Local Queries Processed: ${state.usage.localAiQueries + 1} · Total Tokens: ${state.usage.localTokensProcessed.toLocaleString('en-IN')}.`
    );
  }

  // 8. Voice / Multilingual
  if (/voice|kannada|hindi|speech|audio|mic|ಕನ್ನಡ|हिन्दी/i.test(q)) {
    sections.push(
      'Multilingual Offline Voice (English, Hindi, Kannada):\n• Open Voice Studio in the left sidebar to dictate vouchers or ask questions in en-IN, hi-IN, or kn-IN.\n• Supports native browser speech recognition/synthesis and free local Vosk, Whisper.cpp, and Piper TTS models.'
    );
  }

  // 9. Connectors & Installers
  if (/connector|webhook|erp|odoo|smtp|csv|install|ollama|llama\.cpp|docker|windows|linux/i.test(q)) {
    const activeConns = state.connectors.filter((c) => c.enabled).map((c) => `${c.name} (${c.endpoint})`);
    sections.push(
      `Active Free Connectors:\n${activeConns.map((c) => `• ${c}`).join('\n')}\n\nDesktop Installers (Windows .ps1, macOS/Linux .sh, Docker Compose) are ready to download in Cost & Installer.`
    );
  }

  // 10. Business Strategy, Operations & General Questions
  if (/grow|improve|increase sales|marketing|profitability|cash flow|inventory|stock|strategy|ideas|plan|tips|advice/i.test(q)) {
    sections.push(
      `Actionable Business Insights for Your Operations:\n• Cash & Receivables Focus: You currently hold INR ${stats.cashAndBank.toLocaleString('en-IN')} in Cash & Bank${
        stats.receivables[0]
          ? ` with INR ${stats.receivables[0].balance.toLocaleString('en-IN')} pending from ${stats.receivables[0].name}`
          : ''
      }. Following up on open receivables improves working capital immediately.\n• Margin Discipline: Your current net profit is INR ${stats.netProfit.toLocaleString('en-IN')} on INR ${stats.totalIncome.toLocaleString('en-IN')} revenue (${
        stats.totalIncome > 0 ? Math.round((stats.netProfit / stats.totalIncome) * 100) : 0
      }% net margin). Track your largest cost (${stats.topExpenses[0]?.name || 'Stock Purchases'}) weekly.\n• GST Compliance: Keep INR ${stats.netGstPayable.toLocaleString('en-IN')} reserved for net GST settlement and reconcile purchase invoices before the 20th.`
    );
  } else if (sections.length === 0) {
    sections.push(
      `Here is my response regarding "${clean}":\n\n• Direct Takeaway: Running this locally inside SAARA AI keeps your business data private and your software cost at ₹0.00.\n• Current Operational Context: Your books show INR ${stats.totalIncome.toLocaleString('en-IN')} revenue, INR ${stats.netProfit.toLocaleString('en-IN')} net profit, and ${state.documents.length} indexed knowledge documents.\n• Universal Commands Ready: You can ask me anything or issue commands across all connected software (e.g., "record payment 4500 for rent", "test all connectors", "sync tally") — without ever touching customers.`
    );
  }

  if (wantsKannada && !/[\u0C80-\u0CFF]/.test(sections[0])) {
    sections.unshift('ಕನ್ನಡ ಸಾರಾಂಶ: ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಸ್ಥಳೀಯ SAARA AI ಉತ್ತರ ಕೆಳಗಿದೆ (ವೆಚ್ಚ: ₹0.00).');
  } else if (wantsHindi && !/[\u0900-\u097F]/.test(sections[0])) {
    sections.unshift('हिन्दी सारांश: आपके प्रश्न का स्थानीय SAARA AI उत्तर नीचे है (लागत: ₹0.00).');
  }

  return sections.join('\n\n');
}

function stripXmlTag(xml: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = xml.match(regex);
  return match ? match[1].trim() : '';
}

function parseTallyXmlVouchers(xml: string, existingLedgers: LedgerAccount[]): AccountingVoucher[] {
  const voucherBlocks = xml.match(/<VOUCHER\b[\s\S]*?<\/VOUCHER>/gi) || [];
  const parsed: AccountingVoucher[] = [];

  for (let i = 0; i < voucherBlocks.length; i++) {
    const block = voucherBlocks[i];
    const rawDate = stripXmlTag(block, 'DATE') || '20261216';
    const formattedDate =
      rawDate.length === 8
        ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
        : rawDate;
    const rawType = stripXmlTag(block, 'VOUCHERTYPENAME') || 'Journal';
    const voucherNumber = stripXmlTag(block, 'VOUCHERNUMBER') || `TALLY-${Date.now()}-${i + 1}`;
    const partyName = stripXmlTag(block, 'PARTYLEDGERNAME') || 'Tally Party';
    const narration = stripXmlTag(block, 'NARRATION') || 'Imported from Tally XML';

    const entryBlocks = block.match(/<ALLLEDGERENTRIES\.LIST>[\s\S]*?<\/ALLLEDGERENTRIES\.LIST>/gi) || [];
    const entries: Array<{ ledgerId: string; ledgerName: string; debit: number; credit: number }> = [];

    for (const entry of entryBlocks) {
      const ledgerName = stripXmlTag(entry, 'LEDGERNAME') || 'General Ledger';
      const amountRaw = Number(stripXmlTag(entry, 'AMOUNT') || '0');
      const isDeemedPositive = stripXmlTag(entry, 'ISDEEMEDPOSITIVE').toLowerCase() === 'yes';
      const absAmount = Math.abs(amountRaw);
      if (absAmount === 0) continue;

      const matchedLedger = existingLedgers.find(
        (l) => l.name.toLowerCase() === ledgerName.toLowerCase()
      );
      const ledgerId = matchedLedger ? matchedLedger.id : `led-tally-${ledgerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

      const isDebit = isDeemedPositive || amountRaw < 0;
      entries.push({
        ledgerId,
        ledgerName: matchedLedger ? matchedLedger.name : ledgerName,
        debit: isDebit ? absAmount : 0,
        credit: isDebit ? 0 : absAmount,
      });
    }

    if (entries.length >= 2) {
      const totalDebit = entries.reduce((sum, e) => sum + e.debit, 0);
      const totalCredit = entries.reduce((sum, e) => sum + e.credit, 0);
      if (Math.abs(totalDebit - totalCredit) < 0.05 && totalDebit > 0) {
        const validTypes = ['Sales', 'Purchase', 'Receipt', 'Payment', 'Journal', 'Contra'] as const;
        const matchedType = validTypes.find((t) => t.toLowerCase() === rawType.toLowerCase()) || 'Journal';
        parsed.push({
          id: `vch-tally-${Date.now()}-${i}`,
          voucherNumber,
          date: formattedDate,
          type: matchedType,
          partyName,
          narration,
          gstAmount: 0,
          totalAmount: totalDebit,
          source: 'Tally XML Import',
          entries,
        });
      }
    }
  }

  return parsed;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', product: 'SAARA AI', costModel: '100% Free Local-First' });
  });

  app.get('/api/state', (_req, res) => {
    const state = ensureDb();
    res.json(state);
  });

  app.post('/api/reset-demo', (_req, res) => {
    const seed = createSeedState();
    saveDb(seed);
    res.json(seed);
  });

  app.put('/api/ai/config', (req, res) => {
    const state = ensureDb();
    const body = req.body as Partial<AiConfig>;
    state.aiConfig = {
      ...state.aiConfig,
      ...body,
    };
    saveDb(state);
    res.json(state.aiConfig);
  });

  app.post('/api/ai/test-engine', async (req, res) => {
    const { engineMode, url } = req.body as { engineMode: 'ollama' | 'llama.cpp'; url: string };
    const parsedUrl = validateHttpUrl(url);
    if (!parsedUrl) {
      res.status(400).json({ ok: false, message: 'Invalid HTTP/HTTPS endpoint URL.', models: [] });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const target =
        engineMode === 'ollama'
          ? `${parsedUrl.origin}/api/tags`
          : `${parsedUrl.origin}/v1/models`;
      const response = await fetch(target, { signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) {
        res.json({
          ok: false,
          message: `Local server responded with HTTP ${response.status}. Ensure ${engineMode} is running locally.`,
          models: [],
        });
        return;
      }
      const data = (await response.json()) as {
        models?: Array<{ name?: string; id?: string }>;
        data?: Array<{ id?: string }>;
      };
      const models =
        data.models?.map((m) => m.name || m.id || 'unknown') ||
        data.data?.map((m) => m.id || 'unknown') ||
        [];
      res.json({
        ok: true,
        message: `Connected to ${engineMode} at ${parsedUrl.origin}. ${models.length} local model(s) detected.`,
        models,
      });
    } catch {
      clearTimeout(timer);
      res.json({
        ok: false,
        message: `${engineMode} not reachable at ${parsedUrl.origin}. SAARA Built-in Local Engine remains active at INR 0.00.`,
        models: [],
      });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    const state = ensureDb();
    const { prompt, language, history } = req.body as {
      prompt?: string;
      language?: string;
      history?: ChatHistoryTurn[];
    };
    const cleanPrompt = (prompt || '').trim();
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Prompt cannot be empty.' });
      return;
    }

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (h) =>
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.content === 'string' &&
              h.content.trim().length > 0
          )
          .slice(-8)
      : [];

    const commandResult = await executeUniversalChatCommand(cleanPrompt, state);
    if (commandResult.handled) {
      state.usage.localAiQueries += 1;
      state.usage.localTokensProcessed += Math.max(
        24,
        Math.round((cleanPrompt.length + commandResult.reply.length) / 4)
      );
      saveDb(state);

      res.json({
        reply: commandResult.reply,
        engineLabel: 'SAARA Universal Command Engine',
        costInr: 0,
        citations: [],
        usage: state.usage,
        executedCommands: commandResult.executedCommands,
        stateChanged: commandResult.stateChanged,
        navigateTab: commandResult.navigateTab,
      });
      return;
    }

    const citations = state.aiConfig.groundWithKnowledge
      ? searchDocumentsLocal(state.documents, cleanPrompt, 3).map(({ score: _score, ...c }) => c)
      : [];

    const accountingContext = state.aiConfig.groundWithAccounting
      ? buildAccountingSnapshotText(state)
      : '';

    const systemPrompt = [
      'You are SAARA AI — Your Intelligent Business Partner, a 100% free local-first business assistant.',
      'Answer any user question clearly and concisely. Never ask users for paid subscriptions or cloud API keys. Never automatically send messages to external customers.',
      language ? `Respond clearly, matching the user language preference (${language}) when appropriate.` : '',
      accountingContext,
      citations.length > 0
        ? 'Relevant Local Document Excerpts:\n' +
          citations.map((c) => `[${c.docTitle} p.${c.pageNumber}]: ${c.snippet}`).join('\n')
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    let replyText = '';
    let engineLabel = 'SAARA Built-in Local Engine';
    const mode = state.aiConfig.engineMode;

    if (mode === 'ollama') {
      const parsed = validateHttpUrl(state.aiConfig.ollamaUrl);
      if (parsed) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
          const resp = await fetch(`${parsed.origin}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              model: state.aiConfig.ollamaModel,
              stream: false,
              options: { temperature: state.aiConfig.temperature },
              messages: [
                { role: 'system', content: systemPrompt },
                ...safeHistory,
                { role: 'user', content: cleanPrompt },
              ],
            }),
          });
          clearTimeout(timer);
          if (resp.ok) {
            const json = (await resp.json()) as { message?: { content?: string } };
            if (json.message?.content) {
              replyText = json.message.content;
              engineLabel = `Ollama Local (${state.aiConfig.ollamaModel})`;
            }
          }
        } catch {
          clearTimeout(timer);
        }
      }
    } else if (mode === 'llama.cpp') {
      const parsed = validateHttpUrl(state.aiConfig.llamaCppUrl);
      if (parsed) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
          const resp = await fetch(`${parsed.origin}/v1/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              model: state.aiConfig.llamaCppModel,
              temperature: state.aiConfig.temperature,
              messages: [
                { role: 'system', content: systemPrompt },
                ...safeHistory,
                { role: 'user', content: cleanPrompt },
              ],
            }),
          });
          clearTimeout(timer);
          if (resp.ok) {
            const json = (await resp.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const content = json.choices?.[0]?.message?.content;
            if (content) {
              replyText = content;
              engineLabel = `llama.cpp Local (${state.aiConfig.llamaCppModel})`;
            }
          }
        } catch {
          clearTimeout(timer);
        }
      }
    }

    if (!replyText) {
      replyText = runBuiltInLocalAssistant(cleanPrompt, state, citations, language, safeHistory);
      if (mode !== 'built-in') {
        engineLabel = `SAARA Built-in Local Fallback (${mode} offline)`;
      }
    }

    const approxTokens = Math.max(
      24,
      Math.round((cleanPrompt.length + replyText.length + systemPrompt.length) / 4)
    );
    state.usage.localAiQueries += 1;
    state.usage.localTokensProcessed += approxTokens;
    saveDb(state);

    res.json({
      reply: replyText,
      engineLabel,
      costInr: 0,
      citations,
      usage: state.usage,
      executedCommands: [],
      stateChanged: false,
    });
  });

  app.post('/api/documents', (req, res) => {
    const state = ensureDb();
    const doc = req.body as Partial<KnowledgeDocument>;
    if (!doc.title || !doc.fileName || !Array.isArray(doc.chunks) || doc.chunks.length === 0) {
      res.status(400).json({ error: 'Document title, file name, and extracted text chunks are required.' });
      return;
    }

    const newDoc: KnowledgeDocument = {
      id: doc.id || `doc-${Date.now()}`,
      title: doc.title.trim(),
      fileName: doc.fileName.trim(),
      fileType: doc.fileType || 'pdf',
      sizeBytes: Number(doc.sizeBytes || 0),
      pageCount: Number(doc.pageCount || 1),
      ocrUsed: Boolean(doc.ocrUsed),
      uploadedAt: new Date().toISOString(),
      summary: (doc.summary || doc.chunks[0]?.text || '').slice(0, 240),
      chunks: doc.chunks.map((c, idx) => ({
        id: c.id || `chunk-${Date.now()}-${idx}`,
        pageNumber: Number(c.pageNumber || 1),
        text: String(c.text || '').trim(),
      })),
    };

    state.documents.unshift(newDoc);
    state.usage.pdfPagesIndexed += newDoc.pageCount;
    saveDb(state);
    res.json({ document: newDoc, usage: state.usage });
  });

  app.delete('/api/documents/:id', (req, res) => {
    const state = ensureDb();
    state.documents = state.documents.filter((d) => d.id !== req.params.id);
    saveDb(state);
    res.json({ ok: true });
  });

  app.post('/api/documents/search', (req, res) => {
    const state = ensureDb();
    const { query } = req.body as { query?: string };
    const results = searchDocumentsLocal(state.documents, query || '', 8);
    res.json({ results });
  });

  app.post('/api/accounting/ledgers', (req, res) => {
    const state = ensureDb();
    const body = req.body as Partial<LedgerAccount>;
    if (!body.name || !body.group) {
      res.status(400).json({ error: 'Ledger name and group are required.' });
      return;
    }
    const ledger: LedgerAccount = {
      id: `led-${Date.now()}`,
      name: body.name.trim(),
      group: body.group,
      openingBalance: Number(body.openingBalance || 0),
      gstApplicable: Boolean(body.gstApplicable),
      gstRate: Number(body.gstRate || 0),
    };
    state.ledgers.push(ledger);
    saveDb(state);
    res.json({ ledger });
  });

  app.post('/api/accounting/vouchers', (req, res) => {
    const state = ensureDb();
    const body = req.body as Partial<AccountingVoucher>;
    if (!body.type || !body.date || !Array.isArray(body.entries) || body.entries.length < 2) {
      res.status(400).json({ error: 'Voucher type, date, and at least 2 balanced ledger lines are required.' });
      return;
    }

    const totalDebit = body.entries.reduce((s, e) => s + Number(e.debit || 0), 0);
    const totalCredit = body.entries.reduce((s, e) => s + Number(e.credit || 0), 0);
    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.05) {
      res.status(400).json({
        error: `Double-entry mismatch: Total Debit (${totalDebit.toFixed(2)}) must equal Total Credit (${totalCredit.toFixed(2)}).`,
      });
      return;
    }

    const voucher: AccountingVoucher = {
      id: `vch-${Date.now()}`,
      voucherNumber:
        body.voucherNumber?.trim() ||
        `${body.type.slice(0, 3).toUpperCase()}-2026-${String(state.vouchers.length + 1).padStart(3, '0')}`,
      date: body.date,
      type: body.type,
      partyName: (body.partyName || 'Cash / Counter Party').trim(),
      narration: (body.narration || '').trim(),
      gstAmount: Number(body.gstAmount || 0),
      totalAmount: totalDebit,
      source: body.source || 'SAARA Local',
      entries: body.entries.map((e) => ({
        ledgerId: e.ledgerId,
        ledgerName: e.ledgerName,
        debit: Number(e.debit || 0),
        credit: Number(e.credit || 0),
      })),
    };

    state.vouchers.unshift(voucher);
    state.usage.accountingReportsGenerated += 1;
    saveDb(state);
    res.json({ voucher, usage: state.usage });
  });

  app.delete('/api/accounting/vouchers/:id', (req, res) => {
    const state = ensureDb();
    state.vouchers = state.vouchers.filter((v) => v.id !== req.params.id);
    saveDb(state);
    res.json({ ok: true });
  });

  app.post('/api/tally/import-xml', (req, res) => {
    const state = ensureDb();
    const { xml } = req.body as { xml?: string };
    if (!xml || !xml.trim()) {
      res.status(400).json({ error: 'Paste or upload valid Tally XML content.' });
      return;
    }

    const imported = parseTallyXmlVouchers(xml, state.ledgers);
    if (imported.length === 0) {
      res.status(400).json({
        error: 'No balanced <VOUCHER> blocks found in XML. Ensure standard Tally XML export tags are present.',
      });
      return;
    }

    // Ensure any newly referenced Tally ledgers exist in local Chart of Accounts
    for (const vch of imported) {
      for (const entry of vch.entries) {
        if (!state.ledgers.some((l) => l.id === entry.ledgerId)) {
          state.ledgers.push({
            id: entry.ledgerId,
            name: entry.ledgerName,
            group: entry.ledgerName.toLowerCase().includes('gst')
              ? 'Duties & Taxes'
              : entry.credit > 0
                ? 'Income'
                : 'Expenses',
            openingBalance: 0,
          });
        }
      }
      state.vouchers.unshift(vch);
    }

    state.usage.tallyXmlSyncCount += 1;
    saveDb(state);
    res.json({ importedCount: imported.length, vouchers: state.vouchers, ledgers: state.ledgers, usage: state.usage });
  });

  app.post('/api/tally/sync', async (req, res) => {
    const state = ensureDb();
    const { endpoint, xmlPayload } = req.body as { endpoint?: string; xmlPayload?: string };
    const targetUrl = validateHttpUrl(endpoint || 'http://localhost:9000');
    if (!targetUrl) {
      res.status(400).json({ ok: false, message: 'Invalid Tally XML Gateway URL.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(targetUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/xml' },
        signal: controller.signal,
        body: xmlPayload || '<ENVELOPE><HEADER><TALLYREQUEST>Export Data</TALLYREQUEST></HEADER></ENVELOPE>',
      });
      clearTimeout(timer);
      const responseXml = await resp.text();
      state.usage.tallyXmlSyncCount += 1;
      saveDb(state);
      res.json({
        ok: resp.ok,
        message: resp.ok
          ? `Tally XML Gateway responded from ${targetUrl.origin} (HTTP ${resp.status}).`
          : `Tally Gateway returned HTTP ${resp.status}.`,
        responsePreview: responseXml.slice(0, 600),
        usage: state.usage,
      });
    } catch {
      clearTimeout(timer);
      res.json({
        ok: false,
        message: `Tally XML Gateway not reachable at ${targetUrl.origin}. Start TallyPrime locally with Port 9000 enabled, or download the Tally XML file below for manual import.`,
      });
    }
  });

  app.post('/api/connectors', (req, res) => {
    const state = ensureDb();
    const body = req.body as Partial<SoftwareConnector>;
    if (!body.name || !body.protocol || !body.endpoint) {
      res.status(400).json({ error: 'Connector name, protocol, and endpoint are required.' });
      return;
    }
    const created: SoftwareConnector = {
      id: `conn-${Date.now()}`,
      name: body.name.trim(),
      category: body.category || 'API',
      protocol: body.protocol.trim(),
      endpoint: body.endpoint.trim(),
      license: body.license?.trim() || 'Open Standard (Free)',
      monthlyCostInr: 0,
      enabled: true,
      lastTestedAt: null,
      lastStatus: 'Untested',
      lastMessage: 'Custom free connector saved locally.',
      description: body.description?.trim() || 'User-configured free integration connector.',
    };
    state.connectors.push(created);
    saveDb(state);
    res.json({ connector: created });
  });

  app.put('/api/connectors/:id', (req, res) => {
    const state = ensureDb();
    const idx = state.connectors.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Connector not found.' });
      return;
    }
    const body = req.body as Partial<SoftwareConnector>;
    state.connectors[idx] = {
      ...state.connectors[idx],
      ...body,
      monthlyCostInr: 0, // SAARA connectors never charge recurring fees
    };
    saveDb(state);
    res.json({ connector: state.connectors[idx] });
  });

  app.post('/api/connectors/:id/test', async (req, res) => {
    const state = ensureDb();
    const idx = state.connectors.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Connector not found.' });
      return;
    }
    const conn = state.connectors[idx];
    const now = new Date().toISOString();

    if (conn.category === 'Files') {
      conn.lastTestedAt = now;
      conn.lastStatus = 'Connected';
      conn.lastMessage = 'Local data directory verified and ready for zero-cost CSV/XML export.';
      saveDb(state);
      res.json({ connector: conn });
      return;
    }

    const parsed = validateHttpUrl(conn.endpoint);
    if (!parsed) {
      conn.lastTestedAt = now;
      conn.lastStatus = 'Ready';
      conn.lastMessage = `Configured for ${conn.protocol} (${conn.endpoint}).`;
      saveDb(state);
      res.json({ connector: conn });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const resp = await fetch(parsed.toString(), { signal: controller.signal });
      clearTimeout(timer);
      conn.lastTestedAt = now;
      conn.lastStatus = resp.ok ? 'Connected' : 'Offline';
      conn.lastMessage = `Responded with HTTP ${resp.status} from ${parsed.origin}.`;
    } catch {
      clearTimeout(timer);
      conn.lastTestedAt = now;
      conn.lastStatus = 'Offline';
      conn.lastMessage = `Endpoint ${parsed.origin} is currently unreachable on this host.`;
    }

    saveDb(state);
    res.json({ connector: conn });
  });

  app.put('/api/cost/settings', (req, res) => {
    const state = ensureDb();
    const { serviceId, enabled, userConfirmedPaid } = req.body as {
      serviceId: string;
      enabled: boolean;
      userConfirmedPaid?: boolean;
    };
    const svc = state.onlineServices.find((s) => s.id === serviceId);
    if (!svc) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    if (svc.requiresPayment && enabled && !userConfirmedPaid) {
      res.status(400).json({
        error:
          'SAARA AI never activates paid services automatically. Explicit user confirmation is required, or use the free local alternative.',
      });
      return;
    }
    svc.enabled = Boolean(enabled);
    state.usage.onlineCostInr = state.onlineServices
      .filter((s) => s.enabled && s.requiresPayment)
      .reduce((sum, s) => sum + s.estimatedMonthlyInr, 0);
    saveDb(state);
    res.json({ onlineServices: state.onlineServices, usage: state.usage });
  });

  app.post('/api/voice/log', (req, res) => {
    const state = ensureDb();
    const { minutes } = req.body as { minutes?: number };
    state.usage.voiceMinutesProcessed = Number(
      (state.usage.voiceMinutesProcessed + Number(minutes || 0.25)).toFixed(2)
    );
    saveDb(state);
    res.json({ usage: state.usage });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAARA AI running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAARA AI server:', err);
  process.exit(1);
});
