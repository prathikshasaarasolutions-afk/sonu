import React, { useState } from 'react';
import {
  AlertCircle,
  BookText,
  CheckCircle2,
  Download,
  Lock,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { OnlineServicePolicy, UsageMetrics } from '../types/saara';
import { formatInr } from '../utils/accountingEngine';
import {
  DOCKER_COMPOSE_YAML,
  downloadTextFile,
  UNIX_INSTALLER_SH,
  WINDOWS_INSTALLER_PS1,
} from '../utils/installers';

interface CostInstallerWorkspaceProps {
  usage: UsageMetrics;
  onlineServices: OnlineServicePolicy[];
  onRefreshState: () => Promise<void>;
}

export const CostInstallerWorkspace: React.FC<CostInstallerWorkspaceProps> = ({
  usage,
  onlineServices,
  onRefreshState,
}) => {
  const [policyError, setPolicyError] = useState<string | null>(null);
  const [kwhPrice, setKwhPrice] = useState(8);
  const [dailyHours, setDailyHours] = useState(4);
  const [activeDocSection, setActiveDocSection] = useState<'quickstart' | 'tally' | 'voice' | 'cost'>(
    'quickstart'
  );

  // Optional local workstation electricity estimate (~65W laptop inference)
  const monthlyElectricityInr = Number((((65 / 1000) * dailyHours * 26) * kwhPrice).toFixed(2));

  const toggleOnlineService = async (svc: OnlineServicePolicy) => {
    setPolicyError(null);
    const nextEnabled = !svc.enabled;
    const resp = await fetch('/api/cost/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceId: svc.id,
        enabled: nextEnabled,
        userConfirmedPaid: false,
      }),
    });
    const data = (await resp.json()) as { error?: string };
    if (!resp.ok) {
      setPolicyError(data.error || 'Paid services cannot be activated automatically.');
      return;
    }
    await onRefreshState();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="border border-slate-200 bg-white rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Transparent Cost Management, Free Installers &amp; Documentation
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Default configuration uses 100% local and free resources · Zero hidden charges
          </p>
        </div>
        <div className="text-xs text-slate-600 font-medium">
          Support Contact: <span className="font-mono text-slate-900">872203366/55/77</span>
        </div>
      </section>

      {/* Live Cost Breakdown Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="border border-slate-200 bg-white rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Local AI Usage Cost</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-700">
            {formatInr(usage.localCostInr)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {usage.localAiQueries} queries · {usage.localTokensProcessed.toLocaleString('en-IN')} tokens
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">Online Service Charges</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatInr(usage.onlineCostInr)}
          </div>
          <div className="text-xs text-slate-500">
            {onlineServices.filter((s) => s.enabled && s.requiresPayment).length} paid online service(s) active
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">PDF, Voice &amp; Tally Spend</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-700">₹0.00</div>
          <div className="text-xs text-slate-500 tabular-nums">
            {usage.pdfPagesIndexed} PDF pages · {usage.voiceMinutesProcessed} voice min ·{' '}
            {usage.tallyXmlSyncCount} Tally syncs
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-5 space-y-1">
          <div className="text-xs font-medium text-slate-500">SAARA Subscription Fee</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">₹0.00 / mo</div>
          <div className="text-xs text-slate-500">No monthly or yearly lock-in</div>
        </div>
      </section>

      {policyError && (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Zero-Charge Guard Active: </span>
            {policyError}
          </div>
        </div>
      )}

      {/* Online Services Policy + External Licenses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 border border-slate-200 bg-white rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Online Features &amp; Paid Service Guardrails
            </h2>
            <p className="text-xs text-slate-500">
              Free open-source online options are off by default; paid third-party services are blocked from auto-activation
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {onlineServices.map((svc) => (
              <div key={svc.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <span>{svc.name}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {svc.providerType} · Free Alternative: {svc.freeAlternative}
                  </div>
                  <p className="text-xs text-slate-600">{svc.description}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-xs tabular-nums text-slate-700">
                    {svc.requiresPayment ? `${formatInr(svc.estimatedMonthlyInr)}/mo` : '₹0.00'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleOnlineService(svc)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      svc.enabled
                        ? 'bg-teal-700 text-white'
                        : svc.requiresPayment
                          ? 'bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-900'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {svc.enabled ? 'Enabled' : svc.requiresPayment ? 'Blocked (Paid)' : 'Enable Opt-In'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* External License & Optional Infrastructure Estimator */}
        <aside className="lg:col-span-5 space-y-6">
          <section className="border border-slate-200 bg-white rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <h2>External Software License Requirements</h2>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex justify-between gap-2">
                <span className="font-medium text-slate-800">SAARA AI Core Platform</span>
                <span className="text-teal-700 font-semibold">Free Forever</span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="font-medium text-slate-800">Ollama / llama.cpp / PDF.js / Vosk</span>
                <span className="text-slate-600">MIT / Apache 2.0 (₹0)</span>
              </div>
              <div className="py-2.5 space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="font-medium text-slate-800">TallyPrime / Tally.ERP 9</span>
                  <span className="text-slate-600">Third-party vendor license</span>
                </div>
                <p className="text-slate-500">
                  SAARA AI Tally XML integration is free; your existing Tally software license remains governed by Tally Solutions.
                </p>
              </div>
            </div>
          </section>

          <section className="border border-slate-200 bg-white rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Optional Local Infrastructure Cost Estimator
              </h2>
              <p className="text-xs text-slate-500">
                Estimate electricity for running local AI on your own laptop (~65W average)
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">Electricity Rate (₹/kWh)</label>
                <input
                  type="number"
                  min={0}
                  value={kwhPrice}
                  onChange={(e) => setKwhPrice(Number(e.target.value || 0))}
                  className="w-full px-3 py-1.5 font-mono border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">AI Hours / Day</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value || 1))}
                  className="w-full px-3 py-1.5 font-mono border border-slate-200 rounded-md"
                />
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
              <span className="text-slate-700">Estimated Monthly Local Power</span>
              <span className="font-mono font-bold tabular-nums text-slate-900">
                {formatInr(monthlyElectricityInr)} / mo
              </span>
            </div>
          </section>
        </aside>
      </div>

      {/* Free Desktop Installer Downloads */}
      <section className="border border-slate-200 bg-white rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Free Desktop Installer &amp; Offline Bundles
            </h2>
            <p className="text-xs text-slate-500">
              Includes local AI engine setup (Ollama), free open-weight model pull, connectors, and updates
            </p>
          </div>
          <span className="text-xs font-mono text-teal-700">Installer Fee: ₹0.00</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Terminal className="w-4 h-4 text-teal-700" />
                <span>Windows Desktop Installer</span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5">
                PowerShell script installing Ollama, pulling llama3.2:3b, and launching SAARA AI locally on Windows 10/11.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadTextFile('install-saara-windows.ps1', WINDOWS_INSTALLER_PS1)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              Download .ps1 Installer
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Terminal className="w-4 h-4 text-teal-700" />
                <span>macOS &amp; Linux Installer</span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5">
                Shell installer setting up Ollama local inference, open-weight model weights, and local SAARA runtime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadTextFile('install-saara-unix.sh', UNIX_INSTALLER_SH)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              Download .sh Installer
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Terminal className="w-4 h-4 text-teal-700" />
                <span>Self-Hosted Docker Stack</span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5">
                Complete docker-compose.yml pairing Ollama + SAARA AI with persistent local accounting volumes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadTextFile('docker-compose.yml', DOCKER_COMPOSE_YAML)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              Download docker-compose.yml
            </button>
          </div>
        </div>
      </section>

      {/* Free Documentation Center */}
      <section className="border border-slate-200 bg-white rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <BookText className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">SAARA AI Free User Documentation</h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['quickstart', 'Local AI Setup'],
                ['tally', 'Tally XML Guide'],
                ['voice', 'Offline Voice'],
                ['cost', 'Free Guarantee'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveDocSection(id)}
                className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                  activeDocSection === id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="text-sm text-slate-700 leading-relaxed space-y-2">
          {activeDocSection === 'quickstart' && (
            <>
              <p className="font-semibold text-slate-900">Running Ollama or llama.cpp Locally</p>
              <p>
                1. Install Ollama from the downloaded desktop installer above and run{' '}
                <code className="px-1.5 py-0.5 bg-slate-100 rounded font-mono text-xs">
                  ollama pull llama3.2:3b
                </code>{' '}
                (or <code className="px-1.5 py-0.5 bg-slate-100 rounded font-mono text-xs">qwen2.5:7b</code>).
              </p>
              <p>
                2. In SAARA AI Local Assistant, choose <strong>ollama</strong> (port 11434) or{' '}
                <strong>llama.cpp</strong> (port 8080) and click Test Local Engine Connection. If
                neither is running, SAARA Built-in Local Engine continues working immediately with zero
                errors.
              </p>
            </>
          )}
          {activeDocSection === 'tally' && (
            <>
              <p className="font-semibold text-slate-900">Connecting TallyPrime / Tally.ERP 9</p>
              <p>
                1. Open TallyPrime → F1 (Help) → Settings → Connectivity → Client/Server configuration
                and enable XML/ODBC Server on port <strong>9000</strong>.
              </p>
              <p>
                2. In SAARA Accounting &amp; Tally Hub, click <strong>Download Tally XML</strong> to
                export balanced vouchers, or paste Tally XML exports into the importer to bring ledgers
                and vouchers into SAARA AI with zero connector fees.
              </p>
            </>
          )}
          {activeDocSection === 'voice' && (
            <>
              <p className="font-semibold text-slate-900">
                English, Hindi (हिन्दी), and Kannada (ಕನ್ನಡ) Offline Voice
              </p>
              <p>
                Use the Voice Studio to dictate expenses, receipts, or sales in English, Hindi, or
                Kannada. Spoken entries parse directly into balanced accounting voucher drafts. For
                fully air-gapped desktops, pair with free Apache/MIT Vosk, Whisper.cpp, and Piper TTS
                models listed in the Voice Studio.
              </p>
            </>
          )}
          {activeDocSection === 'cost' && (
            <>
              <p className="font-semibold text-slate-900">100% Free &amp; No Hidden Charges Charter</p>
              <p>
                SAARA AI never locks features behind monthly or yearly subscriptions, never requires a
                paid API key, and never activates paid cloud services automatically. For deployment help
                or business onboarding, contact SAARA AI support at{' '}
                <strong className="font-mono">872203366/55/77</strong>.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
