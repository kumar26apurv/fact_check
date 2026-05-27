# TruthLayer — AI Fact-Checker (Groq Edition)

Free AI-powered fact-checking web app. Upload any PDF — extracts claims and verifies them using **Groq AI** (100% free).

## Stack
- **Backend**: Node.js + Express
- **AI**: Groq API — `llama-3.3-70b-versatile` (FREE, very fast)
- **Web Search**: Brave Search API (optional, FREE 2000 req/month)
- **PDF Reading**: pdf-parse

---

## Local Setup — Step by Step

### Step 1: Get your FREE Groq API key
1. Go to → https://console.groq.com
2. Sign up (free, no credit card)
3. Click **"API Keys"** → **"Create API Key"**
4. Copy the key (starts with `gsk_...`)

### Step 2: (Optional) Get a FREE Brave Search key
This lets the app search live web results for better accuracy.
1. Go to → https://api.search.brave.com
2. Sign up → **"Subscriptions"** → choose **"Data for Search — Free"**
3. Copy your API key

> Without Brave key, the app still works — Groq uses its training knowledge instead.

### Step 3: Install and configure

```bash
# 1. Enter the project folder
cd factcheck-app

# 2. Install dependencies
npm install

# 3. Create your .env file
copy .env.example .env
```

Open `.env` in Notepad and fill in your keys:
```
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
BRAVE_API_KEY=BSA_xxxxxxxxxxxxxxxxxxxx   ← optional
PORT=3000
```

### Step 4: Run it
```bash
npm start
```

Open → **http://localhost:3000**

---

## Deploy to Render (Free Live URL)

1. Push to GitHub:
```bash
git init && git add . && git commit -m "init"
# push to your GitHub repo
```

2. Go to https://render.com → New Web Service → connect repo
3. Settings:
   - Build: `npm install`
   - Start: `npm start`
4. Add environment variables:
   - `GROQ_API_KEY` = your key
   - `BRAVE_API_KEY` = your key (optional)
5. Deploy → get your live URL ✅

---

## How It Works

| Step | What Happens |
|------|-------------|
| Upload | PDF text is extracted with pdf-parse |
| Extract | Groq LLaMA-3.3-70B identifies 5–15 verifiable claims |
| Search | Brave Search fetches live web evidence per claim |
| Verify | Groq cross-references claim vs search results |
| Report | Each claim flagged: VERIFIED / INACCURATE / FALSE / UNVERIFIABLE |
