import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Cpu,
  LayoutDashboard,
  Menu,
  Mic,
  Plug,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AiConfig,
  SaaraWorkspaceState,
  UsageMetrics,
  VoiceLanguage,
  WorkspaceTab,
} from './types/saara';
import { OverviewWorkspace } from './components/OverviewWorkspace';
import { AssistantWorkspace } from './components/AssistantWorkspace';
import { VoiceStudioWorkspace } from './components/VoiceStudioWorkspace';
import { KnowledgeWorkspace } from './components/KnowledgeWorkspace';
import { AccountingTallyWorkspace } from './components/AccountingTallyWorkspace';
import { ConnectorsWorkspace } from './components/ConnectorsWorkspace';
import { CostInstallerWorkspace } from './components/CostInstallerWorkspace';
import type { VoiceIntentResult } from './utils/voiceCommands';

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'assistant', label: 'Local AI Assistant', icon: Cpu },
  { id: 'voice', label: 'Voice Studio (EN/HI/KN)', icon: Mic },
  { id: 'knowledge', label: 'PDF Knowledge', icon: BookOpen },
  { id: 'accounting', label: 'Accounting & Tally', icon: Calculator },
  { id: 'connectors', label: 'Free Connectors', icon: Plug },
  { id: 'cost', label: 'Cost & Installer', icon: ShieldCheck },
];

export default function App() {
  const [state, setState] = useState<SaaraWorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [voiceVoucherDraft, setVoiceVoucherDraft] = useState<
    NonNullable<VoiceIntentResult['voucherDraft']> | null
  >(null);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    try {
      const resp = await fetch('/api/state');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as SaaraWorkspaceState;
      setState(data);
      setError(null);
    } catch {
      setError('Unable to load local SAARA AI workspace state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const handleUpdateAiConfig = async (next: AiConfig) => {
    const resp = await fetch('/api/ai/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    if (resp.ok) {
      const saved = (await resp.json()) as AiConfig;
      setState((prev) => (prev ? { ...prev, aiConfig: saved } : prev));
    }
  };

  const handleUsageUpdate = (usage: UsageMetrics) => {
    setState((prev) => (prev ? { ...prev, usage } : prev));
  };

  const handleLanguageChange = async (lang: VoiceLanguage) => {
    if (!state) return;
    await handleUpdateAiConfig({ ...state.aiConfig, preferredLanguage: lang });
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const tallyConnector = state?.connectors.find((c) => c.id === 'conn-tally-xml');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-slate-200 bg-white rounded-xl p-6 space-y-3">
          <div className="text-base font-bold text-slate-900">SAARA AI</div>
          <div className="text-xs text-slate-500">Loading local workspace, ledgers, and AI engines...</div>
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full w-1/2 bg-teal-700 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !state) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-slate-200 bg-white rounded-xl p-6 space-y-4">
          <div className="text-base font-bold text-slate-900">SAARA AI Workspace Unavailable</div>
          <p className="text-xs text-slate-600">{error || 'Local data store did not respond.'}</p>
          <button
            type="button"
            onClick={loadState}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
          >
            Retry Local Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 bg-white no-print">
        <div className="px-6 py-5 border-b border-slate-200">
          <div className="text-lg font-bold tracking-tight text-slate-900">SAARA AI</div>
          <div className="text-xs text-slate-500 mt-0.5">Your Intelligent Business Partner</div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-lg transition-colors text-left whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <span>License Fee</span>
            <span className="font-mono font-semibold text-teal-700">₹0.00 Free</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Support</span>
            <span className="font-mono text-slate-800">872203366/55/77</span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-full bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-base font-bold text-slate-900">SAARA AI</div>
                <div className="text-xs text-slate-500">Your Intelligent Business Partner</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-lg text-left ${
                      active
                        ? 'bg-teal-50 text-teal-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left + 1-2 single-line primary actions on right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-8 shrink-0 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-semibold text-slate-900 whitespace-nowrap">SAARA AI</span>
              <span className="text-slate-400" aria-hidden="true">/</span>
              <span className="text-slate-600 truncate">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('cost')}
              className="hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              Spend: ₹{(state.usage.localCostInr + state.usage.onlineCostInr).toFixed(2)}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assistant')}
              className="inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Ask Local AI
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewWorkspace state={state} onNavigate={(tab) => setActiveTab(tab)} />
          )}

          {activeTab === 'assistant' && (
            <AssistantWorkspace
              aiConfig={state.aiConfig}
              initialPrompt={pendingAiPrompt}
              onClearInitialPrompt={() => setPendingAiPrompt(null)}
              onUpdateConfig={handleUpdateAiConfig}
              onUsageUpdate={handleUsageUpdate}
              onRefreshState={loadState}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenKnowledge={() => setActiveTab('knowledge')}
            />
          )}

          {activeTab === 'voice' && (
            <VoiceStudioWorkspace
              language={state.aiConfig.preferredLanguage}
              onLanguageChange={handleLanguageChange}
              onUsageUpdate={handleUsageUpdate}
              onDraftVoucher={(draft) => {
                setVoiceVoucherDraft(draft);
                setActiveTab('accounting');
              }}
            />
          )}

          {activeTab === 'knowledge' && (
            <KnowledgeWorkspace
              documents={state.documents}
              onDocumentsChanged={loadState}
              onUsageUpdate={handleUsageUpdate}
              onAskAboutDoc={(prompt) => {
                setPendingAiPrompt(prompt);
                setActiveTab('assistant');
              }}
            />
          )}

          {activeTab === 'accounting' && (
            <AccountingTallyWorkspace
              ledgers={state.ledgers}
              vouchers={state.vouchers}
              tallyEndpoint={tallyConnector?.endpoint || 'http://localhost:9000'}
              initialVoiceDraft={voiceVoucherDraft}
              onClearVoiceDraft={() => setVoiceVoucherDraft(null)}
              onRefreshState={loadState}
              onUsageUpdate={handleUsageUpdate}
            />
          )}

          {activeTab === 'connectors' && (
            <ConnectorsWorkspace
              connectors={state.connectors}
              onRefreshState={loadState}
            />
          )}

          {activeTab === 'cost' && (
            <CostInstallerWorkspace
              usage={state.usage}
              onlineServices={state.onlineServices}
              onRefreshState={loadState}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 lg:px-8 py-4 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
          <span>
            SAARA AI — Your Intelligent Business Partner · 100% Free Local-First Business Software
          </span>
          <span>Contact: 872203366/55/77</span>
        </footer>
      </div>
    </div>
  );
}
