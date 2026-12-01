#!/usr/bin/env python3
"""BolSaathi pitch deck — 12-slide, 16:9 PDF for Round 2 submission."""

import os
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
FDIR = os.path.join(HERE, "fonts")
pdfmetrics.registerFont(TTFont("Noto", os.path.join(FDIR, "NotoSans-Regular.ttf")))
pdfmetrics.registerFont(TTFont("Noto-Bold", os.path.join(FDIR, "NotoSans-Bold.ttf")))
pdfmetrics.registerFont(TTFont("Noto-Italic", os.path.join(FDIR, "NotoSans-Italic.ttf")))

# ---------------------------------------------------------------- palette
BLUE      = HexColor("#1a56db")
BLUE_DK   = HexColor("#1039a0")
BLUE_SOFT = HexColor("#eff4ff")
INK       = HexColor("#101828")
INK2      = HexColor("#475467")
MUTED     = HexColor("#98a2b3")
LINE      = HexColor("#e4e7ec")
BG        = HexColor("#f4f6fb")
GREEN     = HexColor("#067647")
GREEN_BG  = HexColor("#ecfdf3")
RED       = HexColor("#b42318")
RED_BG    = HexColor("#fef3f2")
AMBER     = HexColor("#b54708")
AMBER_BG  = HexColor("#fffaeb")
PURPLE    = HexColor("#6941c6")
PURPLE_BG = HexColor("#f4f3ff")
WHITE     = white

W, H = 960, 540
M = 56                      # page margin
TOTAL = 12

FONT   = "Noto"
FONTB  = "Noto-Bold"
FONTI  = "Noto-Italic"


# ---------------------------------------------------------------- helpers
def wrap(text, font, size, maxw):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if pdfmetrics.stringWidth(t, font, size) <= maxw:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def para(c, text, x, y, maxw, font=FONT, size=13, color=INK2, leading=None):
    """Draw wrapped paragraph, return y after (below last line)."""
    leading = leading or size * 1.42
    c.setFont(font, size)
    c.setFillColor(color)
    for ln in wrap(text, font, size, maxw):
        c.drawString(x, y, ln)
        y -= leading
    return y


def check(c, x, y, s=7, color=GREEN, lw=2.4):
    c.setStrokeColor(color)
    c.setLineWidth(lw)
    c.setLineCap(1)
    p = c.beginPath()
    p.moveTo(x, y + s * 0.52)
    p.lineTo(x + s * 0.36, y + s * 0.12)
    p.lineTo(x + s, y + s)
    c.drawPath(p)


def pill(c, x, y, text, fg, bg, size=10.5, padx=10, h=24, bold=True):
    font = FONTB if bold else FONT
    tw = pdfmetrics.stringWidth(text, font, size)
    w = tw + padx * 2
    c.setFillColor(bg)
    c.roundRect(x, y, w, h, h / 2, fill=1, stroke=0)
    c.setFillColor(fg)
    c.setFont(font, size)
    c.drawString(x + padx, y + (h - size) / 2 + 1.5, text)
    return w


def pill_row(c, x, y, items, fg, bg, gap=8, size=10.5, h=24, maxw=None):
    x0 = x
    padx = 10
    for t in items:
        w = pdfmetrics.stringWidth(t, FONTB, size) + padx * 2
        if maxw and x + w + gap > x0 + maxw and x > x0:
            y -= h + 8
            x = x0
        pill(c, x, y, t, fg, bg, size=size, padx=padx, h=h)
        x += w + gap
    return x


def stat_card(c, x, y, w, h, value, label, accent=BLUE, vsize=26):
    c.setFillColor(WHITE)
    c.setStrokeColor(LINE)
    c.setLineWidth(1)
    c.roundRect(x, y, w, h, 12, fill=1, stroke=1)
    c.setFillColor(accent)
    c.setFont(FONTB, vsize)
    c.drawString(x + 14, y + h - vsize - 12, value)
    c.setFillColor(INK2)
    c.setFont(FONT, 10.5)
    ly = y + h - vsize - 30
    for ln in wrap(label, FONT, 10.5, w - 28)[:3]:
        c.drawString(x + 14, ly, ln)
        ly -= 13.5


def bullets(c, x, y, items, maxw, size=12.5, gap=9, color=INK2, dot=BLUE, dot_r=3):
    for it in items:
        lines = wrap(it, FONT, size, maxw - 20)
        c.setFillColor(dot)
        c.circle(x + 3, y + 3.5, dot_r, fill=1, stroke=0)
        c.setFont(FONT, size)
        c.setFillColor(color)
        for ln in lines:
            c.drawString(x + 16, y, ln)
            y -= size * 1.38
        y -= gap
    return y


def check_item(c, x, y, text, maxw, size=12, color=GREEN):
    check(c, x, y - 1, 7, color)
    lines = wrap(text, FONT, size, maxw - 22)
    c.setFont(FONT, size)
    c.setFillColor(INK2)
    for ln in lines:
        c.drawString(x + 20, y, ln)
        y -= size * 1.38
    return y - 6


# ---------------------------------------------------------------- chrome
def slide(c, n, kicker, title, subtitle=None):
    c.setFillColor(WHITE)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setFillColor(BLUE)
    c.rect(0, H - 7, W, 7, fill=1, stroke=0)
    # brand
    c.setFillColor(BLUE)
    c.roundRect(M, H - 44, 22, 22, 6, fill=1, stroke=0)
    c.setFillColor(WHITE)
    c.roundRect(M + 8, H - 39, 6, 9, 3, fill=1, stroke=0)
    c.setStrokeColor(WHITE)
    c.setLineWidth(1.4)
    c.arc(M + 6, H - 40, M + 16, H - 32, 180, 180)
    c.setFillColor(INK)
    c.setFont(FONTB, 11.5)
    c.drawString(M + 30, H - 38, "BolSaathi")
    c.setFillColor(MUTED)
    c.setFont(FONT, 9.5)
    c.drawRightString(W - M, H - 38, "Round 2 · Voice-first prototype for India")
    # kicker + title
    y = H - 78
    if kicker:
        c.setFillColor(BLUE)
        c.setFont(FONTB, 11)
        c.drawString(M, y, kicker.upper())
        y -= 22
    c.setFillColor(INK)
    c.setFont(FONTB, 27)
    c.drawString(M, y, title)
    y -= 18
    if subtitle:
        y = para(c, subtitle, M, y, W - 2 * M, size=12.5, color=INK2) - 4
    # footer
    c.setFillColor(LINE)
    c.setStrokeColor(LINE)
    c.line(M, 34, W - M, 34)
    c.setFillColor(MUTED)
    c.setFont(FONT, 9)
    c.drawString(M, 20, "BolSaathi — Your Voice-First AI Business and Payment Assistant")
    c.drawRightString(W - M, 20, f"{n} / {TOTAL}")
    return y - 16


def section_label(c, x, y, text, color=BLUE):
    c.setFillColor(color)
    c.setFont(FONTB, 11.5)
    c.drawString(x, y, text)
    c.setStrokeColor(color)
    c.setLineWidth(1.4)
    c.line(x, y - 5, x + 28, y - 5)
    return y - 20


# ---------------------------------------------------------------- slides
def s01_cover(c):
    c.setFillColor(BLUE)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setFillColor(BLUE_DK)
    c.circle(W - 90, H - 60, 150, fill=1, stroke=0)
    c.setFillColor(HexColor("#2f66e4"))
    c.circle(W - 30, 70, 110, fill=1, stroke=0)
    c.setFillColor(HexColor("#3b72ea"))
    c.circle(W - 260, 430, 46, fill=1, stroke=0)

    # mic badge
    c.setFillColor(WHITE)
    c.roundRect(M, H - 120, 64, 64, 18, fill=1, stroke=0)
    c.setFillColor(BLUE)
    c.roundRect(M + 24, H - 96, 16, 26, 8, fill=1, stroke=0)
    c.setStrokeColor(BLUE)
    c.setLineWidth(4)
    c.setLineCap(1)
    c.arc(M + 17, H - 100, M + 47, H - 74, 180, 180)
    c.setFillColor(BLUE)
    c.rect(M + 30, H - 112, 4, 12, fill=1, stroke=0)
    c.rect(M + 22, H - 114, 20, 4, fill=1, stroke=0)

    c.setFillColor(WHITE)
    c.setFont(FONTB, 64)
    c.drawString(M, H - 210, "BolSaathi")
    c.setFillColor(HexColor("#d6e2ff"))
    c.setFont(FONTI, 20)
    c.drawString(M, H - 246, "Boliye, sab ho jayega.")

    c.setFillColor(WHITE)
    c.setFont(FONTB, 25)
    c.drawString(M, H - 300, "Your Voice-First AI Business")
    c.drawString(M, H - 332, "and Payment Assistant")

    c.setFillColor(HexColor("#c7d7ff"))
    c.setFont(FONT, 13.5)
    c.drawString(M, H - 372, "Payments · Orders · Stock · Dues — managed by speaking,")
    c.drawString(M, H - 392, "in your own language. Built for small India.")

    y = 64
    x = M
    x += pill(c, x, y, "Round 2 Submission", WHITE, HexColor("#2f66e4"), h=28, size=11.5) + 10
    x += pill(c, x, y, "Problem · Users · Dependencies · Launch plan",
              HexColor("#dbe6ff"), HexColor("#2a5fd6"), h=28, size=11.5)

    c.setFillColor(HexColor("#a9c1ff"))
    c.setFont(FONT, 10.5)
    c.drawRightString(W - M, y + 8, "Deep · Dhrubajyoti Barman")
    c.showPage()


def s02_problem(c):
    y = slide(c, 2, "The problem", "Digital India still doesn't speak Indian",
              "Millions of small business owners, street vendors, domestic workers and older adults "
              "find today's payment apps hard, scary or simply unusable.")

    cw, ch, gap = 272, 166, 16
    x = M
    cy = y - ch - 6
    cards = [
        (RED_BG, RED, "English-heavy apps",
         "UPI and business apps assume English, menus and typing. Tier-2/3 and rural users "
         "struggle with interfaces built for someone else."),
        (AMBER_BG, AMBER, "Fear of mistakes & scams",
         "One wrong tap can send money to the wrong person. Fraudulent collect requests "
         "trick users every day — and nothing warns them in time."),
        (PURPLE_BG, PURPLE, "Business run on paper",
         "Orders, udhaar, stock and daily hisaab live in registers or relatives' heads. "
         "No records, no reminders, no visibility."),
    ]
    for bg, fg, t, body in cards:
        c.setFillColor(bg)
        c.roundRect(x, cy, cw, ch, 14, fill=1, stroke=0)
        c.setFillColor(fg)
        c.setFont(FONTB, 15)
        c.drawString(x + 16, cy + ch - 28, t)
        para(c, body, x + 16, cy + ch - 52, cw - 32, size=11, color=INK2, leading=15.5)
        x += cw + gap

    sy = cy - 66
    c.setFillColor(BG)
    c.setStrokeColor(LINE)
    c.roundRect(M, sy, W - 2 * M, 54, 12, fill=1, stroke=1)
    c.setFillColor(INK)
    c.setFont(FONTB, 12.5)
    c.drawString(M + 18, sy + 30, "Today: handwritten registers, manual calculation,")
    c.drawString(M + 18, sy + 12, "or a relative doing it for them.")
    c.setFillColor(RED)
    c.setFont(FONTB, 12.5)
    c.drawRightString(W - M - 18, sy + 30, "Result: missed payments, wrong recipients,")
    c.drawRightString(W - M - 18, sy + 12, "lost sales, and avoidance of digital payments.")

    # closing quote
    q = "The interface should bend to the user — not the other way around."
    c.setFillColor(INK2)
    c.setFont(FONTI, 13.5)
    c.drawCentredString(W / 2, sy - 42, q)
    c.showPage()


def s03_users(c):
    y = slide(c, 3, "Our users", "Who BolSaathi is for",
              "Small shopkeepers, street vendors, independent artisans, home-based entrepreneurs, "
              "older adults and domestic workers in tier-2/3 towns and rural India.")

    lw = 420
    yy = section_label(c, M, y - 6, "A day in their life")
    items = [
        "Basic Android smartphones, limited digital literacy",
        "Receive/send payments, manage orders, track expenses — every day",
        "Prefer Hindi, Bengali, English or a natural mix of all three",
        "Work with busy hands at a counter, cart or loom",
    ]
    yy = bullets(c, M, yy, items, lw)

    yy -= 4
    yy = section_label(c, M, yy, "Languages & accents")
    pill_row(c, M, yy - 12, ["Hindi", "Hinglish", "Bengali", "Banglish", "English",
                             "Bhojpuri accent", "Bengali accent"], BLUE_DK, BLUE_SOFT, maxw=lw)

    # callout
    c.setFillColor(BG)
    c.setStrokeColor(LINE)
    c.roundRect(M, 56, lw, 66, 12, fill=1, stroke=1)
    c.setFillColor(BLUE_DK)
    c.setFont(FONTB, 11.5)
    c.drawString(M + 16, 96, "Mixed-language sentences welcome.")
    c.setFillColor(INK2)
    c.setFont(FONT, 11)
    c.drawString(M + 16, 76, "BolSaathi never asks anyone to “change language”.")

    # right: stats
    rx = M + lw + 30
    rw = W - M - rx
    stat_card(c, rx, y - 132, rw, 118, "100,000",
              "users targeted in year 1 — starting in Hindi-speaking states, then Bengal & beyond",
              accent=BLUE, vsize=34)

    by = y - 300
    c.setFillColor(GREEN_BG)
    c.setStrokeColor(HexColor("#abefc6"))
    c.roundRect(rx, by, rw, 150, 14, fill=1, stroke=1)
    c.setFillColor(GREEN)
    c.setFont(FONTB, 13)
    c.drawString(rx + 16, by + 126, "Why they'll use it")
    yy2 = by + 104
    for t in ["Speaks their language, not menus",
              "Reads every payment back before sending",
              "Warns them before a scam can cost money",
              "Keeps the shop's hisaab while they work"]:
        check(c, rx + 16, yy2, 7, GREEN)
        c.setFillColor(INK2)
        c.setFont(FONT, 11.5)
        c.drawString(rx + 34, yy2, t)
        yy2 -= 24
    c.showPage()


def s04_why_voice(c):
    y = slide(c, 4, "The insight", "Why voice comes first",
              "Voice isn't a feature bolted on — it's the primary interface connecting "
              "money and daily business.")

    cw, ch, gap = 408, 128, 16
    cards = [
        (BLUE, "No menus, no typing",
         "“Ramesh ko 500 rupaye bhejo” is the whole UX. No navigating unfamiliar "
         "interfaces or spelling names in English."),
        (GREEN, "Fewer costly errors",
         "Spoken read-back of name, amount and account before confirming — plus double "
         "confirmation above ₹5,000 — cuts wrong-recipient mistakes."),
        (PURPLE, "Works while they work",
         "Hands full at a busy counter? The conversation continues. One big mic button, "
         "large text, high contrast — built for basic phones."),
        (AMBER, "Language is not a setting",
         "Hindi-English-Bengali mixes are understood as-is. The assistant replies in the "
         "language (and tone) the user spoke."),
    ]
    for i, (accent, t, body) in enumerate(cards):
        col, row = i % 2, i // 2
        x = M + col * (cw + gap)
        cy = y - 24 - (row * (ch + gap)) - ch
        c.setFillColor(WHITE)
        c.setStrokeColor(LINE)
        c.roundRect(x, cy, cw, ch, 14, fill=1, stroke=1)
        c.setFillColor(accent)
        c.roundRect(x, cy, 7, ch, 3.5, fill=1, stroke=0)
        c.setFillColor(INK)
        c.setFont(FONTB, 15)
        c.drawString(x + 20, cy + ch - 28, t)
        para(c, body, x + 20, cy + ch - 50, cw - 40, size=11.5, color=INK2, leading=16)
    c.showPage()


def s05_flow(c):
    y = slide(c, 5, "The product", "One conversation, end to end",
              "The main task is done by speaking: understand » confirm » act » confirm again.")

    steps = [
        ("Greet", "“Namaste! Boliye, kya karna hai?” — one prominent mic button."),
        ("Pay", "Contact match » ambiguity check » read-back » Haan/Nahi » simulated UPI PIN."),
        ("Order", "“Rahul ke liye do shirts ka order, Friday delivery” » stock + reminder updated."),
        ("Track", "“Aaj kitne paise aaye?” · “Who hasn't paid me yet?” · “Kitna stock bacha?”"),
        ("Remind", "Voice-built payment reminders and customer follow-ups."),
        ("Protect", "“Collect request accept karo” » instant spoken scam warning. Never auto-approves."),
    ]
    cw, ch, gap = 272, 118, 16
    for i, (t, body) in enumerate(steps):
        col, row = i % 3, i // 3
        x = M + col * (cw + gap)
        cy = y - 24 - row * (ch + 14) - ch
        c.setFillColor(BG if row == 0 else WHITE)
        c.setStrokeColor(LINE)
        c.roundRect(x, cy, cw, ch, 14, fill=1, stroke=1)
        c.setFillColor(BLUE)
        c.circle(x + 26, cy + ch - 26, 13, fill=1, stroke=0)
        c.setFillColor(WHITE)
        c.setFont(FONTB, 13)
        n = str(i + 1)
        c.drawString(x + 26 - pdfmetrics.stringWidth(n, FONTB, 13) / 2, cy + ch - 31, n)
        c.setFillColor(INK)
        c.setFont(FONTB, 15)
        c.drawString(x + 48, cy + ch - 31, t)
        para(c, body, x + 16, cy + ch - 54, cw - 32, size=11, color=INK2, leading=15)

    # note strip (below row 1)
    ny = y - 24 - (ch + 14) - ch - 50
    c.setFillColor(BLUE_SOFT)
    c.setStrokeColor(HexColor("#b2ccff"))
    c.roundRect(M, ny, W - 2 * M, 40, 10, fill=1, stroke=1)
    c.setFillColor(BLUE_DK)
    c.setFont(FONTB, 11.5)
    c.drawString(M + 16, ny + 14,
                 "Same engine for voice, big on-screen buttons or typing — "
                 "so low-connectivity and low-literacy users never get stuck.")
    c.showPage()


def s06_prototype(c):
    y = slide(c, 6, "What we built", "A working prototype — not a mockup",
              "One core flow works end to end in the browser: speak » understand » confirm » act.")

    lw = 430
    yy = section_label(c, M, y - 6, "Working today")
    for t in [
        "Speech-to-text + spoken replies (Hindi / Bengali / English)",
        "Payments with contact disambiguation and full read-back",
        "Orders that update inventory and set delivery reminders",
        "Earnings, dues and stock answers with visual summaries",
        "Simulated UPI PIN screen — real PIN never requested or stored",
        "Fraud shield for collect requests; fallback buttons after 2 failed tries",
    ]:
        yy = check_item(c, M, yy, t, lw)

    # no-mic note
    c.setFillColor(BLUE_SOFT)
    c.setStrokeColor(HexColor("#b2ccff"))
    c.roundRect(M, 56, lw, 64, 12, fill=1, stroke=1)
    c.setFillColor(BLUE_DK)
    c.setFont(FONTB, 12)
    c.drawString(M + 16, 96, "No microphone? No problem.")
    c.setFillColor(INK2)
    c.setFont(FONT, 11)
    c.drawString(M + 16, 76, "Type it or tap big buttons — same conversation engine.")

    rx = M + lw + 34
    rw = W - M - rx
    # demo card
    c.setFillColor(BLUE)
    c.roundRect(rx, y - 186, rw, 172, 14, fill=1, stroke=0)
    c.setFillColor(WHITE)
    c.setFont(FONTB, 16)
    c.drawString(rx + 18, y - 46, "Try it in 30 seconds")
    c.setFont(FONT, 12)
    c.setFillColor(HexColor("#dbe6ff"))
    for i, line in enumerate([
        "1. Tap the mic (or a chip):",
        "   “Ramesh ko 500 rupaye bhejo”",
        "2. Pick Ramesh Kumar — hear the read-back",
        "3. Haan » demo PIN » payment success",
    ]):
        c.drawString(rx + 18, y - 78 - i * 22, line)

    # stack card
    c.setFillColor(WHITE)
    c.setStrokeColor(LINE)
    c.roundRect(rx, y - 320, rw, 126, 14, fill=1, stroke=1)
    c.setFillColor(INK)
    c.setFont(FONTB, 13)
    c.drawString(rx + 18, y - 220, "Prototype stack")
    para(c, "Mobile-first web app · Web Speech API · lightweight multilingual "
            "intent parser (Hinglish / Banglish / English) · realistic sample data. "
            "Public repo, no secret keys.",
         rx + 18, y - 242, rw - 36, size=11.5, color=INK2, leading=16)
    c.showPage()


def s07_safety(c):
    y = slide(c, 7, "Trust & safety", "Money is sacred — we treat it that way",
              "Every rule from the brief is enforced in code, not just in copy.")

    lw = 440
    yy = section_label(c, M, y - 6, "Our promises", GREEN)
    for t in [
        "Never ask for, record or store a real UPI PIN",
        "Read back recipient, amount and account before any payment",
        "Explicit Haan/Nahi — never execute on uncertain speech input",
        "Extra confirmation for every payment above ₹5,000",
        "Two unclear attempts » large on-screen buttons instead of guessing",
    ]:
        yy = check_item(c, M, yy, t, lw, color=GREEN)

    # confirm-loop card (fills left column)
    fy = 56
    c.setFillColor(BG)
    c.setStrokeColor(LINE)
    c.roundRect(M, fy, lw, 118, 14, fill=1, stroke=1)
    c.setFillColor(INK)
    c.setFont(FONTB, 12.5)
    c.drawString(M + 16, fy + 94, "How every payment feels")
    px = M + 16
    for t, bg, fg in [("1 Speak", BLUE_SOFT, BLUE_DK),
                      ("2 Read-back", GREEN_BG, GREEN),
                      ("3 Haan / Nahi", AMBER_BG, AMBER),
                      ("4 Done", PURPLE_BG, PURPLE)]:
        px += pill(c, px, fy + 52, t, fg, bg, size=11, h=28) + 8
    c.setFillColor(INK2)
    c.setFont(FONT, 11)
    c.drawString(M + 16, fy + 24, "Shown in large text and spoken aloud — every single time.")

    rx = M + lw + 34
    rw = W - M - rx
    # fraud card
    c.setFillColor(RED_BG)
    c.setStrokeColor(HexColor("#fecdca"))
    c.roundRect(rx, y - 160, rw, 146, 14, fill=1, stroke=1)
    c.setFillColor(RED)
    c.setFont(FONTB, 14)
    c.drawString(rx + 18, y - 38, "Scam shield, spoken out loud")
    c.setFont(FONTI, 13)
    c.setFillColor(HexColor("#912018"))
    c.drawString(rx + 18, y - 66, "“Yeh paise maangne wala request hai,")
    c.drawString(rx + 18, y - 86, "bhejne wala nahi. Dhyan se!”")
    para(c, "Suspicious collect requests are intercepted with a warning in the user's "
            "language. BolSaathi never approves a transaction on its own.",
         rx + 18, y - 114, rw - 36, size=11, color=HexColor("#912018"), leading=15)

    # high value card
    c.setFillColor(AMBER_BG)
    c.setStrokeColor(HexColor("#fedf89"))
    c.roundRect(rx, y - 320, rw, 144, 14, fill=1, stroke=1)
    c.setFillColor(AMBER)
    c.setFont(FONTB, 14)
    c.drawString(rx + 18, y - 204, "High-value double-check")
    para(c, "Anything above ₹5,000 is stated twice and needs a second confirmation. "
            "Amounts and names are never inferred from unclear audio — the assistant "
            "simply asks you to repeat.",
         rx + 18, y - 230, rw - 36, size=11.5, color=HexColor("#93370d"), leading=16)
    c.showPage()


def s08_dependencies(c):
    y = slide(c, 8, "What it depends on", "Honest dependencies",
              "The demo runs standalone. Here's exactly what it needs — now and in production.")

    colw = (W - 2 * M - 24) / 2
    chh = 214
    top = y - 14
    bot = top - chh

    # prototype col
    x1 = M
    c.setFillColor(BG)
    c.setStrokeColor(LINE)
    c.roundRect(x1, bot, colw, chh, 14, fill=1, stroke=1)
    c.setFillColor(INK)
    c.setFont(FONTB, 15)
    c.drawString(x1 + 18, top - 30, "Prototype (demo submission)")
    c.setFillColor(MUTED)
    c.setFont(FONT, 10.5)
    c.drawString(x1 + 18, top - 48, "No secret keys · runs on sample data")
    yy = top - 76
    for t in [
        "Chrome/Edge with Web Speech API (Android or desktop)",
        "Microphone permission + internet for speech recognition",
        "Local mock data: contacts, stock, orders, transactions",
        "Simulated UPI step — labelled clearly, no real money",
        "Text-to-speech replies (falls back to large text)",
    ]:
        yy = check_item(c, x1 + 18, yy, t, colw - 36, size=11.5, color=BLUE)

    # production col
    x2 = M + colw + 24
    c.setFillColor(PURPLE_BG)
    c.setStrokeColor(HexColor("#d9d6fe"))
    c.roundRect(x2, bot, colw, chh, 14, fill=1, stroke=1)
    c.setFillColor(PURPLE)
    c.setFont(FONTB, 15)
    c.drawString(x2 + 18, top - 30, "Production (for real payments)")
    c.setFillColor(HexColor("#5f3dc4"))
    c.setFont(FONT, 10.5)
    c.drawString(x2 + 18, top - 48, "Phase-in — none of it blocks the pilot")
    yy = top - 76
    for t in [
        "UPI via a licensed PSP / bank partner (NPCI rails)",
        "KYC'd merchant UPI ID; PIN stays in bank's secure UI",
        "Indian-language ASR + TTS tuned for real accents",
        "Encrypted record sync with consent (DPDP-aware)",
        "2G mode: cached replies, SMS reminder fallback",
    ]:
        yy = check_item(c, x2 + 18, yy, t, colw - 36, size=11.5, color=PURPLE)

    # design-principle note
    c.setFillColor(WHITE)
    c.setStrokeColor(LINE)
    c.roundRect(M, 46, W - 2 * M, 54, 10, fill=1, stroke=1)
    c.setFillColor(INK)
    c.setFont(FONTB, 11)
    c.drawString(M + 16, 80,
                 "Design principle: the voice experience stays useful even when every "
                 "production dependency is unavailable —")
    c.setFillColor(INK2)
    c.setFont(FONT, 11)
    c.drawString(M + 16, 62,
                 "that's why the mic, the big buttons and the typing bar all share one engine.")
    c.showPage()


def s09_impact(c):
    y = slide(c, 9, "Impact", "How we'll know it worked",
              "Clear, measurable targets for the first year — not vanity metrics.")

    kpis = [
        ("60%", "of new users complete a payment independently in week one", BLUE),
        ("50%", "fewer wrong-recipient / wrong-amount errors vs a typing flow", GREEN),
        ("30%", "of users reject suspicious collect requests after the warning", AMBER),
        ("40%", "return within 30 days to make another payment", PURPLE),
    ]
    cw, gap = (W - 2 * M - 3 * 14) / 4, 14
    for i, (v, label, col) in enumerate(kpis):
        x = M + i * (cw + gap)
        stat_card(c, x, y - 150, cw, 136, v, label, accent=col, vsize=34)

    yy = y - 186
    lw = 470
    yy = section_label(c, M, yy, "Scale & quality signals")
    bullets(c, M, yy, [
        "100,000 users in year 1, Hindi belt first, then Bengal and pan-India",
        "Successful voice commands, accurately recorded orders, inventory updates",
        "User satisfaction from first-time and low-literacy users specifically",
        "Register-based shops moving daily hisaab into the app",
    ], lw)

    rx = M + lw + 34
    rw = W - M - rx
    # change card
    c.setFillColor(GREEN_BG)
    c.setStrokeColor(HexColor("#abefc6"))
    c.roundRect(rx, 44, rw, 160, 14, fill=1, stroke=1)
    c.setFillColor(GREEN)
    c.setFont(FONTB, 14)
    c.drawString(rx + 18, 180, "The change, in one line")
    para(c, "From paper register to voice: payments, orders, stock and dues — "
            "run safely in their own language, hands still on the work.",
         rx + 18, 156, rw - 36, size=12.5, color=HexColor("#05603a"), leading=18)
    c.setFillColor(WHITE)
    c.roundRect(rx + 18, 56, rw - 36, 40, 10, fill=1, stroke=0)
    c.setFillColor(GREEN)
    c.setFont(FONTB, 11.5)
    c.drawString(rx + 32, 71, "Less effort · fewer errors · more confidence")
    c.showPage()


def s10_risks(c):
    y = slide(c, 10, "Risks", "What could go wrong — and our answer",
              "We named the hard problems first, because trust is the product.")

    rows = [
        ("ASR accuracy: accents, mixed languages, noisy markets",
         "Spoken read-back + clarification prompts + never guess money; large-button "
         "fallback after two unclear attempts; accent-specific tuning in production."),
        ("Someone nearby overhears or spoofs a command",
         "PIN never spoken or stored; authentication only in the bank's secure UI; "
         "explicit confirmation on every transaction; high-value double-check."),
        ("Users fear the app because they fear mistakes",
         "Every action is reversible until Haan/Nahi; success/failure shown in large "
         "text; friendly, patient tone with zero jargon."),
        ("Dependency on connectivity and phones",
         "Same engine works typed or button-driven; SMS reminder fallback; "
         "lightweight page for entry-level Android."),
    ]
    # header
    c.setFillColor(MUTED)
    c.setFont(FONTB, 10.5)
    c.drawString(M, y - 16, "RISK")
    c.drawString(M + 350, y - 16, "MITIGATION")

    rh, step, top0 = 66, 74, y - 30
    for i, (risk, mit) in enumerate(rows):
        top = top0 - i * step
        yy = top - rh
        c.setFillColor(WHITE)
        c.setStrokeColor(LINE)
        c.roundRect(M, yy, W - 2 * M, rh, 12, fill=1, stroke=1)
        c.setFillColor(RED)
        c.roundRect(M, yy, 6, rh, 3, fill=1, stroke=0)
        # risk
        c.setFillColor(INK)
        c.setFont(FONTB, 12)
        ty = top - 20
        for ln in wrap(risk, FONTB, 12, 300):
            c.drawString(M + 18, ty, ln)
            ty -= 16
        # mitigation
        c.setFillColor(GREEN)
        c.setFont(FONTB, 11)
        c.drawString(M + 350, top - 20, "»")
        c.setFillColor(INK2)
        c.setFont(FONT, 11.5)
        ty = top - 20
        for ln in wrap(mit, FONT, 11.5, W - 2 * M - 350 - 40):
            c.drawString(M + 368, ty, ln)
            ty -= 15.5
    c.showPage()


def s11_launch(c):
    y = slide(c, 11, "Launch plan", "From one market to all of India",
              "Start where the problem is sharpest and the languages are closest to home — "
              "prove safety, then scale.")

    phases = [
        (BLUE, "Phase 1 · Months 1–3", "Pilot in the Hindi belt",
         ["1,000 vendors in Jharkhand, Bihar & eastern UP",
          "Onboard via self-help groups, local mobile shops & mandis",
          "Manual assist line for first-time users",
          "Fix ASR on real accents and market noise"]),
        (PURPLE, "Phase 2 · Months 4–6", "Bengal & Banglish belt",
         ["Kolkata fringe + tier-2 Bengal towns",
          "Bengali-English code-switching hardened",
          "UPI sandbox » licensed PSP integration",
          "Reminders via SMS for feature phones"]),
        (GREEN, "Phase 3 · Months 7–12", "Scale to 100,000",
         ["Referral loops: “ek dukaan, ek saathi”",
          "Expand to MP, UP west, Odisha, Assam",
          "Arts & home-entrepreneur cohorts",
          "Publish safety & accuracy report card"]),
    ]
    cw, gap = (W - 2 * M - 2 * 18) / 3, 18
    top = y - 30
    ch = 300

    c.setStrokeColor(LINE)
    c.setLineWidth(3)
    c.line(M + 20, top + 26, W - M - 20, top + 26)

    for i, (col, kicker, title, items) in enumerate(phases):
        x = M + i * (cw + gap)
        c.setFillColor(col)
        c.circle(x + 24, top + 26, 9, fill=1, stroke=0)
        c.setFillColor(WHITE)
        c.circle(x + 24, top + 26, 3.5, fill=1, stroke=0)
        cy = top - ch + 10
        c.setFillColor(WHITE)
        c.setStrokeColor(LINE)
        c.roundRect(x, cy, cw, ch, 14, fill=1, stroke=1)
        c.setFillColor(col)
        c.roundRect(x, cy + ch - 8, cw, 8, 4, fill=1, stroke=0)
        c.setFillColor(col)
        c.setFont(FONTB, 10.5)
        c.drawString(x + 16, cy + ch - 32, kicker.upper())
        c.setFillColor(INK)
        c.setFont(FONTB, 15)
        c.drawString(x + 16, cy + ch - 54, title)
        yy = cy + ch - 82
        for it in items:
            c.setFillColor(col)
            c.circle(x + 19, yy + 3.5, 2.6, fill=1, stroke=0)
            c.setFillColor(INK2)
            c.setFont(FONT, 11)
            for ln in wrap(it, FONT, 11, cw - 44):
                c.drawString(x + 30, yy, ln)
                yy -= 15
            yy -= 8

    c.setFillColor(BLUE_SOFT)
    c.setStrokeColor(HexColor("#b2ccff"))
    c.roundRect(M, 54, W - 2 * M, 44, 10, fill=1, stroke=1)
    c.setFillColor(BLUE_DK)
    c.setFont(FONTB, 11.5)
    c.drawString(M + 16, 70, "Gate to each phase: safety KPIs met (read-back adherence, error rate, "
                             "scam-rejection) — growth never outruns trust.")
    c.showPage()


def s12_close(c):
    c.setFillColor(BLUE)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.setFillColor(BLUE_DK)
    c.circle(80, 80, 140, fill=1, stroke=0)
    c.setFillColor(HexColor("#2f66e4"))
    c.circle(W - 70, H - 70, 130, fill=1, stroke=0)

    c.setFillColor(HexColor("#c7d7ff"))
    c.setFont(FONTB, 12)
    c.drawString(M, H - 96, "WHAT WE NEED NEXT")

    c.setFillColor(WHITE)
    c.setFont(FONTB, 36)
    c.drawString(M, H - 146, "Pilot partners.")
    c.drawString(M, H - 190, "UPI sandbox access.")
    c.drawString(M, H - 234, "Mentors who've scaled Bharat products.")

    items = [
        "SHG networks, mandi associations & local mobile shops for onboarding",
        "A bank / PSP sponsor to move from simulated UPI to live rails",
        "Voice & vernacular reviewers to keep the safety bar high",
    ]
    yy = H - 290
    for t in items:
        c.setFillColor(HexColor("#8fb0ff"))
        c.circle(M + 4, yy + 4, 3.5, fill=1, stroke=0)
        c.setFillColor(WHITE)
        c.setFont(FONT, 13.5)
        c.drawString(M + 18, yy, t)
        yy -= 30

    c.setFillColor(WHITE)
    c.roundRect(M, 74, W - 2 * M, 96, 16, fill=1, stroke=0)
    c.setFillColor(BLUE)
    c.setFont(FONTB, 18)
    c.drawString(M + 24, 132, "Make voice the way small India does business —")
    c.drawString(M + 24, 106, "not an accessibility afterthought.")
    c.setFillColor(MUTED)
    c.setFont(FONT, 11)
    c.drawString(M + 24, 86, "BolSaathi · Round 2 submission · Deep & Dhrubajyoti Barman")
    c.setFillColor(HexColor("#a9c1ff"))
    c.setFont(FONTB, 12)
    c.drawRightString(W - M - 24, 86, "Thank you — ab boliye!")
    c.showPage()


def main():
    path = os.path.join(HERE, "BolSaathi_Pitch_Deck.pdf")
    c = canvas.Canvas(path, pagesize=(W, H))
    c.setTitle("BolSaathi — Pitch Deck (Round 2)")
    c.setAuthor("BolSaathi Team")
    c.setSubject("Voice-First AI Business and Payment Assistant")

    s01_cover(c)
    s02_problem(c)
    s03_users(c)
    s04_why_voice(c)
    s05_flow(c)
    s06_prototype(c)
    s07_safety(c)
    s08_dependencies(c)
    s09_impact(c)
    s10_risks(c)
    s11_launch(c)
    s12_close(c)

    c.save()
    print("wrote", path)


if __name__ == "__main__":
    main()
