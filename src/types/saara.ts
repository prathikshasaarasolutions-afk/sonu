export type WorkspaceTab =
  | 'overview'
  | 'assistant'
  | 'voice'
  | 'knowledge'
  | 'accounting'
  | 'connectors'
  | 'cost';

export type LocalEngineMode = 'built-in' | 'ollama' | 'llama.cpp';

export type VoiceLanguage = 'en-IN' | 'hi-IN' | 'kn-IN';

export interface AiConfig {
  engineMode: LocalEngineMode;
  ollamaUrl: string;
  ollamaModel: string;
  llamaCppUrl: string;
  llamaCppModel: string;
  temperature: number;
  groundWithKnowledge: boolean;
  groundWithAccounting: boolean;
  preferredLanguage: VoiceLanguage;
}

export interface ChatCitation {
  docId: string;
  docTitle: string;
  pageNumber: number;
  snippet: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  engineLabel: string;
  costInr: number;
  citations?: ChatCitation[];
}

export interface DocumentChunk {
  id: string;
  pageNumber: number;
  text: string;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  fileName: string;
  fileType: 'pdf' | 'txt' | 'csv' | 'md' | 'json';
  sizeBytes: number;
  pageCount: number;
  ocrUsed: boolean;
  uploadedAt: string;
  summary: string;
  chunks: DocumentChunk[];
}

export type AccountGroup =
  | 'Assets'
  | 'Liabilities'
  | 'Income'
  | 'Expenses'
  | 'Capital'
  | 'Duties & Taxes';

export interface LedgerAccount {
  id: string;
  name: string;
  group: AccountGroup;
  openingBalance: number; // positive = Debit, negative = Credit
  gstApplicable?: boolean;
  gstRate?: number;
}

export type VoucherType =
  | 'Sales'
  | 'Purchase'
  | 'Receipt'
  | 'Payment'
  | 'Journal'
  | 'Contra';

export interface VoucherEntryLine {
  ledgerId: string;
  ledgerName: string;
  debit: number;
  credit: number;
}

export interface AccountingVoucher {
  id: string;
  voucherNumber: string;
  date: string;
  type: VoucherType;
  partyName: string;
  narration: string;
  gstAmount: number;
  totalAmount: number;
  source: 'SAARA Local' | 'Voice Entry' | 'Tally XML Import';
  entries: VoucherEntryLine[];
}

export interface SoftwareConnector {
  id: string;
  name: string;
  category: 'Accounting' | 'Files' | 'Database' | 'API' | 'Messaging';
  protocol: string;
  endpoint: string;
  license: string;
  monthlyCostInr: number;
  enabled: boolean;
  lastTestedAt: string | null;
  lastStatus: 'Ready' | 'Connected' | 'Offline' | 'Untested';
  lastMessage: string;
  description: string;
}

export interface OnlineServicePolicy {
  id: string;
  name: string;
  providerType: 'Open Source / Free' | 'Optional Paid Third-Party';
  freeAlternative: string;
  enabled: boolean;
  requiresPayment: boolean;
  estimatedMonthlyInr: number;
  description: string;
}

export interface UsageMetrics {
  localAiQueries: number;
  localTokensProcessed: number;
  pdfPagesIndexed: number;
  voiceMinutesProcessed: number;
  accountingReportsGenerated: number;
  tallyXmlSyncCount: number;
  localCostInr: number;
  onlineCostInr: number;
}

export interface SaaraWorkspaceState {
  aiConfig: AiConfig;
  documents: KnowledgeDocument[];
  ledgers: LedgerAccount[];
  vouchers: AccountingVoucher[];
  connectors: SoftwareConnector[];
  onlineServices: OnlineServicePolicy[];
  usage: UsageMetrics;
}
