import type { VoiceLanguage } from '../types/saara';

export interface VoiceIntentResult {
  action: 'create_voucher' | 'query_accounting' | 'search_knowledge' | 'ask_assistant';
  voucherDraft?: {
    type: 'Payment' | 'Receipt' | 'Sales' | 'Purchase';
    amount: number;
    partyName: string;
    narration: string;
  };
  queryText: string;
  spokenReply: string;
}

export const VOICE_LANGUAGE_PROFILES: Record<
  VoiceLanguage,
  {
    label: string;
    nativeName: string;
    voskModel: string;
    piperVoice: string;
    samplePhrases: Array<{ title: string; text: string }>;
  }
> = {
  'en-IN': {
    label: 'English (India)',
    nativeName: 'English',
    voskModel: 'vosk-model-small-en-in-0.4 (36 MB · Apache 2.0)',
    piperVoice: 'en_US-lessac-medium.onnx (63 MB · MIT)',
    samplePhrases: [
      { title: 'Draft Payment Voucher', text: 'Record payment of 4500 for office rent' },
      { title: 'Ask Profit & GST', text: 'Show current profit and net GST payable' },
      { title: 'Search PDF Manual', text: 'How do I enable Tally XML on port 9000' },
    ],
  },
  'hi-IN': {
    label: 'Hindi (India)',
    nativeName: 'हिन्दी',
    voskModel: 'vosk-model-small-hi-0.22 (42 MB · Apache 2.0)',
    piperVoice: 'hi_IN-rohan-medium.onnx (61 MB · MIT)',
    samplePhrases: [
      { title: 'वाउचर दर्ज करें', text: 'किराया 4500 रुपये भुगतान दर्ज करें' },
      { title: 'लाभ और जीएसटी पूछें', text: 'वर्तमान बिक्री लाभ और जीएसटी बताएं' },
      { title: 'टैली गाइड खोजें', text: 'टैली एक्सएमएल पोर्ट 9000 कैसे चालू करें' },
    ],
  },
  'kn-IN': {
    label: 'Kannada (India)',
    nativeName: 'ಕನ್ನಡ',
    voskModel: 'whisper.cpp ggml-small + Indic-ASR local (Free Open Weights)',
    piperVoice: 'Local Web Speech / Indic-TTS offline profile',
    samplePhrases: [
      { title: 'ಖರ್ಚು ದಾಖಲಿಸಿ', text: 'ಕಚೇರಿ ಬಾಡಿಗೆ 4500 ರೂಪಾಯಿ ಪಾವತಿ ದಾಖಲಿಸಿ' },
      { title: 'ಲಾಭ ಮತ್ತು ಜಿಎಸ್‌ಟಿ ಕೇಳಿ', text: 'ಪ್ರಸ್ತುತ ವ್ಯಾಪಾರ ಲಾಭ ಮತ್ತು ಜಿಎಸ್‌ಟಿ ತೋರಿಸಿ' },
      { title: 'ದಾಖಲೆ ಹುಡುಕಿ', text: 'ಟ್ಯಾಲಿ ಎಕ್ಸ್‌ಎಂಎಲ್ ಪೋರ್ಟ್ 9000 ಸೆಟಪ್ ತೋರಿಸಿ' },
    ],
  },
};

export function parseVoiceCommand(transcript: string, language: VoiceLanguage): VoiceIntentResult {
  const clean = transcript.trim();
  const lower = clean.toLowerCase();

  const numberMatch = clean.match(/(\d[\d,]*)/);
  const amount = numberMatch ? Number(numberMatch[1].replace(/,/g, '')) : 0;

  const isPayment =
    /record payment|paid|expense|rent|salary|भुगतान|किराया|खर्च|ಪಾವತಿ|ಬಾಡಿಗೆ|ಖರ್ಚು/.test(lower);
  const isReceipt = /receipt|received|collection|प्राप्त|रसीद|ಸ್ವೀಕೃತಿ|ಬಂದಿದೆ/.test(lower);
  const isSales = /sales|sold|invoice|बिक्री|ಮಾರಾಟ/.test(lower);

  if (amount > 0 && (isPayment || isReceipt || isSales)) {
    const voucherType = isSales ? 'Sales' : isReceipt ? 'Receipt' : 'Payment';
    const narration = clean;
    const replyMap: Record<VoiceLanguage, string> = {
      'en-IN': `Prepared a ${voucherType} voucher draft for INR ${amount.toLocaleString('en-IN')}. Review and post it in the Accounting Hub.`,
      'hi-IN': `${amount.toLocaleString('en-IN')} रुपये का ${voucherType} वाउचर ड्राफ्ट तैयार है। कृपया अकाउंटिंग हब में पोस्ट करें।`,
      'kn-IN': `${amount.toLocaleString('en-IN')} ರೂಪಾಯಿಗಳ ${voucherType} ವೋಚರ್ ಡ್ರಾಫ್ಟ್ ಸಿದ್ಧವಾಗಿದೆ. ಅಕೌಂಟಿಂಗ್ ಹಬ್‌ನಲ್ಲಿ ದೃಢೀಕರಿಸಿ.`,
    };
    return {
      action: 'create_voucher',
      voucherDraft: {
        type: voucherType,
        amount,
        partyName: voucherType === 'Payment' ? 'Cash / Expense Vendor' : 'Walk-in Customer',
        narration,
      },
      queryText: clean,
      spokenReply: replyMap[language],
    };
  }

  return {
    action: 'ask_assistant',
    queryText: clean,
    spokenReply:
      language === 'hi-IN'
        ? 'सारा स्थानीय एआई से उत्तर प्राप्त किया जा रहा है।'
        : language === 'kn-IN'
          ? 'ಸಾರಾ ಸ್ಥಳೀಯ ಎಐ ಉತ್ತರವನ್ನು ಸಿದ್ಧಪಡಿಸುತ್ತಿದೆ.'
          : 'Querying SAARA local assistant at zero cost.',
  };
}
