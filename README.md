# TruthLayer — AI Fact-Checking Web App

TruthLayer is an AI-powered web app that fact-checks PDF documents by extracting factual claims and verifying their accuracy using Groq LLaMA 3.3 70B. It detects misinformation, outdated statistics, and unsupported claims, then classifies them as Verified, Inaccurate, False, or Unverifiable.

## Live Demo

🌐 https://fact-check-s7nl.onrender.com/

---

# Features

- Upload PDF documents for automated fact-checking
- Extracts factual and verifiable claims
- AI-powered claim verification
- Detects misinformation and outdated statistics
- Generates structured verification reports
- Fast and lightweight architecture
- Publicly deployed and accessible online

---

# Tech Stack

## Backend
- Node.js
- Express.js

## AI
- Groq API
- LLaMA 3.3 70B Versatile

## PDF Processing
- pdf-parse

## Frontend
- HTML
- CSS
- JavaScript

## Deployment
- Render

---

# Installation

## Clone the Repository

```bash
git clone <your-repository-url>
cd factcheck-app
```

---

## Install Dependencies

```bash
npm install
```

---

## Configure Environment Variables

Create a `.env` file in the root directory:

```env
GROQ_API_KEY=your_groq_api_key
PORT=3000
```

---

## Run the Application

```bash
npm start
```

Open in browser:

```bash
http://localhost:3000
```

---

# How It Works

| Step | Description |
|------|-------------|
| Upload | User uploads a PDF document |
| Extract | Claims are extracted from document text |
| Verify | AI validates claims using factual reasoning |
| Analyze | Claims are checked for accuracy |
| Report | Results marked as Verified, Inaccurate, False, or Unverifiable |

---

# Deployment

The project is fully deployed on Render:

🌐 https://fact-check-s7nl.onrender.com/

---

# Project Objective

TruthLayer is designed to act as a “Truth Layer” that automatically identifies misleading information, outdated statistics, and unsupported claims from uploaded documents using AI-powered verification.

---

# License

This project is licensed under the MIT License.
