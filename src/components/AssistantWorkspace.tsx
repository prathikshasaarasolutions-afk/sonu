import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Mic,
  RefreshCw,
  Send,
  Volume2,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import type {
  AiConfig,
  ChatMessage,
  LocalEngineMode,
  UsageMetrics,
  VoiceLanguage,
  WorkspaceTab,
} from '../types/saara';
import { VOICE_LANGUAGE_PROFILES } from '../utils/voiceCommands';

interface AssistantWorkspaceProps {
  aiConfig: AiConfig;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onUpdateConfig: (next: AiConfig) => Promise<void>;
  onUsageUpdate: (usage: UsageMetrics) => void;
  onRefreshState: () => Promise<void>;
  onNavigate: (tab: WorkspaceTab) => void;
  onOpenKnowledge: () => void;
}

const QUICK_PROMPTS = [
  'Test and sync all software connectors',
  'Record payment 4500 for office rent',
  'Calculate 18% GST on 50000',
  'Draft a payment reminder preview',
];

export const AssistantWorkspace: React.FC<AssistantWorkspaceProps> = ({
  aiConfig,
  initialPrompt,
  onClearInitialPrompt,
  onUpdateConfig,
  onUsageUpdate,
  onRefreshState,
  onNavigate,
  onOpenKnowledge,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content:
        'Welcome to SAARA AI — Your Intelligent Business Partner. I run locally at ₹0.00 per query using the SAARA Built-in Engine, Ollama, or llama.cpp, grounded in your local PDF knowledge base and accounting books.',
      timestamp: new Date().toLocaleTimeString(),
      engineLabel:
        aiConfig.engineMode === 'built-in'
          ? 'SAARA Built-in Local Engine'
          : `${aiConfig.engineMode} Local`,
      costInr: 0,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [testingEngine, setTestingEngine] = useState(false);
  const [engineTestResult, setEngineTestResult] = useState<{
    ok: boolean;
    message: string;
    models: string[];
  } | null>(null);
  const [listening, setListening] = useState(false);
  const [draftConfig, setDraftConfig] = useState<AiConfig>(aiConfig);

  useEffect(() => {
    if (initialPrompt) {
      setInput(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  const handleSaveConfig = async (updated: AiConfig) => {
    setDraftConfig(updated);
    await onUpdateConfig(updated);
  };

  const handleTestConnection = async () => {
    if (draftConfig.engineMode === 'built-in') {
      setEngineTestResult({
        ok: true,
        message: 'SAARA Built-in Local Engine is active and ready at ₹0.00 cost.',
        models: ['saara-local-business-v1'],
      });
      return;
    }
    setTestingEngine(true);
    try {
      const url =
        draftConfig.engineMode === 'ollama' ? draftConfig.ollamaUrl : draftConfig.llamaCppUrl;
      const resp = await fetch('/api/ai/test-engine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engineMode: draftConfig.engineMode, url }),
      });
      const data = (await resp.json()) as { ok: boolean; message: string; models: string[] };
      setEngineTestResult(data);
      if (data.ok && data.models.length > 0 && draftConfig.engineMode === 'ollama') {
        await handleSaveConfig({ ...draftConfig, ollamaModel: data.models[0] });
      }
    } catch {
      setEngineTestResult({
        ok: false,
        message: 'Could not reach local backend test endpoint.',
        models: [],
      });
    } finally {
      setTestingEngine(false);
    }
  };

  const sendPrompt = async (textToSend?: string) => {
    const prompt = (textToSend ?? input).trim();
    if (!prompt || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: new Date().toLocaleTimeString(),
      engineLabel: 'Local User Input',
      costInr: 0,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setSending(true);

    try {
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome-msg')
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          language: draftConfig.preferredLanguage,
          history: historyPayload,
        }),
      });
      const data = (await resp.json()) as {
        reply?: string;
        engineLabel?: string;
        costInr?: number;
        citations?: ChatMessage['citations'];
        usage?: UsageMetrics;
        executedCommands?: string[];
        stateChanged?: boolean;
        navigateTab?: WorkspaceTab;
        error?: string;
      };

      if (data.usage) {
        onUsageUpdate(data.usage);
      }
      if (data.stateChanged) {
        await onRefreshState();
      }
      if (data.navigateTab) {
        onNavigate(data.navigateTab);
      }

      const commandSummary =
        data.executedCommands && data.executedCommands.length > 0
          ? `${data.engineLabel || 'SAARA Universal Command'} · ${data.executedCommands.join(', ')}`
          : data.engineLabel || 'SAARA Local Engine';

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply || data.error || 'No response generated.',
        timestamp: new Date().toLocaleTimeString(),
        engineLabel: commandSummary,
        costInr: data.costInr ?? 0,
        citations: data.citations,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'Unable to reach local SAARA server. Verify the local Node server is running.',
          timestamp: new Date().toLocaleTimeString(),
          engineLabel: 'Local Error Notice',
          costInr: 0,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const speakMessage = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = draftConfig.preferredLanguage;
    window.speechSynthesis.speak(utterance);
  };

  const startVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setEngineTestResult({
        ok: false,
        message: 'Browser speech recognition unavailable here. Use Voice Studio sample phrases or Chrome/Edge.',
        models: [],
      });
      return;
    }
    const recognition = new RecognitionCtor();
    recognition.lang = draftConfig.preferredLanguage;
    recognition.interimResults = false;
    setListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Local Engine Configuration */}
      <aside className="xl:col-span-4 border border-slate-200 bg-white rounded-xl p-5 space-y-5">
        <div className="pb-3 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Free Local AI Engine</h2>
          <p className="text-xs text-slate-500">
            Open-weight local inference · Zero paid cloud API keys
          </p>
        </div>

        {/* Engine Mode Segmented Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">Inference Runtime</label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['built-in', 'ollama', 'llama.cpp'] as LocalEngineMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleSaveConfig({ ...draftConfig, engineMode: mode })}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  draftConfig.engineMode === mode
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'built-in' ? 'SAARA Local' : mode}
              </button>
            ))}
          </div>
        </div>

        {draftConfig.engineMode === 'ollama' && (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ollama Local Endpoint
              </label>
              <input
                type="url"
                value={draftConfig.ollamaUrl}
                onChange={(e) => setDraftConfig({ ...draftConfig, ollamaUrl: e.target.value })}
                onBlur={() => handleSaveConfig(draftConfig)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Open-Weight Model
              </label>
              <input
                type="text"
                value={draftConfig.ollamaModel}
                onChange={(e) => setDraftConfig({ ...draftConfig, ollamaModel: e.target.value })}
                onBlur={() => handleSaveConfig(draftConfig)}
                placeholder="llama3.2:3b, qwen2.5:7b, mistral"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        )}

        {draftConfig.engineMode === 'llama.cpp' && (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                llama.cpp Server URL
              </label>
              <input
                type="url"
                value={draftConfig.llamaCppUrl}
                onChange={(e) => setDraftConfig({ ...draftConfig, llamaCppUrl: e.target.value })}
                onBlur={() => handleSaveConfig(draftConfig)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                GGUF Model Identifier
              </label>
              <input
                type="text"
                value={draftConfig.llamaCppModel}
                onChange={(e) => setDraftConfig({ ...draftConfig, llamaCppModel: e.target.value })}
                onBlur={() => handleSaveConfig(draftConfig)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        )}

        {draftConfig.engineMode === 'built-in' && (
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1.5">
            <div className="font-semibold text-slate-900">Built-in Local Business Engine</div>
            <p>
              Runs deterministically on your local SAARA server with BM25 document retrieval and
              real-time double-entry ledger inspection. Switch to Ollama or llama.cpp anytime for
              generative open-weight models.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleTestConnection}
          disabled={testingEngine}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testingEngine ? 'animate-spin' : ''}`} />
          {testingEngine ? 'Checking Local Engine...' : 'Test Local Engine Connection'}
        </button>

        {engineTestResult && (
          <div
            className={`p-3 rounded-lg border text-xs space-y-1 ${
              engineTestResult.ok
                ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                : 'bg-amber-50/70 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {engineTestResult.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              )}
              <span>{engineTestResult.ok ? 'Engine Verified' : 'Fallback Active'}</span>
            </div>
            <p>{engineTestResult.message}</p>
            {engineTestResult.models.length > 0 && (
              <div className="pt-1 font-mono text-[11px] text-slate-700">
                Models: {engineTestResult.models.join(', ')}
              </div>
            )}
          </div>
        )}

        {/* Grounding & Voice Language */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Voice &amp; Assistant Language
            </label>
            <select
              value={draftConfig.preferredLanguage}
              onChange={(e) =>
                handleSaveConfig({
                  ...draftConfig,
                  preferredLanguage: e.target.value as VoiceLanguage,
                })
              }
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-600"
            >
              {Object.entries(VOICE_LANGUAGE_PROFILES).map(([code, info]) => (
                <option key={code} value={code}>
                  {info.label} — {info.nativeName}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
            <span>Ground with Local PDF Knowledge</span>
            <input
              type="checkbox"
              checked={draftConfig.groundWithKnowledge}
              onChange={(e) =>
                handleSaveConfig({ ...draftConfig, groundWithKnowledge: e.target.checked })
              }
              className="accent-teal-700"
            />
          </label>

          <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
            <span>Ground with Live Accounting Books</span>
            <input
              type="checkbox"
              checked={draftConfig.groundWithAccounting}
              onChange={(e) =>
                handleSaveConfig({ ...draftConfig, groundWithAccounting: e.target.checked })
              }
              className="accent-teal-700"
            />
          </label>
        </div>
      </aside>

      {/* Right: Conversation Pane */}
      <section className="xl:col-span-8 border border-slate-200 bg-white rounded-xl flex flex-col min-h-[640px]">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-teal-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">SAARA Universal Assistant</h2>
              <p className="text-xs text-slate-500">
                Engine: {draftConfig.engineMode} · Usage Cost: ₹0.00
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenKnowledge}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Manage PDFs
          </button>
        </div>

        {/* Prompt Starters */}
        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/70 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendPrompt(q)}
              className="px-3 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-md transition-colors text-left"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[480px]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {msg.content}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600">
                      Local Document Citations
                    </div>
                    {msg.citations.map((cit, idx) => (
                      <div key={`${cit.docId}-${idx}`} className="text-xs text-slate-600">
                        <span className="font-medium text-slate-800">
                          {cit.docTitle} (Page {cit.pageNumber})
                        </span>{' '}
                        — {cit.snippet.slice(0, 140)}...
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500">
                <span>{msg.engineLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{msg.timestamp}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">₹{msg.costInr.toFixed(2)}</span>
                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => speakMessage(msg.content)}
                    className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800 font-medium"
                  >
                    <Volume2 className="w-3 h-3" /> Read Aloud
                  </button>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="text-xs text-slate-500">Processing locally at ₹0.00 cost...</div>
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt();
          }}
          className="p-4 border-t border-slate-200 flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={startVoiceInput}
            title="Voice input"
            className={`p-2.5 rounded-lg border transition-colors shrink-0 ${
              listening
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about accounts, GST, PDFs, Tally XML, or business operations..."
            className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </section>
    </div>
  );
};
