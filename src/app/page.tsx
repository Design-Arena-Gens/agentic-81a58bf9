"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AgentContext,
  CallConfig,
  CallStage,
  DetectedIntent,
  generateAgentReply,
  initialAgentGreeting,
  summarizeConversation,
} from "@/lib/agent";

type CallStatus = "idle" | "running" | "ended";

interface Message {
  id: string;
  role: "agent" | "caller";
  content: string;
  timestamp: number;
  stage: CallStage;
  intent?: DetectedIntent;
  cue?: string;
}

const defaultConfig: CallConfig = {
  agentName: "Ayaan",
  brand: "Zyra Connect",
  product: "smart dialer assistant",
  objective: "teams close qualified leads faster with AI-guided conversations",
  persona: "empathetic revenue enablement specialist",
  language: "roman-urdu",
  tone: "friendly",
  closingOffer: "Rs. 5,000 onboarding credit",
};

const stageLabels: Record<CallStage, string> = {
  intro: "Warm Intro",
  discovery: "Discovery",
  pitch: "Value Pitch",
  objection: "Objection Handling",
  close: "Closing",
  followup: "Follow-up",
};

const stageDescriptions: Record<CallStage, string> = {
  intro: "Agent establishes rapport and frames the value of the call.",
  discovery: "Agent uncovers current workflow and pains.",
  pitch: "Agent maps product benefits to the caller's needs.",
  objection: "Agent resolves blockers or hesitations.",
  close: "Agent drives toward commitment or next steps.",
  followup: "Agent confirms wrap-up and shares next actions.",
};

const stageOrder: CallStage[] = ["intro", "discovery", "pitch", "objection", "close", "followup"];

const stageAccent: Record<CallStage, string> = {
  intro: "from-sky-400/20 to-sky-500/10 border-sky-500/30",
  discovery: "from-emerald-400/20 to-emerald-500/10 border-emerald-500/30",
  pitch: "from-indigo-400/20 to-indigo-500/10 border-indigo-500/30",
  objection: "from-amber-400/20 to-amber-500/10 border-amber-500/30",
  close: "from-fuchsia-400/20 to-fuchsia-500/10 border-fuchsia-500/30",
  followup: "from-rose-400/20 to-rose-500/10 border-rose-500/30",
};

const intentBadges: Record<DetectedIntent, { label: string; className: string }> = {
  greeting: { label: "Greeting", className: "bg-sky-500/10 text-sky-600" },
  positive: { label: "Positive", className: "bg-emerald-500/10 text-emerald-600" },
  curious: { label: "Curious", className: "bg-indigo-500/10 text-indigo-600" },
  price: { label: "Price", className: "bg-amber-500/10 text-amber-600" },
  schedule: { label: "Schedule", className: "bg-purple-500/10 text-purple-600" },
  notInterested: { label: "Pushback", className: "bg-rose-500/10 text-rose-600" },
  alreadySolved: { label: "Existing Solution", className: "bg-orange-500/10 text-orange-600" },
  angry: { label: "Escalation", className: "bg-red-500/10 text-red-600" },
  negative: { label: "Negative", className: "bg-red-500/10 text-red-600" },
  goodbye: { label: "Wrap Up", className: "bg-slate-500/10 text-slate-600" },
  unknown: { label: "Neutral", className: "bg-zinc-500/10 text-zinc-600" },
};

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 8)}`;
}

function millisToClock(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function formatStageProgress(stage: CallStage) {
  const currentIndex = stageOrder.indexOf(stage);
  return Math.round(((currentIndex + 1) / stageOrder.length) * 100);
}

function getCallerSuggestions(stage: CallStage, intent: DetectedIntent, config: CallConfig) {
  if (stage === "intro") {
    return [
      "Ji, aap bataiye kaise help kar sakte hain?",
      "Hello! Main sun raha hun.",
      "Aap k product ke baare mein thoda detail dein.",
    ];
  }

  if (stage === "discovery") {
    return [
      `Hum abhi traditional CRM use kar rahe hain, major issue automation ka hai.`,
      `Sab se bada masla ye hai ke follow-up track karna mushkil ho jata hai.`,
      `Analytics weak hain, is liye pata nahi chalta ke team kahan stuck hai.`,
    ];
  }

  if (stage === "pitch") {
    return [
      `Agar automation improve ho jaye to kitna time save ho sakta hai?`,
      `Kya aap ke paas koi example hai jahan ${config.product} ne similar team ko help kiya ho?`,
      `Integration Salesforce ke saath possible hai?`,
    ];
  }

  if (stage === "objection") {
    if (intent === "price") {
      return [
        "Budget tight hai, kis tarah ka flexible plan mil sakta hai?",
        "Pricing breakdown bhej dein taake team ko share kar sakun.",
        "Agar ROI justify ho jaye to convince karna asaan hoga.",
      ];
    }
    if (intent === "schedule") {
      return [
        "Chaliye next week demo set kar lete hain.",
        "Timeline tight hai, thoda sa time de dein decide karne ke liye.",
        "Mujhe pehle team se align karna hoga.",
      ];
    }
  }

  if (stage === "close") {
    return [
      "Theek hai, onboarding slots share kar dein.",
      "Please summary aur offer email kar dein.",
      "WhatsApp number bhej dein taake direct connect kar saken.",
    ];
  }

  return [
    "Shukriya, main recap ka intezar karun ga.",
    "Koi additional resource bhejna chahein to share kijiye.",
    "Follow-up ke liye best timeline bata dein.",
  ];
}

export default function Home() {
  const [config, setConfig] = useState<CallConfig>(defaultConfig);
  const [status, setStatus] = useState<CallStatus>("idle");
  const [stage, setStage] = useState<CallStage>("intro");
  const [messages, setMessages] = useState<Message[]>([]);
  const [callerInput, setCallerInput] = useState("");
  const [lastIntent, setLastIntent] = useState<DetectedIntent>("unknown");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [summary, setSummary] = useState<
    | (ReturnType<typeof summarizeConversation> & {
        stage: CallStage;
      })
    | null
  >(null);

  useEffect(() => {
    if (status !== "running" || !startedAt) return;
    const interval = setInterval(() => {
      setElapsed(Date.now() - startedAt);
    }, 1000);
    return () => clearInterval(interval);
  }, [status, startedAt]);

  const objectionCount = useMemo(
    () => messages.filter((message) => message.stage === "objection").length,
    [messages],
  );

  const speak = (text: string) => {
    if (typeof window === "undefined" || !voiceEnabled || !text.trim()) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = config.language === "roman-urdu" ? "ur-PK" : "en-US";
    utterance.rate = config.language === "roman-urdu" ? 1.05 : 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const startCall = () => {
    const opening: Message = {
      id: createId(),
      role: "agent",
      content: initialAgentGreeting(config),
      timestamp: Date.now(),
      stage: "intro",
    };
    setMessages([opening]);
    setStage("intro");
    setStatus("running");
    setLastIntent("greeting");
    setCallerInput("");
    setStartedAt(Date.now());
    setElapsed(0);
    setSummary(null);
    speak(opening.content);
  };

  const endCall = () => {
    setStatus("ended");
    setStartedAt(null);
    const condensed = summarizeConversation(
      messages.map((message) => ({ role: message.role, content: message.content })),
      config,
      stage,
    );
    setSummary({ ...condensed, stage });
  };

  const resetCall = () => {
    setStatus("idle");
    setMessages([]);
    setStage("intro");
    setCallerInput("");
    setLastIntent("unknown");
    setSummary(null);
    setStartedAt(null);
    setElapsed(0);
  };

  const sendCallerMessage = () => {
    if (status !== "running") return;
    const trimmed = callerInput.trim();
    if (!trimmed) return;

    const callerMessage: Message = {
      id: createId(),
      role: "caller",
      content: trimmed,
      timestamp: Date.now(),
      stage,
    };

    const updatedConversation = [...messages, callerMessage];

    const agentContext: AgentContext = {
      stage,
      turns: updatedConversation.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      objectionCount,
      config,
    };

    const agentDecision = generateAgentReply(agentContext, trimmed);
    const agentMessage: Message = {
      id: createId(),
      role: "agent",
      content: agentDecision.reply,
      timestamp: Date.now(),
      stage: agentDecision.nextStage,
      intent: agentDecision.intent,
      cue: agentDecision.summaryCue,
    };

    setMessages([...updatedConversation, agentMessage]);
    setStage(agentDecision.nextStage);
    setLastIntent(agentDecision.intent);
    setCallerInput("");
    speak(agentDecision.reply);
  };

  const suggestions = useMemo(
    () => getCallerSuggestions(stage, lastIntent, config),
    [stage, lastIntent, config],
  );

  const progressValue = formatStageProgress(stage);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-50">
      <div className="mx-auto max-w-7xl px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 rounded-3xl bg-slate-900/70 p-8 backdrop-blur">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.4em] text-slate-400">
                Agentic Calling Studio
              </p>
              <h1 className="text-3xl font-semibold sm:text-4xl">
                Build, rehearse, and deploy AI-powered calling scripts
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
                {status === "running" ? "Session Live" : status === "ended" ? "Call Finished" : "Ready"}
              </div>
              <div className="rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-300">
                {millisToClock(elapsed)}
              </div>
            </div>
          </div>
          <p className="max-w-3xl text-sm text-slate-300 sm:text-base">
            Configure your virtual caller assistant, practice objection handling, and capture structured call
            summaries. Voices are synthesized on-device so you can safely iterate before taking conversations
            live.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[360px,1fr]">
          <section className="space-y-6 rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-2xl shadow-slate-950/30">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">Agent Blueprint</h2>
              <p className="text-sm text-slate-400">Craft persona, tone, and offer for the AI caller.</p>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs uppercase text-slate-400">Agent Name</label>
                <input
                  className="mt-1 w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm text-slate-100 outline-none ring-emerald-500/40 focus:border-emerald-400 focus:ring-2"
                  value={config.agentName}
                  onChange={(event) => setConfig({ ...config, agentName: event.target.value })}
                />
              </div>
              <div>
                <label className="text-xs uppercase text-slate-400">Brand</label>
                <input
                  className="mt-1 w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm text-slate-100 outline-none ring-indigo-500/30 focus:border-indigo-400 focus:ring-2"
                  value={config.brand}
                  onChange={(event) => setConfig({ ...config, brand: event.target.value })}
                />
              </div>
              <div>
                <label className="text-xs uppercase text-slate-400">Offering</label>
                <input
                  className="mt-1 w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm text-slate-100 outline-none ring-sky-500/30 focus:border-sky-400 focus:ring-2"
                  value={config.product}
                  onChange={(event) => setConfig({ ...config, product: event.target.value })}
                />
              </div>
              <div>
                <label className="text-xs uppercase text-slate-400">Primary Outcome</label>
                <textarea
                  className="mt-1 w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm text-slate-100 outline-none ring-fuchsia-500/30 focus:border-fuchsia-400 focus:ring-2"
                  rows={3}
                  value={config.objective}
                  onChange={(event) => setConfig({ ...config, objective: event.target.value })}
                />
              </div>
              <div>
                <label className="text-xs uppercase text-slate-400">Persona Flavor</label>
                <textarea
                  className="mt-1 w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm text-slate-100 outline-none ring-amber-500/30 focus:border-amber-400 focus:ring-2"
                  rows={2}
                  value={config.persona}
                  onChange={(event) => setConfig({ ...config, persona: event.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase text-slate-400">Language</label>
                  <select
                    className="mt-1 w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm text-slate-100 outline-none ring-slate-500/30 focus:border-slate-300 focus:ring-2"
                    value={config.language}
                    onChange={(event) =>
                      setConfig({ ...config, language: event.target.value as CallConfig["language"] })
                    }
                  >
                    <option value="roman-urdu">Roman Urdu</option>
                    <option value="english">English</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase text-slate-400">Tone</label>
                  <select
                    className="mt-1 w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm text-slate-100 outline-none ring-slate-500/30 focus:border-slate-300 focus:ring-2"
                    value={config.tone}
                    onChange={(event) =>
                      setConfig({ ...config, tone: event.target.value as CallConfig["tone"] })
                    }
                  >
                    <option value="friendly">Friendly</option>
                    <option value="formal">Formal</option>
                    <option value="enthusiastic">Enthusiastic</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs uppercase text-slate-400">Launch Incentive</label>
                <input
                  className="mt-1 w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm text-slate-100 outline-none ring-emerald-500/30 focus:border-emerald-300 focus:ring-2"
                  value={config.closingOffer}
                  onChange={(event) => setConfig({ ...config, closingOffer: event.target.value })}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
              <p className="text-xs uppercase text-slate-500">Voice Playback</p>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-900/80 p-3">
                <div className="text-sm text-slate-300">Speak agent responses</div>
                <button
                  className={`relative inline-flex h-8 w-16 items-center rounded-full transition ${
                    voiceEnabled ? "bg-emerald-500/70" : "bg-slate-700"
                  }`}
                  onClick={() => setVoiceEnabled((toggle) => !toggle)}
                  type="button"
                  aria-label="Toggle voice playback"
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-slate-950 transition ${
                      voiceEnabled ? "translate-x-9" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Works best in Chrome / Edge using built-in speech synthesis.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                className="flex-1 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-500/50"
                onClick={status === "running" ? endCall : startCall}
                type="button"
              >
                {status === "running" ? "End Call" : "Start Call"}
              </button>
              <button
                className="flex-1 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500"
                onClick={resetCall}
                type="button"
              >
                Reset
              </button>
            </div>
          </section>

          <section className="space-y-6">
            <div
              className={`rounded-3xl border bg-slate-900/60 p-6 shadow-xl shadow-slate-950/40 transition ${
                stageAccent[stage]
              }`}
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Current Stage</p>
                  <h2 className="text-2xl font-semibold text-slate-50">{stageLabels[stage]}</h2>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-950/60 px-4 py-2 text-sm text-slate-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {progressValue}% complete
                  </div>
                  <div className="rounded-full border border-slate-800 bg-slate-950/60 px-4 py-2 text-sm text-slate-300">
                    Objections handled: {objectionCount}
                  </div>
                </div>
              </div>
              <p className="mt-3 text-sm text-slate-300">{stageDescriptions[stage]}</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)]">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/70">
                <div className="border-b border-slate-800 px-6 py-4">
                  <p className="text-sm font-medium text-slate-200">Live Conversation</p>
                </div>
                <div className="flex h-[420px] flex-col gap-4 overflow-y-auto px-6 py-6">
                  {messages.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center text-slate-400">
                      <span className="text-xl">No call yet 👀</span>
                      <p className="text-sm text-slate-500">
                        Hit Start Call to let {config.agentName} dial in and practice the pitch flow.
                      </p>
                    </div>
                  ) : (
                    messages.map((message) => {
                      const isAgent = message.role === "agent";
                      const badge = message.intent ? intentBadges[message.intent] : null;
                      return (
                        <div
                          key={message.id}
                          className={`flex ${isAgent ? "justify-start" : "justify-end"}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-3xl px-5 py-4 text-sm leading-6 shadow-lg ${
                              isAgent
                                ? "rounded-tl-xl bg-emerald-500/15 text-emerald-50 ring-1 ring-emerald-500/20"
                                : "rounded-tr-xl bg-slate-800 text-slate-100 ring-1 ring-slate-700/80"
                            }`}
                          >
                            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs uppercase tracking-wide">
                              <span className="font-semibold text-slate-300">
                                {isAgent ? config.agentName : "Caller"}
                              </span>
                              <span className="rounded-full border border-slate-700/60 px-2 py-0.5 text-[10px] text-slate-400">
                                {stageLabels[message.stage]}
                              </span>
                              {badge ? (
                                <span className={`rounded-full px-2 py-0.5 text-[10px] ${badge.className}`}>
                                  {badge.label}
                                </span>
                              ) : null}
                            </div>
                            <p>{message.content}</p>
                            {message.cue ? (
                              <p className="mt-3 text-[11px] uppercase tracking-wider text-emerald-300/80">
                                {message.cue}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="border-t border-slate-800 p-6">
                  <textarea
                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 outline-none ring-emerald-500/40 focus:border-emerald-400 focus:ring-2"
                    rows={3}
                    placeholder="Caller reply..."
                    value={callerInput}
                    onChange={(event) => setCallerInput(event.target.value)}
                    disabled={status !== "running"}
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {suggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          className="rounded-2xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-400 hover:text-emerald-200"
                          onClick={() => setCallerInput(suggestion)}
                          type="button"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                    <button
                      className="rounded-2xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-500/50"
                      onClick={sendCallerMessage}
                      type="button"
                      disabled={status !== "running"}
                    >
                      Send Response
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
                <p className="text-sm font-semibold text-slate-100">Stage Timeline</p>
                <div className="mt-4 space-y-3">
                  {stageOrder.map((value) => {
                    const reached = stageOrder.indexOf(value) <= stageOrder.indexOf(stage);
                    return (
                      <div
                        key={value}
                        className={`flex items-start justify-between rounded-2xl border px-4 py-3 ${
                          reached ? "border-emerald-500/30 bg-emerald-500/10" : "border-slate-800 bg-slate-900/60"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-100">{stageLabels[value]}</p>
                          <p className="text-xs text-slate-400">{stageDescriptions[value]}</p>
                        </div>
                        <span
                          className={`mt-1 h-2 w-2 rounded-full ${
                            reached ? "bg-emerald-400 shadow-lg shadow-emerald-500/40" : "bg-slate-700"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
                <p className="text-sm font-semibold text-slate-100">Call Analytics</p>
                <div className="mt-4 grid gap-4">
                  <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3">
                    <div>
                      <p className="text-xs uppercase text-slate-400">Current Intent</p>
                      <p className="text-sm font-medium text-slate-200">
                        {intentBadges[lastIntent]?.label ?? "Neutral"}
                      </p>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      Call tone is {lastIntent === "negative" ? "at risk" : "healthy"}
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3">
                    <div>
                      <p className="text-xs uppercase text-slate-400">Persona</p>
                      <p className="text-sm font-medium text-slate-200">{config.persona}</p>
                    </div>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
                      {config.tone} tone
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3">
                    <p className="text-xs uppercase text-slate-400">Suggested Close</p>
                    <p className="mt-2 text-sm text-slate-200">
                      Offer <span className="font-semibold text-emerald-300">{config.closingOffer}</span> after
                      validating interest.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {summary ? (
              <div className="rounded-3xl border border-emerald-500/40 bg-emerald-500/10 p-6">
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-xs uppercase text-emerald-300">Call Recap</p>
                    <h3 className="text-xl font-semibold text-slate-50">{summary.title}</h3>
                  </div>
                  <div className="flex gap-3">
                    <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/20 px-4 py-2 text-center text-sm text-emerald-100">
                      Engagement {summary.engagement}%
                    </div>
                    <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/20 px-4 py-2 text-center text-sm text-emerald-100">
                      Progress {summary.progress}%
                    </div>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {summary.keyMoments.map((moment, index) => (
                    <div
                      key={`${moment.role}-${index}`}
                      className="rounded-2xl border border-emerald-500/30 bg-slate-950/60 p-4"
                    >
                      <p className="text-xs uppercase text-emerald-200">
                        {moment.role === "agent" ? config.agentName : "Caller"}
                      </p>
                      <p className="mt-2 text-sm text-slate-100">{moment.content}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm text-emerald-100">
                  Final stage reached: <span className="font-semibold">{stageLabels[summary.stage]}</span>
                </p>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
