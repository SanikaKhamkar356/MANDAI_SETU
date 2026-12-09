import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Calculator,
  CheckCircle2,
  FlaskConical,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Radio,
  Send,
  Sparkles,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Badge, Card } from '../components/ui/Primitives';
import { useApp } from '../context/AppContext';
import { MAHARASHTRA_ORIGINS } from '../data/maharashtraLocations';
import {
  ADVISOR_UI_LABELS,
  SUGGESTED_ADVISOR_QUESTIONS,
  askAiMarketAdvisor,
  loadAdvisorHistory,
  saveAdvisorHistory,
} from '../services/aiAdvisorService';
import type { AdvisorChatMessage } from '../types/mandisetu';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  startVoiceRecognition,
  stopSpeaking,
  type BrowserSpeechRecognition,
} from '../utils/speechHelper';

export function AiAdvisorScreen({
  initialPrompt,
  onConsumeInitialPrompt,
}: {
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}) {
  const { t, language, setLanguage, profile, pushToast } = useApp();
  const labels = ADVISOR_UI_LABELS[language];
  const suggestions = SUGGESTED_ADVISOR_QUESTIONS[language];

  const [messages, setMessages] = useState<AdvisorChatMessage[]>(() =>
    loadAdvisorHistory(profile.uid)
  );
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  // Context grounding parameters
  const [commodity, setCommodity] = useState('Onion');
  const [quantityQtl, setQuantityQtl] = useState(25);
  const [originId, setOriginId] = useState('niphad');

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const consumedPromptRef = useRef<string | null>(null);

  const speechSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    return () => {
      stopSpeaking();
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    setMessages(loadAdvisorHistory(profile.uid));
  }, [profile.uid]);

  useEffect(() => {
    saveAdvisorHistory(messages, profile.uid);
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, profile.uid]);

  const sendQuestion = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (trimmed.length < 2) {
        setErrorMsg('Please enter at least 2 characters.');
        return;
      }
      if (trimmed.length > 600) {
        setErrorMsg('Question must be under 600 characters.');
        return;
      }

      setErrorMsg(null);
      setInputText('');

      const userMsg: AdvisorChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
        language,
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setSending(true);

      try {
        const res = await askAiMarketAdvisor({
          message: trimmed,
          language,
          history: nextHistory,
          context: {
            state: 'Maharashtra',
            commodity,
            quantityQtl,
            originId,
          },
        });

        const assistantMsg: AdvisorChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply.summary,
          timestamp: new Date().toISOString(),
          language,
          structured: res.reply,
          meta: res.meta,
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to reach AI Market Advisor.'
        );
      } finally {
        setSending(false);
      }
    },
    [commodity, language, messages, originId, quantityQtl]
  );

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim() && consumedPromptRef.current !== initialPrompt) {
      consumedPromptRef.current = initialPrompt;
      const prompt = initialPrompt;
      onConsumeInitialPrompt?.();
      sendQuestion(prompt);
    }
  }, [initialPrompt, onConsumeInitialPrompt, sendQuestion]);

  const toggleVoiceInput = (forcedLang?: 'mr' | 'hi' | 'en') => {
    const activeLang = forcedLang || language;
    if (forcedLang && forcedLang !== language) {
      setLanguage(forcedLang);
    }

    if (!speechSupported) {
      pushToast(t.voice.voiceUnsupported, undefined, 'warning');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = startVoiceRecognition({
      language: activeLang,
      onResult: (spoken) => {
        setInputText((prev) => (prev ? `${prev} ${spoken}` : spoken));
      },
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
    if (rec) {
      recognitionRef.current = rec;
      setListening(true);
    }
  };

  const handleToggleSpeak = (msg: AdvisorChatMessage) => {
    if (speakingMsgId === msg.id) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }

    if (!ttsSupported) {
      pushToast(t.voice.ttsUnsupported, undefined, 'warning');
      return;
    }

    const fullSpeechText = [
      msg.structured?.summary || msg.text,
      ...(msg.structured?.verifiedFacts || []),
      ...(msg.structured?.calculations || []),
      ...(msg.structured?.aiSuggestions || []),
    ].join('. ');

    speakText({
      text: fullSpeechText,
      language: msg.language || language,
      onStart: () => setSpeakingMsgId(msg.id),
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null),
    });
  };

  const handleClearHistory = () => {
    setMessages([]);
    saveAdvisorHistory([], profile.uid);
    setErrorMsg(null);
    pushToast('Chat History Cleared', undefined, 'info');
  };

  return (
    <div className="space-y-4 animate-fade-up max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24] flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-700" />
              <span>{labels.title}</span>
            </h1>
            <Badge tone="forest">GEMINI + VERIFIED DATA</Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">{labels.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => toggleVoiceInput('mr')}
            className={`min-h-[48px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs transition ${
              listening && language === 'mr'
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-amber-400 hover:bg-amber-300 text-[#0B3B24]'
            }`}
          >
            {listening && language === 'mr' ? (
              <MicOff className="h-4 w-4 shrink-0" />
            ) : (
              <Mic className="h-4 w-4 shrink-0" />
            )}
            <span>{t.voice.marathiQuickBtn}</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{labels.clearChat}</span>
            </button>
          )}
        </div>
      </div>

      {/* Grounding Context Bar */}
      <Card padding="p-3.5" className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
            Focus Crop Context
          </label>
          <select
            value={commodity}
            onChange={(e) => setCommodity(e.target.value)}
            className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
          >
            {['Onion', 'Tomato', 'Potato', 'Soybean', 'Cotton', 'Wheat', 'Tur (Arhar)', 'Gram (Chana)'].map(
              (c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              )
            )}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
            Origin Taluka
          </label>
          <select
            value={originId}
            onChange={(e) => setOriginId(e.target.value)}
            className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
          >
            {MAHARASHTRA_ORIGINS.filter((o) => o.lat !== null).map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-[#5A7264] mb-1">
            Lot Quantity (Qtl)
          </label>
          <input
            type="number"
            min={1}
            max={500}
            value={quantityQtl}
            onChange={(e) => setQuantityQtl(Math.max(1, Number(e.target.value) || 1))}
            className="w-full min-h-[38px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-extrabold"
          />
        </div>
      </Card>

      {/* Suggested Questions */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5A7264]">
          {labels.suggestedHeading}
        </div>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => sendQuestion(q)}
              className="text-left min-h-[36px] px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-[#D8D2C2] text-xs font-semibold text-[#0B3B24] transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Conversation Thread */}
      <Card padding="p-4" className="space-y-4 min-h-[280px] max-h-[55vh] overflow-y-auto">
        {messages.length === 0 ? (
          <div className="py-10 text-center space-y-2.5">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
              <Bot className="h-6 w-6" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#354E40] max-w-md mx-auto">
              {labels.emptyWelcome}
            </p>
          </div>
        ) : (
          messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-[#0B3B24] text-white px-4 py-2.5 text-xs sm:text-sm font-medium space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] text-emerald-200 font-bold">
                    <User className="h-3 w-3" />
                    <span>{profile.name.split(' ')[0]}</span>
                  </div>
                  <p>{msg.text}</p>
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex justify-start">
                <div className="w-full max-w-3xl rounded-2xl rounded-tl-sm bg-[#FAF9F5] border border-[#E3DEC9] p-4 space-y-3">
                  {/* Meta Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={msg.meta?.advisorMode === 'gemini_live' ? 'forest' : 'neutral'}>
                        <Bot className="h-3 w-3" />
                        {msg.meta?.advisorMode === 'gemini_live'
                          ? 'Gemini AI · Grounded'
                          : 'Data-Grounded Advisor'}
                      </Badge>
                      <Badge tone={msg.meta?.isLiveMarketData ? 'emerald' : 'demo'}>
                        {msg.meta?.isLiveMarketData ? (
                          <>
                            <Radio className="h-3 w-3" /> LIVE AGMARKNET
                          </>
                        ) : (
                          <>
                            <FlaskConical className="h-3 w-3" /> DEMO FALLBACK
                          </>
                        )}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSpeak(msg)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer transition ${
                          speakingMsgId === msg.id
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-[#0B3B24] border-[#CFC9B8] hover:bg-emerald-50'
                        }`}
                      >
                        {speakingMsgId === msg.id ? (
                          <>
                            <VolumeX className="h-3.5 w-3.5" />
                            <span>{t.voice.stopAudio}</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                            <span>{t.voice.listenAi}</span>
                          </>
                        )}
                      </button>
                      <span className="text-[10px] font-semibold text-[#5A7264]">
                        {new Date(msg.timestamp).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {msg.meta?.providerNote && (
                    <p className="text-[10px] font-semibold text-[#5A7264]">
                      {msg.meta.providerNote}
                    </p>
                  )}

                  {/* Summary */}
                  <p className="text-xs sm:text-sm font-semibold text-[#11241A] leading-relaxed">
                    {msg.structured?.summary || msg.text}
                  </p>

                  {/* 1. Verified Facts */}
                  {msg.structured && msg.structured.verifiedFacts.length > 0 && (
                    <div className="rounded-xl bg-white border border-[#E2DDD0] p-3 space-y-1.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B3B24] flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                        <span>{labels.verifiedFacts}</span>
                      </div>
                      <ul className="space-y-1 text-xs text-[#354E40] list-disc pl-4">
                        {msg.structured.verifiedFacts.map((fact) => (
                          <li key={fact}>{fact}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 2. Estimated Calculations */}
                  {msg.structured && msg.structured.calculations.length > 0 && (
                    <div className="rounded-xl bg-amber-50/75 border border-amber-200 p-3 space-y-1.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                        <Calculator className="h-3.5 w-3.5 text-amber-700" />
                        <span>{labels.calculations}</span>
                      </div>
                      <ul className="space-y-1 text-xs text-amber-950 list-disc pl-4">
                        {msg.structured.calculations.map((calc) => (
                          <li key={calc}>{calc}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 3. AI Suggestions */}
                  {msg.structured && msg.structured.aiSuggestions.length > 0 && (
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                        <Lightbulb className="h-3.5 w-3.5 text-emerald-700" />
                        <span>{labels.aiSuggestions}</span>
                      </div>
                      <ul className="space-y-1 text-xs text-emerald-950 list-disc pl-4">
                        {msg.structured.aiSuggestions.map((sug) => (
                          <li key={sug}>{sug}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 4. Citations */}
                  {msg.structured && msg.structured.citations.length > 0 && (
                    <div className="pt-1 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-[#5A7264]">
                        {labels.sources}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.structured.citations.map((c, idx) => (
                          <span
                            key={`${c.market}-${idx}`}
                            className="text-[10px] font-semibold bg-[#EFECE4] text-[#354E40] px-2 py-0.5 rounded-md"
                          >
                            {c.market} · {c.commodity} · {c.date} ({c.isLive ? 'Live' : 'Demo'})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          )
        )}

        {sending && (
          <div className="flex items-center gap-2 text-xs font-bold text-[#0B3B24] py-2">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
            <span>{labels.thinking}</span>
          </div>
        )}
        <div ref={bottomRef} />
      </Card>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="underline font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {listening && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-950 flex items-center gap-2">
          <Mic className="h-4 w-4 text-rose-600 animate-pulse" />
          <span>{t.voice.listening} ({language.toUpperCase()})</span>
        </div>
      )}

      {!speechSupported && (
        <div className="rounded-xl bg-[#FAF9F5] border border-[#E2DDD0] px-3.5 py-2 text-xs text-[#4A6355]">
          {t.voice.voiceUnsupported}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(inputText);
        }}
        className="flex flex-wrap sm:flex-nowrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => toggleVoiceInput()}
          title={speechSupported ? (listening ? labels.voiceStop : labels.voiceListen) : t.voice.voiceUnsupported}
          aria-label={listening ? labels.voiceStop : labels.voiceListen}
          className={`min-h-[52px] px-3.5 rounded-2xl border flex items-center justify-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer ${
            listening
              ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
              : speechSupported
                ? 'bg-emerald-50 border-emerald-300 text-[#0B3B24] hover:bg-emerald-100'
                : 'bg-[#EFECE4] border-[#DCD6C8] text-[#83968B]'
          }`}
        >
          {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          <span>{listening ? labels.voiceStop : t.voice.askByVoice}</span>
        </button>

        <input
          type="text"
          maxLength={600}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={labels.placeholder}
          className="flex-1 min-h-[52px] px-4 rounded-2xl border border-[#CFC9B8] bg-white text-sm font-semibold text-[#11241A] focus:outline-none focus:border-[#0B3B24]"
        />

        <button
          type="submit"
          disabled={sending || !inputText.trim()}
          className="min-h-[52px] px-4 sm:px-5 rounded-2xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span>{labels.send}</span>
        </button>
      </form>
    </div>
  );
}
