import React, { useState } from 'react';
import {
  ArrowRight,
  Mic,
  MicOff,
  Play,
  Volume2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { UsageMetrics, VoiceLanguage } from '../types/saara';
import {
  parseVoiceCommand,
  VOICE_LANGUAGE_PROFILES,
  type VoiceIntentResult,
} from '../utils/voiceCommands';

interface VoiceStudioWorkspaceProps {
  language: VoiceLanguage;
  onLanguageChange: (lang: VoiceLanguage) => Promise<void>;
  onDraftVoucher: (draft: NonNullable<VoiceIntentResult['voucherDraft']>) => void;
  onUsageUpdate: (usage: UsageMetrics) => void;
}

export const VoiceStudioWorkspace: React.FC<VoiceStudioWorkspaceProps> = ({
  language,
  onLanguageChange,
  onDraftVoucher,
  onUsageUpdate,
}) => {
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [intentResult, setIntentResult] = useState<VoiceIntentResult | null>(null);
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [speechRate, setSpeechRate] = useState(1);

  const profile = VOICE_LANGUAGE_PROFILES[language];

  const speakText = (text: string, lang: VoiceLanguage = language) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setStatusMessage('SpeechSynthesis is not supported in this browser environment.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = speechRate;
    window.speechSynthesis.speak(utterance);
  };

  const processTranscript = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscript(clean);
    const parsed = parseVoiceCommand(clean, language);
    setIntentResult(parsed);

    try {
      const logResp = await fetch('/api/voice/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minutes: 0.25 }),
      });
      const logData = (await logResp.json()) as { usage?: UsageMetrics };
      if (logData.usage) onUsageUpdate(logData.usage);
    } catch {
      // ignore usage log failure
    }

    if (parsed.action === 'ask_assistant') {
      try {
        const resp = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: clean, language }),
        });
        const data = (await resp.json()) as { reply?: string; usage?: UsageMetrics };
        if (data.usage) onUsageUpdate(data.usage);
        setAiReply(data.reply || parsed.spokenReply);
        speakText(data.reply || parsed.spokenReply, language);
      } catch {
        setAiReply(parsed.spokenReply);
      }
    } else {
      setAiReply(parsed.spokenReply);
      speakText(parsed.spokenReply, language);
    }
  };

  const toggleLiveMic = () => {
    if (listening) {
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev: { error?: string }) => void;
        onend: () => void;
        start: () => void;
      };
    };

    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setStatusMessage(
        'Live browser microphone speech recognition requires Chrome/Edge or local Vosk/Whisper.cpp. Use the multilingual phrase runner or type below to test voice automation.'
      );
      return;
    }

    try {
      const rec = new RecognitionCtor();
      rec.lang = language;
      rec.interimResults = false;
      setListening(true);
      setStatusMessage(`Listening in ${profile.label} (${profile.nativeName})...`);

      rec.onresult = (event) => {
        const spoken = event.results[0]?.[0]?.transcript || '';
        setStatusMessage(`Captured: "${spoken}"`);
        processTranscript(spoken);
      };
      rec.onerror = (ev) => {
        setListening(false);
        setStatusMessage(
          `Microphone capture stopped (${ev.error || 'unavailable'}). You can test any phrase manually below.`
        );
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      setStatusMessage('Unable to start browser microphone. Use manual test input below.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Language Selector */}
      <section className="border border-slate-200 bg-white rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Free Offline Multilingual Voice Studio
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            English, Hindi (हिन्दी), and Kannada (ಕನ್ನಡ) · Zero paid Voice AI API usage
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-center">
          {(Object.keys(VOICE_LANGUAGE_PROFILES) as VoiceLanguage[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onLanguageChange(code)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                language === code
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {VOICE_LANGUAGE_PROFILES[code].nativeName} ({code})
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Live Capture & Command Runner */}
        <section className="lg:col-span-7 border border-slate-200 bg-white rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Voice-to-Action &amp; TTS Playback
              </h2>
              <p className="text-xs text-slate-500">
                Speak or test a phrase to draft accounting vouchers or query SAARA AI
              </p>
            </div>
            <button
              type="button"
              onClick={toggleLiveMic}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                listening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-teal-700 text-white hover:bg-teal-800'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening ? 'Stop Listening' : `Start ${profile.nativeName} Mic`}
            </button>
          </div>

          {statusMessage && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Spoken / Input Transcript ({profile.label})
            </label>
            <textarea
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={`Enter or speak a business command in ${profile.nativeName}...`}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span>TTS Speed</span>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.1}
                  value={speechRate}
                  onChange={(e) => setSpeechRate(Number(e.target.value))}
                  className="accent-teal-700"
                />
                <span className="font-mono tabular-nums">{speechRate.toFixed(1)}x</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => speakText(transcript || profile.samplePhrases[0].text)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Speak Text
                </button>
                <button
                  type="button"
                  onClick={() => processTranscript(transcript)}
                  disabled={!transcript.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  Execute Command
                </button>
              </div>
            </div>
          </div>

          {/* Sample Phrases */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-xs font-medium text-slate-600">
              One-Click Sample Phrases ({profile.nativeName})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {profile.samplePhrases.map((sample) => (
                <button
                  key={sample.title}
                  type="button"
                  onClick={() => processTranscript(sample.text)}
                  className="p-3 text-left border border-slate-200 hover:border-teal-600 rounded-lg bg-slate-50/50 hover:bg-white transition-colors"
                >
                  <div className="text-xs font-semibold text-slate-900">{sample.title}</div>
                  <div className="text-xs text-slate-600 mt-1 line-clamp-2">{sample.text}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Output & Voucher Action */}
          {intentResult && (
            <div className="p-4 border border-slate-200 bg-slate-50 rounded-xl space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                  <CheckCircle2 className="w-4 h-4 text-teal-700" />
                  <span>
                    Detected Intent:{' '}
                    {intentResult.action === 'create_voucher'
                      ? 'Accounting Voucher Draft'
                      : 'Business Assistant Query'}
                  </span>
                </div>
                <span className="text-xs font-mono text-slate-500">Cost: ₹0.00</span>
              </div>

              {aiReply && <p className="text-sm text-slate-800 whitespace-pre-wrap">{aiReply}</p>}

              {intentResult.voucherDraft && (
                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-700 font-mono tabular-nums">
                    {intentResult.voucherDraft.type} · ₹
                    {intentResult.voucherDraft.amount.toLocaleString('en-IN')} ·{' '}
                    {intentResult.voucherDraft.partyName}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDraftVoucher(intentResult.voucherDraft!)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
                  >
                    Open in Accounting Hub <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: Offline Voice Stack Specification */}
        <aside className="lg:col-span-5 border border-slate-200 bg-white rounded-xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Free Local Speech Architecture
            </h2>
            <p className="text-xs text-slate-500">
              Recommended open-source offline ASR &amp; TTS models
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 border border-slate-200 rounded-lg space-y-1">
              <div className="font-semibold text-slate-900">Active Language Pack: {profile.label}</div>
              <div className="text-slate-600">Offline ASR: {profile.voskModel}</div>
              <div className="text-slate-600">Offline TTS: {profile.piperVoice}</div>
              <div className="font-mono text-teal-700 pt-1">API Fee: ₹0.00 (Apache 2.0 / MIT)</div>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg px-3.5">
              <div className="py-3">
                <div className="font-semibold text-slate-900">1. Browser Local Speech (Instant)</div>
                <p className="text-slate-600 mt-0.5">
                  Uses native OS speech recognition &amp; synthesis for en-IN, hi-IN, and kn-IN with
                  zero installation.
                </p>
              </div>
              <div className="py-3">
                <div className="font-semibold text-slate-900">2. Vosk + Piper Desktop Mode</div>
                <p className="text-slate-600 mt-0.5">
                  100% air-gapped offline speech recognition and neural voice synthesis running locally
                  on CPU.
                </p>
              </div>
              <div className="py-3">
                <div className="font-semibold text-slate-900">3. Whisper.cpp Multilingual</div>
                <p className="text-slate-600 mt-0.5">
                  Supports English, Hindi, and Kannada transcription via local GGUF/GGML weights with
                  zero cloud uploads.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
