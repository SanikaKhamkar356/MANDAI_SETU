import type {
  AdvisorApiResponse,
  AdvisorChatMessage,
  Language,
} from '../types/mandisetu';

const API_BASE = (import.meta.env.VITE_MARKET_API_BASE_URL || '').replace(/\/$/, '');

export const SUGGESTED_ADVISOR_QUESTIONS: Record<Language, string[]> = {
  en: [
    'What is the current onion modal price in Nashik?',
    'Which available mandi offers better estimated net realization?',
    'Why is the price different between two mandis?',
    'What expenses should I consider before selling?',
  ],
  hi: [
    'नासिक में प्याज़ का वर्तमान मॉडल भाव क्या है?',
    'किस उपलब्ध मंडी में बेहतर अनुमानित शुद्ध आय मिल सकती है?',
    'दो मंडियों के भाव में अंतर क्यों होता है?',
    'फसल बेचने से पहले मुझे किन खर्चों पर ध्यान देना चाहिए?',
  ],
  mr: [
    'नाशिकमध्ये कांद्याचा सध्याचा सरासरी (मॉडल) दर काय आहे?',
    'कोणत्या बाजार समितीत चांगले अंदाजे निव्वळ उत्पन्न मिळू शकते?',
    'दोन बाजार समित्यांमधील दरात फरक का असतो?',
    'पीक विकण्यापूर्वी मी कोणते खर्च लक्षात घ्यावेत?',
  ],
};

export const ADVISOR_UI_LABELS: Record<
  Language,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    send: string;
    thinking: string;
    verifiedFacts: string;
    calculations: string;
    aiSuggestions: string;
    sources: string;
    clearChat: string;
    voiceListen: string;
    voiceStop: string;
    voiceUnsupported: string;
    emptyWelcome: string;
    suggestedHeading: string;
  }
> = {
  en: {
    title: 'AI Market Advisor',
    subtitle: 'Grounded in verified MANDISETU market data · Answers in English, Hindi & Marathi',
    placeholder: 'Ask about mandi prices, net realization, or selling expenses...',
    send: 'Ask Advisor',
    thinking: 'Checking verified market data...',
    verifiedFacts: 'Verified Facts',
    calculations: 'Estimated Calculations',
    aiSuggestions: 'AI Suggestions (Not Guaranteed)',
    sources: 'Data Sources & Dates',
    clearChat: 'Clear Chat',
    voiceListen: 'Voice Input',
    voiceStop: 'Stop Listening',
    voiceUnsupported: 'Voice input not supported in this browser',
    emptyWelcome:
      'Namaste! Ask me about current APMC rates, net realization after transport, or why prices vary across mandis.',
    suggestedHeading: 'Suggested Questions',
  },
  hi: {
    title: 'एआई मंडी सलाहकार',
    subtitle: 'सत्यापित मंडी डेटा पर आधारित · अंग्रेज़ी, हिन्दी और मराठी में उत्तर',
    placeholder: 'मंडी भाव, अनुमानित शुद्ध आय या बिक्री खर्च के बारे में पूछें...',
    send: 'सलाह पूछें',
    thinking: 'सत्यापित मंडी डेटा जांचा जा रहा है...',
    verifiedFacts: 'सत्यापित तथ्य',
    calculations: 'अनुमानित गणना',
    aiSuggestions: 'एआई सुझाव (गारंटी नहीं)',
    sources: 'डेटा स्रोत और दिनांक',
    clearChat: 'चैट साफ़ करें',
    voiceListen: 'बोलकर पूछें',
    voiceStop: 'सुनना बंद करें',
    voiceUnsupported: 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है',
    emptyWelcome:
      'नमस्ते! मुझसे ताज़ा एपीएमसी भाव, किराया घटाकर अनुमानित शुद्ध आय या मंडियों के अंतर के बारे में पूछें।',
    suggestedHeading: 'सुझाए गए प्रश्न',
  },
  mr: {
    title: 'एआय बाजार सल्लागार',
    subtitle: 'पडताळलेल्या बाजार समिती डेटावर आधारित · मराठी, हिंदी व इंग्रजीमध्ये उत्तरे',
    placeholder: 'बाजारभाव, अंदाजे निव्वळ उत्पन्न किंवा विक्री खर्चाबद्दल विचारा...',
    send: 'सल्ला विचारा',
    thinking: 'पडताळलेला बाजार डेटा तपासत आहे...',
    verifiedFacts: 'पडताळलेली तथ्ये',
    calculations: 'अंदाजे हिशेब',
    aiSuggestions: 'एआय सूचना (हमी नाही)',
    sources: 'डेटा स्रोत आणि दिनांक',
    clearChat: 'चॅट साफ करा',
    voiceListen: 'बोलून विचारा',
    voiceStop: 'ऐकणे थांबवा',
    voiceUnsupported: 'या ब्राउझरमध्ये व्हॉइस इनपुट उपलब्ध नाही',
    emptyWelcome:
      'नमस्कार! आजचे बाजारभाव, वाहतूक खर्च वजा करून निव्वळ उत्पन्न किंवा दोन बाजार समित्यांमधील दरातील फरक विचारा.',
    suggestedHeading: 'सुचवलेले प्रश्न',
  },
};

function historyKey(uid?: string): string {
  return `mandisetu_ai_history_v1_${uid || 'guest'}`;
}

export function loadAdvisorHistory(uid?: string): AdvisorChatMessage[] {
  try {
    const raw = window.localStorage.getItem(historyKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AdvisorChatMessage[]) : [];
  } catch {
    return [];
  }
}

export function saveAdvisorHistory(messages: AdvisorChatMessage[], uid?: string): void {
  try {
    window.localStorage.setItem(historyKey(uid), JSON.stringify(messages.slice(-24)));
  } catch {
    // ignore storage errors
  }
}

export async function askAiMarketAdvisor(params: {
  message: string;
  language: Language;
  history: AdvisorChatMessage[];
  context: {
    state?: string;
    commodity?: string;
    quantityQtl?: number;
    originId?: string;
  };
  simulateError?: boolean;
}): Promise<AdvisorApiResponse> {
  const res = await fetch(`${API_BASE}/api/ai-advisor/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      message: params.message,
      language: params.language,
      history: params.history.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      })),
      context: params.context,
      simulateError: params.simulateError,
    }),
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.message || `AI Advisor returned HTTP ${res.status}`);
  }

  return body as AdvisorApiResponse;
}
