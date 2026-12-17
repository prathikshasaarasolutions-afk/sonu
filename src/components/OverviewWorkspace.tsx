import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  FileSpreadsheet,
  Mic,
  Plug,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { SaaraWorkspaceState, WorkspaceTab } from '../types/saara';
import {
  computeBalanceSheet,
  computeGstSummary,
  computeProfitAndLoss,
  formatInr,
} from '../utils/accountingEngine';

interface OverviewWorkspaceProps {
  state: SaaraWorkspaceState;
  onNavigate: (tab: WorkspaceTab) => void;
}

export const OverviewWorkspace: React.FC<OverviewWorkspaceProps> = ({ state, onNavigate }) => {
  const pnl = computeProfitAndLoss(state.ledgers, state.vouchers);
  const bs = computeBalanceSheet(state.ledgers, state.vouchers);
  const gst = computeGstSummary(state.vouchers);

  const cashAndBank = bs.assetRows
    .filter((a) => a.name.toLowerCase().includes('cash') || a.name.toLowerCase().includes('bank'))
    .reduce((sum, a) => sum + a.amount, 0);

  const maxChartVal = Math.max(pnl.totalIncome, pnl.totalExpenses, cashAndBank, 1);

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className="border border-slate-200 bg-white rounded-xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-teal-700 tracking-wide">
              100% Free Universal AI Business Assistant · Zero Subscriptions · Local-First
            </p>
            <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              SAARA AI — Your Intelligent Business Partner
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Run private open-weight AI models via Ollama or llama.cpp, speak offline in English,
              Hindi, and Kannada, index local PDFs, generate double-entry accounting reports, and sync
              with Tally XML at zero SAARA software cost.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Terminal className="w-4 h-4" />
              Open Local AI
            </button>
            <button
              type="button"
              onClick={() => onNavigate('accounting')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Calculator className="w-4 h-4" />
              Accounting &amp; Tally
            </button>
          </div>
        </div>
      </section>

      {/* Primary KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="border border-slate-200 bg-white rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Net Profit (Local Books)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatInr(pnl.netProfit)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Revenue {formatInr(pnl.totalIncome)} · Expenses {formatInr(pnl.totalExpenses)}
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Cash &amp; Bank Liquidity</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatInr(cashAndBank)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {state.vouchers.length} posted vouchers · {state.ledgers.length} active ledgers
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Net GST Payable</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatInr(gst.netGstPayable)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Output {formatInr(gst.outputGst)} · Input ITC {formatInr(gst.inputGstCredit)}
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Total SAARA AI Spend</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-700">
            {formatInr(state.usage.localCostInr + state.usage.onlineCostInr)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {state.usage.localAiQueries} AI queries · {state.usage.pdfPagesIndexed} PDF pages indexed
          </div>
        </div>
      </section>

      {/* Split Workspace: Financial Snapshot + Module Directory */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Financial Flow Snapshot */}
        <div className="lg:col-span-5 border border-slate-200 bg-white rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Local Financial Position</h2>
                <p className="text-xs text-slate-500">Computed locally with zero cloud AI fees</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('accounting')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Full Reports <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {[
                { label: 'Total Income', amount: pnl.totalIncome, barColor: 'bg-teal-600' },
                { label: 'Total Expenses', amount: pnl.totalExpenses, barColor: 'bg-slate-600' },
                { label: 'Cash & Bank', amount: cashAndBank, barColor: 'bg-emerald-600' },
                { label: 'Total Assets', amount: bs.totalAssets, barColor: 'bg-slate-900' },
              ].map((item) => {
                const widthPct = Math.min(100, Math.max(4, Math.round((item.amount / maxChartVal) * 100)));
                return (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{item.label}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatInr(item.amount)}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${item.barColor}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Balance Sheet Status</span>
            <span className="font-medium text-emerald-700">
              {bs.isBalanced ? 'Balanced (Assets = Liabilities + Equity)' : 'Review Entries'}
            </span>
          </div>
        </div>

        {/* Core Free Modules Matrix */}
        <div className="lg:col-span-7 border border-slate-200 bg-white rounded-xl p-6">
          <div className="pb-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Universal Free Capabilities</h2>
              <p className="text-xs text-slate-500">Every module works locally without paid subscriptions</p>
            </div>
            <span className="text-xs font-medium text-slate-500">Contact: 872203366/55/77</span>
          </div>

          <div className="divide-y divide-slate-100 mt-2">
            {[
              {
                tab: 'assistant' as WorkspaceTab,
                icon: Terminal,
                title: 'Local AI Engine (Ollama / llama.cpp / Built-in)',
                meta: `Active: ${state.aiConfig.engineMode} · ₹0.00 per query`,
                action: 'Launch Chat',
              },
              {
                tab: 'voice' as WorkspaceTab,
                icon: Mic,
                title: 'Offline Multilingual Voice (English, Hindi, Kannada)',
                meta: 'Voice-to-Voucher & Speech Playback · No paid voice API',
                action: 'Open Studio',
              },
              {
                tab: 'knowledge' as WorkspaceTab,
                icon: BookOpen,
                title: 'Local PDF Reading & Knowledge Index',
                meta: `${state.documents.length} indexed files · ${state.usage.pdfPagesIndexed} pages`,
                action: 'Manage Docs',
              },
              {
                tab: 'accounting' as WorkspaceTab,
                icon: FileSpreadsheet,
                title: 'Accounting Reports & Tally XML Gateway',
                meta: 'Trial Balance, P&L, Balance Sheet, GSTR Summary, Tally XML',
                action: 'Open Books',
              },
              {
                tab: 'connectors' as WorkspaceTab,
                icon: Plug,
                title: 'Reusable Open Software Connectors',
                meta: `${state.connectors.filter((c) => c.enabled).length} active connectors · Zero marketplace fee`,
                action: 'Configure',
              },
              {
                tab: 'cost' as WorkspaceTab,
                icon: ShieldCheck,
                title: 'Cost Transparency & Free Desktop Installers',
                meta: 'Windows, macOS/Linux & Docker setup scripts + Full Docs',
                action: 'Audit Cost',
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.tab}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{row.title}</div>
                      <div className="text-xs text-slate-500">{row.meta}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(row.tab)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    {row.action}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Vouchers Table */}
      <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Local Accounting Vouchers</h2>
            <p className="text-xs text-slate-500">Persisted locally in JSON ledger storage</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('accounting')}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
          >
            Add or Export Vouchers
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Voucher No.</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Party</th>
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.vouchers.slice(0, 5).map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600">{v.date}</td>
                  <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900">{v.voucherNumber}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-700">{v.type}</td>
                  <td className="py-2.5 px-4 text-slate-800">{v.partyName}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-500">{v.source}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatInr(v.totalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
