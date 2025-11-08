export type CallStage = "intro" | "discovery" | "pitch" | "objection" | "close" | "followup";

export interface CallConfig {
  agentName: string;
  brand: string;
  product: string;
  objective: string;
  persona: string;
  language: "english" | "roman-urdu";
  tone: "friendly" | "formal" | "enthusiastic";
  closingOffer: string;
}

export interface ConversationTurn {
  role: "agent" | "caller";
  content: string;
}

export interface AgentContext {
  stage: CallStage;
  turns: ConversationTurn[];
  objectionCount: number;
  config: CallConfig;
}

export type DetectedIntent =
  | "greeting"
  | "positive"
  | "curious"
  | "price"
  | "schedule"
  | "notInterested"
  | "alreadySolved"
  | "angry"
  | "negative"
  | "goodbye"
  | "unknown";

interface IntentAnalysis {
  intent: DetectedIntent;
  sentimentScore: number;
}

const intentMatchers: Record<DetectedIntent, string[]> = {
  greeting: ["hello", "hi", "salam", "salaam", "assalam", "hey", "good morning", "good afternoon"],
  positive: ["yes", "great", "sounds good", "perfect", "sure", "interested", "let's do it", "ok done"],
  curious: ["tell", "more", "information", "detail", "benefit", "feature", "explain"],
  price: ["price", "cost", "expensive", "budget", "discount", "rate", "charges", "fees"],
  schedule: ["later", "tomorrow", "next week", "call back", "schedule", "meeting", "appointment", "remind"],
  notInterested: ["not interested", "no thanks", "stop", "don't call", "no need", "leave me"],
  alreadySolved: ["already have", "using", "handled", "done this", "someone else"],
  angry: ["angry", "complaint", "hate", "annoyed", "frustrated", "fed up", "bad service"],
  negative: ["no", "never", "cancel", "waste", "don't want", "reject"],
  goodbye: ["goodbye", "bye", "thanks bye", "take care", "khuda hafiz", "allah hafiz"],
  unknown: [],
};

const positiveKeywords = ["yes", "good", "great", "awesome", "amazing", "wonderful", "perfect", "zaroor"];
const negativeKeywords = ["no", "never", "bad", "terrible", "hate", "waste", "nahi", "mana"];

export function analyzeIntent(input: string): IntentAnalysis {
  const message = input.toLowerCase();
  let detected: DetectedIntent = "unknown";

  for (const [intent, keywords] of Object.entries(intentMatchers)) {
    if (intent === "unknown") continue;
    if (keywords.some((word) => message.includes(word))) {
      detected = intent as DetectedIntent;
      break;
    }
  }

  const positiveHits = positiveKeywords.filter((word) => message.includes(word)).length;
  const negativeHits = negativeKeywords.filter((word) => message.includes(word)).length;
  const sentimentScore = Math.max(-1, Math.min(1, positiveHits - negativeHits));

  if (detected === "unknown") {
    if (sentimentScore > 0) detected = "positive";
    if (sentimentScore < 0) detected = "negative";
  }

  return { intent: detected, sentimentScore };
}

const stageOrder: CallStage[] = ["intro", "discovery", "pitch", "objection", "close", "followup"];

function voice(english: string, romanUrdu: string, language: CallConfig["language"]) {
  return language === "roman-urdu" ? romanUrdu : english;
}

function withTone(text: string, tone: CallConfig["tone"]) {
  switch (tone) {
    case "formal":
      return text.replace(/!/g, ".");
    case "enthusiastic":
      return text.includes("!") ? text : `${text}!`;
    default:
      return text;
  }
}

function dynamicGreeting(config: CallConfig) {
  const base = voice(
    `Hi there, this is ${config.agentName} from ${config.brand}. Thanks for taking a minute for me – I wanted to quickly share how our ${config.product} can help you today.`,
    `Assalam o Alaikum! Main ${config.agentName} bol raha hun ${config.brand} se. Bas aik minute loon ga taake aap ko batana hai ke hamara ${config.product} aap ke kaam ko kaise asaan banata hai.`,
    config.language,
  );
  return withTone(base, config.tone);
}

function discoveryProbe(config: CallConfig) {
  const base = voice(
    `Before I dive in, can I better understand your current setup? What are you using right now and what’s the toughest part about it?`,
    `Detail mein jane se pehle bataein ke abhi aap ka setup kaisa hai? Konsi cheez sab se ziada time leti ya tang karti hai?`,
    config.language,
  );
  return withTone(base, config.tone);
}

function pitchMoment(config: CallConfig) {
  const base = voice(
    `The reason customers pick ${config.product} is because ${config.objective.toLowerCase()}. With your permission I can walk you through the exact steps so you can see the difference yourself.`,
    `Customers ${config.product} ko is liye pasand karte hain kyun ke ${config.objective}. Agar aap allow karein to main foran aap ko chhote chhote steps mein dikha deta hun ke farq kaise nazar aata hai.`,
    config.language,
  );
  return withTone(base, config.tone);
}

function handleObjection(intent: DetectedIntent, config: CallConfig) {
  if (intent === "price") {
    return voice(
      `Totally hear you on the pricing. We built flexible plans so you only pay for what you actually use, and the $${config.closingOffer} launch bonus keeps the first months very light on budget.`,
      `Price bilkul samajh aati baat hai. Hum ne plans is tarah rakhe hain ke jo istemal ho wahi bill bane, aur hamara launch bonus jo ke ${config.closingOffer} ka hai shuruati mahino mein kharch ko bohat halka kar deta hai.`,
      config.language,
    );
  }
  if (intent === "schedule") {
    return voice(
      `No worries on timing. I can lock the offer for you and send a quick summary right after this call so you can review it whenever it suits you.`,
      `Timing ka koi masla nahi. Main aaj hi aap ke liye offer reserve kar deta hun aur call ke turant baad ek chhoti si summary bhej doon ga jise aap jab marzi dekhein.`,
      config.language,
    );
  }
  if (intent === "notInterested" || intent === "negative") {
    return voice(
      `I appreciate the honesty. Even if now isn’t perfect, how about I send you a playbook with best practices so you’re set whenever the need pops up?`,
      `Aap ki saaf goi ka shukriya. Chahe abhi mauqa na ho, main ek chhota sa playbook bhej deta hun jo best practices cover karta hai taake jab bhi zaroorat ho aap ki tayari ho.`,
      config.language,
    );
  }
  return voice(
    `Thanks for flagging that. Let me share how other clients tackled the same point and still saw quick wins.`,
    `Acha kiya aap ne point uthaya. Main foran batata hun ke hamare dusre clients ne yehi sawal kaise solve kiya aur phir bhi jaldi results dekhe.`,
    config.language,
  );
}

function closingLine(config: CallConfig) {
  return voice(
    `Shall I go ahead and book the onboarding slot for you? I can send the confirmation and the ${config.closingOffer} incentive right away.`,
    `Kya main aap ke liye onboarding slot book kar doon? Confirmation aur hamara ${config.closingOffer} incentive abhi foran bhej doon ga.`,
    config.language,
  );
}

function followupLine(config: CallConfig) {
  return voice(
    `Amazing, I’ll drop a recap with next steps and my direct WhatsApp number so you can reach out anytime. Looking forward to partnering with you!`,
    `Bohat khoob, main recap ke saath next steps aur apna direct WhatsApp number bhej raha hun taake jab chahein contact karein. Aap ke saath kaam karne ka intezar rahega!`,
    config.language,
  );
}

export interface AgentReply {
  reply: string;
  nextStage: CallStage;
  intent: DetectedIntent;
  sentiment: number;
  summaryCue: string;
}

export function generateAgentReply(context: AgentContext, userMessage: string): AgentReply {
  const analysis = analyzeIntent(userMessage);
  const { intent, sentimentScore } = analysis;
  const { config, stage } = context;

  let reply = "";
  let next = stage;
  let summaryCue = "";

  switch (stage) {
    case "intro":
      reply = `${dynamicGreeting(config)} ${discoveryProbe(config)}`;
      next = "discovery";
      summaryCue = "opened strong";
      break;
    case "discovery":
      if (intent === "price" || intent === "notInterested" || intent === "negative") {
        reply = handleObjection(intent, config);
        next = "objection";
        summaryCue = "handled objection";
      } else if (intent === "curious" || intent === "positive") {
        reply = `${pitchMoment(config)} ${closingLine(config)}`;
        next = "close";
        summaryCue = "moved into pitch";
      } else if (intent === "schedule") {
        reply = handleObjection(intent, config);
        next = "objection";
        summaryCue = "scheduled followup";
      } else {
        reply = voice(
          `Got it. What would make your life easier with ${config.product}? Maybe fewer manual steps or faster support?`,
          `Samajh gaya. Aap ke liye ${config.product} ka sab se aham faida kya hoga – kam manual kaam ya tez support?`,
          config.language,
        );
        next = "discovery";
        summaryCue = "digging deeper";
      }
      break;
    case "pitch":
      if (intent === "positive") {
        reply = closingLine(config);
        next = "close";
        summaryCue = "ready to close";
      } else if (intent === "price" || intent === "negative") {
        reply = handleObjection(intent, config);
        next = "objection";
        summaryCue = "price concern";
      } else {
        reply = voice(
          `Happy to tailor a quick demo that maps to your workflow. Is there a specific use-case you want me to highlight first?`,
          `Main aap ke workflow ke mutabiq chhota sa demo tayar kar sakta hun. Pehle kis cheez par focus karun?`,
          config.language,
        );
        next = "pitch";
        summaryCue = "kept value alive";
      }
      break;
    case "objection":
      if (intent === "positive") {
        reply = closingLine(config);
        next = "close";
        summaryCue = "objection resolved";
      } else if (intent === "schedule") {
        reply = voice(
          `Perfect, I’ll email two short slots so you can pick what works. Meanwhile I’ll attach a quick case study that mirrors your setup.`,
          `Behtareen, main email mein do chhote time slots bhej raha hun taake aap jo theek lage wo choose karein. Sath hi ek chhoti case study attach karun ga jo aap ke setup se milti hai.`,
          config.language,
        );
        next = "close";
        summaryCue = "follow-up committed";
      } else if (intent === "negative" || intent === "notInterested") {
        reply = voice(
          `Even if timing isn’t ideal, would a quick success checklist help so you can plug it in when you’re ready?`,
          `Chahe abhi timing ideal na ho, kya ek chhoti success checklist madad karegi taake jab ready hon to foran istemal kar sakein?`,
          config.language,
        );
        next = "close";
        summaryCue = "left door open";
      } else {
        reply = handleObjection(intent, config);
        next = "objection";
        summaryCue = "reframed objection";
      }
      break;
    case "close":
      if (intent === "positive") {
        reply = followupLine(config);
        next = "followup";
        summaryCue = "deal secured";
      } else if (intent === "schedule") {
        reply = voice(
          `Great, I’ll pencil you in and send calendar invites. If anything changes just ping me – I’m quick on responses.`,
          `Zabardast, main aap ka slot note kar ke calendar invite bhej deta hun. Agar kuch change ho to bas ek message drop kar dein.`,
          config.language,
        );
        next = "followup";
        summaryCue = "scheduled next step";
      } else if (intent === "negative" || intent === "notInterested") {
        reply = voice(
          `Understood. I’ll keep you looped with a quarterly update so you can jump back in when it feels right.`,
          `Samajh gaya. Main har quarter ek chhota update bhejta rahun ga taake jab bhi mauqa theek lage aap dubara consider kar sakein.`,
          config.language,
        );
        next = "followup";
        summaryCue = "graceful exit";
      } else {
        reply = closingLine(config);
        next = "close";
        summaryCue = "re-asked close";
      }
      break;
    case "followup":
      reply = voice(
        `Is there anything else you would like me to prep before I send the recap?`,
        `Recap bhejne se pehle koi aur cheez hai jo aap chahte hain main tayar karun?`,
        config.language,
      );
      next = "followup";
      summaryCue = "confirming final needs";
      break;
  }

  reply = withTone(reply, config.tone);

  return {
    reply,
    nextStage: next,
    intent,
    sentiment: sentimentScore,
    summaryCue,
  };
}

export function summarizeConversation(turns: ConversationTurn[], config: CallConfig, stage: CallStage) {
  const agentLines = turns.filter((turn) => turn.role === "agent").length;
  const callerLines = turns.filter((turn) => turn.role === "caller").length;
  const engagement =
    agentLines + callerLines === 0 ? 0 : Math.min(1, callerLines / Math.max(agentLines, 1));
  const progressScore = (stageOrder.indexOf(stage) + 1) / stageOrder.length;

  return {
    engagement: Number((engagement * 100).toFixed(0)),
    progress: Number((progressScore * 100).toFixed(0)),
    title: voice(
      `${config.agentName} kept the caller engaged with ${config.product}.`,
      `${config.agentName} ne caller ko ${config.product} mein dilchaspi barqarar rakhi.`,
      config.language,
    ),
    keyMoments: turns.slice(-4),
  };
}

export function initialAgentGreeting(config: CallConfig) {
  return `${dynamicGreeting(config)} ${discoveryProbe(config)}`;
}
