import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import type {
  AccountingVoucher,
  AccountGroup,
  LedgerAccount,
  UsageMetrics,
  VoucherType,
} from '../types/saara';
import {
  computeBalanceSheet,
  computeGstSummary,
  computeProfitAndLoss,
  computeTrialBalance,
  formatInr,
  generateCsvExport,
  generateTallyXmlEnvelope,
} from '../utils/accountingEngine';
import { downloadTextFile } from '../utils/installers';

interface AccountingTallyWorkspaceProps {
  ledgers: LedgerAccount[];
  vouchers: AccountingVoucher[];
  tallyEndpoint: string;
  initialVoiceDraft?: {
    type: 'Payment' | 'Receipt' | 'Sales' | 'Purchase';
    amount: number;
    partyName: string;
    narration: string;
  } | null;
  onClearVoiceDraft: () => void;
  onRefreshState: () => Promise<void>;
  onUsageUpdate: (usage: UsageMetrics) => void;
}

type AccountingSubTab = 'vouchers' | 'trial' | 'pnl' | 'balance' | 'gst' | 'tally';

export const AccountingTallyWorkspace: React.FC<AccountingTallyWorkspaceProps> = ({
  ledgers,
  vouchers,
  tallyEndpoint,
  initialVoiceDraft,
  onClearVoiceDraft,
  onRefreshState,
  onUsageUpdate,
}) => {
  const [subTab, setSubTab] = useState<AccountingSubTab>('vouchers');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Voucher creation state
  const [vType, setVType] = useState<VoucherType>('Payment');
  const [vDate, setVDate] = useState('2026-12-16');
  const [vParty, setVParty] = useState('');
  const [vNarration, setVNarration] = useState('');
  const [vAmount, setVAmount] = useState('');
  const [debitLedgerId, setDebitLedgerId] = useState(ledgers[8]?.id || ledgers[0]?.id || '');
  const [creditLedgerId, setCreditLedgerId] = useState(ledgers[1]?.id || ledgers[0]?.id || '');
  const [applyGst18, setApplyGst18] = useState(false);
  const [posting, setPosting] = useState(false);

  // New ledger form
  const [showLedgerForm, setShowLedgerForm] = useState(false);
  const [newLedgerName, setNewLedgerName] = useState('');
  const [newLedgerGroup, setNewLedgerGroup] = useState<AccountGroup>('Expenses');

  // Tally XML Gateway state
  const [gatewayUrl, setGatewayUrl] = useState(tallyEndpoint || 'http://localhost:9000');
  const [tallyXmlInput, setTallyXmlInput] = useState('');
  const [syncingTally, setSyncingTally] = useState(false);

  useEffect(() => {
    if (initialVoiceDraft) {
      setSubTab('vouchers');
      setVType(initialVoiceDraft.type);
      setVParty(initialVoiceDraft.partyName);
      setVNarration(initialVoiceDraft.narration);
      setVAmount(String(initialVoiceDraft.amount));
      const cashOrBank = ledgers.find((l) => l.id === 'led-bank' || l.name.includes('Bank'))?.id || ledgers[0]?.id || '';
      const rentOrSales =
        initialVoiceDraft.type === 'Sales'
          ? ledgers.find((l) => l.group === 'Income')?.id || ledgers[0]?.id || ''
          : ledgers.find((l) => l.group === 'Expenses')?.id || ledgers[0]?.id || '';
      if (initialVoiceDraft.type === 'Sales' || initialVoiceDraft.type === 'Receipt') {
        setDebitLedgerId(cashOrBank);
        setCreditLedgerId(rentOrSales);
      } else {
        setDebitLedgerId(rentOrSales);
        setCreditLedgerId(cashOrBank);
      }
      setFeedback({
        type: 'ok',
        text: 'Voice command loaded into Voucher Entry. Review accounts and click Post Voucher.',
      });
      onClearVoiceDraft();
    }
  }, [initialVoiceDraft, ledgers, onClearVoiceDraft]);

  const trial = computeTrialBalance(ledgers, vouchers);
  const pnl = computeProfitAndLoss(ledgers, vouchers);
  const bs = computeBalanceSheet(ledgers, vouchers);
  const gst = computeGstSummary(vouchers);

  const handlePostVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(vAmount);
    if (!numericAmount || numericAmount <= 0) {
      setFeedback({ type: 'err', text: 'Enter a valid positive amount.' });
      return;
    }
    const debitLedger = ledgers.find((l) => l.id === debitLedgerId);
    const creditLedger = ledgers.find((l) => l.id === creditLedgerId);
    if (!debitLedger || !creditLedger || debitLedger.id === creditLedger.id) {
      setFeedback({ type: 'err', text: 'Select two distinct Debit and Credit ledgers.' });
      return;
    }

    setPosting(true);
    setFeedback(null);

    try {
      let entries = [
        { ledgerId: debitLedger.id, ledgerName: debitLedger.name, debit: numericAmount, credit: 0 },
        { ledgerId: creditLedger.id, ledgerName: creditLedger.name, debit: 0, credit: numericAmount },
      ];
      let gstAmount = 0;

      if (applyGst18 && (vType === 'Sales' || vType === 'Purchase')) {
        const halfGst = Number((numericAmount * 0.09).toFixed(2));
        gstAmount = Number((halfGst * 2).toFixed(2));
        const grossTotal = Number((numericAmount + gstAmount).toFixed(2));

        if (vType === 'Sales') {
          const cgst = ledgers.find((l) => l.id === 'led-cgst-out');
          const sgst = ledgers.find((l) => l.id === 'led-sgst-out');
          if (cgst && sgst) {
            entries = [
              { ledgerId: debitLedger.id, ledgerName: debitLedger.name, debit: grossTotal, credit: 0 },
              { ledgerId: creditLedger.id, ledgerName: creditLedger.name, debit: 0, credit: numericAmount },
              { ledgerId: cgst.id, ledgerName: cgst.name, debit: 0, credit: halfGst },
              { ledgerId: sgst.id, ledgerName: sgst.name, debit: 0, credit: halfGst },
            ];
          }
        } else {
          const inputGst = ledgers.find((l) => l.id === 'led-gst-in');
          if (inputGst) {
            entries = [
              { ledgerId: debitLedger.id, ledgerName: debitLedger.name, debit: numericAmount, credit: 0 },
              { ledgerId: inputGst.id, ledgerName: inputGst.name, debit: gstAmount, credit: 0 },
              { ledgerId: creditLedger.id, ledgerName: creditLedger.name, debit: 0, credit: grossTotal },
            ];
          }
        }
      }

      const resp = await fetch('/api/accounting/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: vType,
          date: vDate,
          partyName: vParty || debitLedger.name,
          narration: vNarration || `${vType} entry via SAARA Local Books`,
          gstAmount,
          source: 'SAARA Local',
          entries,
        }),
      });
      const data = (await resp.json()) as { error?: string; usage?: UsageMetrics };
      if (!resp.ok) {
        setFeedback({ type: 'err', text: data.error || 'Could not post voucher.' });
      } else {
        if (data.usage) onUsageUpdate(data.usage);
        await onRefreshState();
        setVAmount('');
        setVNarration('');
        setVParty('');
        setFeedback({ type: 'ok', text: 'Balanced double-entry voucher posted locally.' });
      }
    } finally {
      setPosting(false);
    }
  };

  const handleCreateLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLedgerName.trim()) return;
    const resp = await fetch('/api/accounting/ledgers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newLedgerName.trim(), group: newLedgerGroup, openingBalance: 0 }),
    });
    if (resp.ok) {
      await onRefreshState();
      setNewLedgerName('');
      setShowLedgerForm(false);
      setFeedback({ type: 'ok', text: 'New ledger added to local Chart of Accounts.' });
    }
  };

  const handleDeleteVoucher = async (id: string) => {
    await fetch(`/api/accounting/vouchers/${id}`, { method: 'DELETE' });
    await onRefreshState();
  };

  const handleImportTallyXml = async () => {
    setSyncingTally(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/tally/import-xml', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ xml: tallyXmlInput }),
      });
      const data = (await resp.json()) as {
        importedCount?: number;
        error?: string;
        usage?: UsageMetrics;
      };
      if (!resp.ok) {
        setFeedback({ type: 'err', text: data.error || 'Failed to parse Tally XML.' });
      } else {
        if (data.usage) onUsageUpdate(data.usage);
        await onRefreshState();
        setFeedback({
          type: 'ok',
          text: `Imported ${data.importedCount} voucher(s) from Tally XML into SAARA local books.`,
        });
      }
    } finally {
      setSyncingTally(false);
    }
  };

  const handleLiveTallySync = async () => {
    setSyncingTally(true);
    setFeedback(null);
    try {
      const xmlPayload = generateTallyXmlEnvelope(vouchers.slice(0, 5));
      const resp = await fetch('/api/tally/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: gatewayUrl, xmlPayload }),
      });
      const data = (await resp.json()) as { ok: boolean; message: string; usage?: UsageMetrics };
      if (data.usage) onUsageUpdate(data.usage);
      setFeedback({ type: data.ok ? 'ok' : 'err', text: data.message });
    } finally {
      setSyncingTally(false);
    }
  };

  const exportReportCsv = () => {
    if (subTab === 'trial') {
      const csv = generateCsvExport(
        ['Ledger', 'Group', 'Debit Balance', 'Credit Balance'],
        trial.rows.map((r) => [r.ledger.name, r.ledger.group, r.debitBalance, r.creditBalance])
      );
      downloadTextFile('saara_trial_balance.csv', csv, 'text/csv;charset=utf-8');
    } else if (subTab === 'pnl') {
      const csv = generateCsvExport(
        ['Section', 'Account', 'Amount (INR)'],
        [
          ...pnl.incomeRows.map((r) => ['Income', r.name, r.amount]),
          ...pnl.expenseRows.map((r) => ['Expense', r.name, r.amount]),
          ['Summary', 'Net Profit', pnl.netProfit],
        ]
      );
      downloadTextFile('saara_profit_and_loss.csv', csv, 'text/csv;charset=utf-8');
    } else if (subTab === 'balance') {
      const csv = generateCsvExport(
        ['Side', 'Account', 'Amount (INR)'],
        [
          ...bs.assetRows.map((r) => ['Asset', r.name, r.amount]),
          ...bs.liabilityRows.map((r) => ['Liability/Capital', r.name, r.amount]),
        ]
      );
      downloadTextFile('saara_balance_sheet.csv', csv, 'text/csv;charset=utf-8');
    } else {
      const csv = generateCsvExport(
        ['Date', 'Voucher No', 'Type', 'Party', 'GST', 'Total'],
        vouchers.map((v) => [v.date, v.voucherNumber, v.type, v.partyName, v.gstAmount, v.totalAmount])
      );
      downloadTextFile('saara_vouchers.csv', csv, 'text/csv;charset=utf-8');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Report Tabs */}
      <section className="border border-slate-200 bg-white rounded-xl p-6 space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Free Local Accounting Reports &amp; Tally Integration
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Double-entry ledgers, Trial Balance, P&amp;L, Balance Sheet, GST &amp; Tally XML · Zero AI API fees
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportReportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'saara_tally_vouchers.xml',
                  generateTallyXmlEnvelope(vouchers),
                  'application/xml;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Download Tally XML
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              ['vouchers', 'Vouchers & Entry'],
              ['trial', 'Trial Balance'],
              ['pnl', 'Profit & Loss'],
              ['balance', 'Balance Sheet'],
              ['gst', 'GST Summary'],
              ['tally', 'Tally XML Gateway'],
            ] as Array<[AccountingSubTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 no-print ${
            feedback.type === 'ok'
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sub-Tab 1: Vouchers & Entry */}
      {subTab === 'vouchers' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePostVoucher}
            className="xl:col-span-5 border border-slate-200 bg-white rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">Post Local Voucher</h2>
              <button
                type="button"
                onClick={() => setShowLedgerForm((v) => !v)}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> New Ledger
              </button>
            </div>

            {showLedgerForm && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                <div className="text-xs font-semibold text-slate-800">Add Chart of Accounts Ledger</div>
                <input
                  type="text"
                  value={newLedgerName}
                  onChange={(e) => setNewLedgerName(e.target.value)}
                  placeholder="Ledger Name (e.g., Travel Expense)"
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={newLedgerGroup}
                    onChange={(e) => setNewLedgerGroup(e.target.value as AccountGroup)}
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                  >
                    {(['Assets', 'Liabilities', 'Income', 'Expenses', 'Capital', 'Duties & Taxes'] as AccountGroup[]).map(
                      (g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      )
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={handleCreateLedger}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Voucher Type</label>
                <select
                  value={vType}
                  onChange={(e) => setVType(e.target.value as VoucherType)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {(['Sales', 'Purchase', 'Receipt', 'Payment', 'Journal', 'Contra'] as VoucherType[]).map(
                    (t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={vDate}
                  onChange={(e) => setVDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Debit Account (Dr)
              </label>
              <select
                value={debitLedgerId}
                onChange={(e) => setDebitLedgerId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {ledgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.group})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Credit Account (Cr)
              </label>
              <select
                value={creditLedgerId}
                onChange={(e) => setCreditLedgerId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {ledgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.group})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Taxable / Base Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={vAmount}
                  onChange={(e) => setVAmount(e.target.value)}
                  placeholder="10000"
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Party Name</label>
                <input
                  type="text"
                  value={vParty}
                  onChange={(e) => setVParty(e.target.value)}
                  placeholder="Customer / Vendor"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {(vType === 'Sales' || vType === 'Purchase') && (
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyGst18}
                  onChange={(e) => setApplyGst18(e.target.checked)}
                  className="accent-teal-700"
                />
                <span>Auto-calculate 18% GST (9% CGST + 9% SGST)</span>
              </label>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Narration</label>
              <input
                type="text"
                value={vNarration}
                onChange={(e) => setVNarration(e.target.value)}
                placeholder="Invoice reference or description"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={posting}
              className="w-full py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              {posting ? 'Posting Voucher...' : 'Post Balanced Voucher'}
            </button>
          </form>

          <section className="xl:col-span-7 border border-slate-200 bg-white rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Posted Voucher Register ({vouchers.length})
              </h2>
              <span className="text-xs text-slate-500">Double-Entry Verified</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Voucher</th>
                    <th className="py-2.5 px-4">Party &amp; Narration</th>
                    <th className="py-2.5 px-4 text-right">GST</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vouchers.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {v.date}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-mono font-medium text-slate-900">{v.voucherNumber}</div>
                        <div className="text-slate-500">
                          {v.type} · {v.source}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-800">{v.partyName}</div>
                        <div className="text-slate-500 truncate max-w-[220px]">{v.narration}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatInr(v.gstAmount)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatInr(v.totalAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteVoucher(v.id)}
                          title="Delete voucher"
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Sub-Tab 2: Trial Balance */}
      {subTab === 'trial' && (
        <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Trial Balance</h2>
              <p className="text-xs text-slate-500">
                Status: {trial.isBalanced ? 'Balanced (Debit = Credit)' : 'Mismatch Detected'}
              </p>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
              {formatInr(trial.totalDebit)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-6">Ledger Account</th>
                  <th className="py-2.5 px-4">Group</th>
                  <th className="py-2.5 px-4 text-right">Debit (₹)</th>
                  <th className="py-2.5 px-6 text-right">Credit (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trial.rows.map((r) => (
                  <tr key={r.ledger.id}>
                    <td className="py-2.5 px-6 font-medium text-slate-900">{r.ledger.name}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">{r.ledger.group}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {r.debitBalance > 0 ? formatInr(r.debitBalance) : '—'}
                    </td>
                    <td className="py-2.5 px-6 text-right font-mono tabular-nums text-slate-800">
                      {r.creditBalance > 0 ? formatInr(r.creditBalance) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                <tr>
                  <td className="py-3 px-6" colSpan={2}>
                    Total Trial Balance
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatInr(trial.totalDebit)}
                  </td>
                  <td className="py-3 px-6 text-right font-mono tabular-nums">
                    {formatInr(trial.totalCredit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* Sub-Tab 3: Profit & Loss */}
      {subTab === 'pnl' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-base font-semibold text-slate-900">Income &amp; Revenue</h2>
              <span className="font-mono text-sm font-bold tabular-nums text-teal-700">
                {formatInr(pnl.totalIncome)}
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {pnl.incomeRows.map((row) => (
                <div key={row.id} className="px-6 py-3 flex justify-between text-sm">
                  <span className="text-slate-700">{row.name}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatInr(row.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-base font-semibold text-slate-900">Operating &amp; Purchase Expenses</h2>
              <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                {formatInr(pnl.totalExpenses)}
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {pnl.expenseRows.map((row) => (
                <div key={row.id} className="px-6 py-3 flex justify-between text-sm">
                  <span className="text-slate-700">{row.name}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatInr(row.amount)}
                  </span>
                </div>
              ))}
              <div className="px-6 py-4 bg-slate-50 flex justify-between text-sm font-bold">
                <span className="text-slate-900">
                  {pnl.netProfit >= 0 ? 'Net Profit' : 'Net Loss'}
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    pnl.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatInr(pnl.netProfit)}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Sub-Tab 4: Balance Sheet */}
      {subTab === 'balance' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-base font-semibold text-slate-900">Assets</h2>
              <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                {formatInr(bs.totalAssets)}
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {bs.assetRows.map((row) => (
                <div key={row.id} className="px-6 py-3 flex justify-between text-sm">
                  <span className="text-slate-700">{row.name}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatInr(row.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-base font-semibold text-slate-900">Liabilities &amp; Capital</h2>
              <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                {formatInr(bs.totalLiabilitiesAndEquity)}
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {bs.liabilityRows.map((row) => (
                <div key={row.id} className="px-6 py-3 flex justify-between text-sm">
                  <span className="text-slate-700">{row.name}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatInr(row.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Sub-Tab 5: GST Summary */}
      {subTab === 'gst' && (
        <section className="border border-slate-200 bg-white rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Local GST Summary (GSTR-3B Working Sheet)
            </h2>
            <p className="text-xs text-slate-500">
              Computed locally from posted Sales and Purchase vouchers
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">Outward Taxable Sales</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatInr(gst.outwardTaxable)}
              </div>
            </div>
            <div className="p-4 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">Output GST Liability</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatInr(gst.outputGst)}
              </div>
            </div>
            <div className="p-4 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">Eligible Input Tax Credit</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {formatInr(gst.inputGstCredit)}
              </div>
            </div>
            <div className="p-4 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">Net GST Cash Payable</div>
              <div className="text-lg font-bold font-mono tabular-nums text-teal-800 mt-1">
                {formatInr(gst.netGstPayable)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Sub-Tab 6: Free Tally XML Integration */}
      {subTab === 'tally' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 border border-slate-200 bg-white rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Free TallyPrime / Tally.ERP 9 XML Gateway
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Direct local XML-over-HTTP integration at ₹0.00 SAARA connector fee.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Local Tally XML Gateway Endpoint
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={gatewayUrl}
                  onChange={(e) => setGatewayUrl(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleLiveTallySync}
                  disabled={syncingTally}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingTally ? 'animate-spin' : ''}`} />
                  Test &amp; Push Sync
                </button>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1.5">
              <div className="font-semibold text-slate-900">Vendor License Disclosure</div>
              <p>
                SAARA AI provides the Tally XML connector completely free with zero recurring
                connector charges. Existing third-party TallyPrime / Tally.ERP 9 software licenses
                and any vendor-imposed charges remain applicable to your Tally installation.
              </p>
            </div>
          </section>

          <section className="lg:col-span-6 border border-slate-200 bg-white rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Import Tally XML Vouchers
                </h2>
                <p className="text-xs text-slate-500">
                  Paste Tally XML &lt;ENVELOPE&gt; data to import directly into SAARA books
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setTallyXmlInput(`<ENVELOPE>
  <BODY>
    <IMPORTDATA>
      <REQUESTDATA>
        <TALLYMESSAGE>
          <VOUCHER VCHTYPE="Receipt" ACTION="Create">
            <DATE>20261216</DATE>
            <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
            <VOUCHERNUMBER>TALLY-RCT-009</VOUCHERNUMBER>
            <PARTYLEDGERNAME>Kaveri Retail Distributors</PARTYLEDGERNAME>
            <NARRATION>Imported sample receipt from Tally XML</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>HDFC Current Account</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-15000.00</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Kaveri Retail Distributors</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>15000.00</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`)
                }
                className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                Load Sample XML
              </button>
            </div>

            <textarea
              rows={7}
              value={tallyXmlInput}
              onChange={(e) => setTallyXmlInput(e.target.value)}
              placeholder="<ENVELOPE>...</ENVELOPE>"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
            <button
              type="button"
              onClick={handleImportTallyXml}
              disabled={syncingTally || !tallyXmlInput.trim()}
              className="w-full py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg"
            >
              Parse &amp; Import Tally XML Vouchers
            </button>
          </section>
        </div>
      )}
    </div>
  );
};
