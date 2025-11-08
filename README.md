# Agentic Calling Studio

An AI-assisted calling rehearsal environment built with Next.js and Tailwind CSS. Configure a virtual sales or support agent, simulate live phone conversations, practice objection handling, and capture structured call recaps – all in your browser and deployable to Vercel.

## ✨ Features

- **Persona Builder** – Define agent name, brand, tone, incentive, and language (Roman Urdu or English).
- **Stage-Aware Dialogue** – Smart conversation engine that adapts across intro, discovery, pitch, objection, close, and follow-up stages.
- **Intent Detection** – Lightweight NLP heuristic that tags caller sentiment and surfaces insights in real time.
- **Voice Playback** – Optional speech synthesis so the agent speaks responses using the browser’s built-in voices.
- **Call Analytics** – Track objections handled, intent trends, and get an instant recap with engagement scores.
- **Rapid Suggestions** – Contextual quick replies for the caller to speed up scenario testing.

## 🚀 Getting Started

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` to configure your agent and start simulating calls.

## 🧠 How It Works

- A configurable `CallConfig` describes the agent persona, objective, tone, and incentive.
- Each caller reply is analysed with keyword heuristics to detect intent and sentiment.
- A stage-aware response generator produces the agent’s next line and advances the funnel.
- Summaries calculate engagement, progress, and highlight the last key turns.
- Speech playback uses the browser’s `SpeechSynthesis` API (no external keys required).

## 🧱 Tech Stack

- Next.js (App Router + TypeScript)
- Tailwind CSS
- Browser Speech Synthesis API

## 📦 Production Build

```bash
npm run build
npm start
```

The project is optimized for deployment on [Vercel](https://vercel.com/).
