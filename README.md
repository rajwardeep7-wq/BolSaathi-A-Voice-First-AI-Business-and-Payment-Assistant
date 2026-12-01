# BolSaathi — Voice-First AI Business & Payment Assistant

A working prototype for **Round 2: Build a working voice-first prototype for India.**
One core flow, end to end: *speak → understand → confirm → act*, in Hindi / Hinglish / Bengali / English.

## Run it — one command (Docker)

```bash
docker compose up -d
# open http://localhost:8080
```

Stop with `docker compose down`. No keys, no environment variables, no build step —
the image serves the static app with nginx.

<details>
<summary>Without Docker</summary>

```bash
python3 -m http.server 8080
# open http://localhost:8080
```
</details>

> Speech recognition needs **https:// or localhost** and a Chrome/Edge browser.
> If the mic is blocked (e.g. inside a sandboxed preview frame), the app
> automatically falls back to big on-screen buttons + a typing bar — the same
> conversation engine runs either way.

## What works (mapped to the brief)

| Brief requirement | Where |
|---|---|
| Greeting "Namaste! Boliye, kya karna hai?" | Home screen on load |
| Step 2 — send payment with contact disambiguation + read-back | Say *"Ramesh ko 500 rupaye bhejo"* → Ramesh Kumar / Ramesh Yadav picker → read-back card → **Haan/Nahi** |
| Simulated auth, never asks for real UPI PIN | Demo PIN pad marked *SIMULATED · DEMO ONLY* |
| Step 3 — order add + inventory + reminder | *"Rahul ke liye do shirts ka order add karo, Friday delivery"* |
| Step 4 — earnings / pending / stock queries | *"Aaj kitne paise aaye?", "Who hasn't paid me yet?", "Kitna stock bacha?"* |
| Step 5 — reminders | *"Remind Rahul"* or Remind buttons on the Payments tab |
| Step 6 — fraud warning, never auto-approve | *"Collect request accept karo"* → 🛑 warning card |
| Numbers in any form | `500`, `₹500`, `five hundred`, `paanch sau`, `panch sho` all parse to 500 |
| Mixed languages | Hindi + English + Bengali (script & romanized) handled without switching |
| Low confidence / unclear amount | "Maaf kijiye, dobara boliye" — never guesses money |
| 2 failed attempts → large on-screen buttons | Auto-opens the big-button sheet |
| High-value payments need extra confirmation | Anything above ₹5,000 asks twice |
| Dashboard: payments, sales, expenses, orders, inventory, pending | Ghar / Payments / Orders / Stock tabs |
| Visible transcription + spoken response | Live transcript while listening; TTS + large-text bubble |
| Realistic sample data | 8 contacts, 6 SKUs, orders, transactions, dues |

## Files

```
index.html   — app shell
styles.css   — mobile-first, high-contrast UI
data.js      — mock contacts / inventory / orders / transactions (sample data)
nlp.js       — intent + amount + contact + date parser (Hinglish/Banglish/English)
app.js       — conversation engine, TTS, speech recognition, dashboard

Dockerfile / docker-compose.yml — one-command deployment (nginx)
BolSaathi_Pitch_Deck.pdf        — 12-slide pitch deck (problem → launch plan)
make_deck.py + fonts/           — deck generator (reportlab + Noto Sans, OFL)
LICENSE                         — MIT
```

## Pitch deck

The submission deck covers **problem, users, dependencies and launch plan**
(12 slides, 16:9): see [`BolSaathi_Pitch_Deck.pdf`](./BolSaathi_Pitch_Deck.pdf).

## Demo script (for the ≤3 min YouTube video)

1. **Open** — greeting + dashboard with today's numbers (10 s)
2. **Payment** — *"Ramesh ko 500 rupaye bhejo"* → ambiguity → pick Ramesh Kumar → read-back → Haan → demo PIN → success card (45 s)
3. **Order** — *"Rahul ke liye do shirts ka order add karo, Friday delivery"* → confirm → stock drops, reminder set (40 s)
4. **Business** — *"Aaj kitne paise aaye?"* then *"Who hasn't paid me yet?"* (30 s)
5. **Safety** — *"Collect request accept karo"* → red warning (25 s)
6. **Fallback** — show typed input / big buttons for low-connectivity users (15 s)
7. **Close** — one-line impact: voice first, language first, no menus (15 s)

## Safety notes (for judges)

- No real UPI integration; all payments are simulated and clearly labelled.
- The app never asks for, records, or stores a UPI PIN.
- Suspicious collect requests are always intercepted with a spoken warning;
  transactions are never executed on uncertain speech input.
