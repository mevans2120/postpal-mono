import type { DayContent } from '../../schema';

export const day01: DayContent = {
  "eyebrow": "DAY 1 · MORNING CHECK-IN",
  "heroFull": "Cramping is usually strongest on day 1. <em>It's the procedure working, and it usually eases from here.</em>",
  "heroShort": "Cramping is usually strongest on day 1<em>…</em>",
  "chips": [
    "Nothing new",
    "Cramping is intense",
    "Fever or chills",
    "Nausea",
    "Something else…"
  ],
  "feel": [
    {
      "body": "<b>Cramping in waves, like a strong period or early labor.</b> This is the embolization working. Your medicines are scheduled to stay ahead of it. A heating pad can help.",
      "note": "Carrie, PA-C — \"Day 1 is the day the schedule matters most.\""
    },
    {
      "body": "<b>Keep checking the puncture site.</b> A small bruise is normal. Firm pressure for 15 minutes if it oozes, then call us."
    }
  ],
  "turn": "your first night",
  "back": null,
  "notYet": "driving <b>24h</b> · alcohol <b>24h</b> · big decisions <b>24h</b> · an adult stays with you <b>today</b>",
  "meds": {
    "k": "SO FAR",
    "line": "2 of 7 doses taken · next: ibuprofen 800 at 1:00",
    "sheet": "medrail"
  },
  "ahead": [
    {
      "k": "TOMORROW",
      "v": "Dressing comes off — and your first shower"
    },
    {
      "k": "FEB 26",
      "v": "Telehealth with Carrie, PA-C (day 14)",
      "details": true
    }
  ],
  "next": {
    "label": "Ibuprofen 800",
    "sub": "in 40 min",
    "tone": "clay",
    "sheet": "medrail"
  },
  "medrail": {
    "title": "Your medicines · day 1",
    "groups": [
      {
        "label": "THIS MORNING",
        "rows": [
          [
            "8:00",
            "Cyclobenzaprine 10",
            "taken 8:10 ✓"
          ],
          [
            "8:00",
            "Ibuprofen 800",
            "taken 8:10 ✓"
          ]
        ],
        "done": true
      },
      {
        "label": "NEXT · IN 40 MIN",
        "rows": [
          [
            "1:00",
            "Ibuprofen 800|take with food",
            "LOG"
          ]
        ],
        "now": true
      },
      {
        "label": "LATER TODAY",
        "rows": [
          [
            "6:00",
            "Ibuprofen 800",
            ""
          ],
          [
            "9:00",
            "Cyclobenzaprine 10 + stool softener",
            ""
          ]
        ]
      },
      {
        "label": "IF YOU NEED MORE",
        "rows": [
          [
            "PRN",
            "Hydromorphone 1–2|for breakthrough pain",
            "ok again now"
          ],
          [
            "PRN",
            "Zofran|for nausea",
            "available"
          ]
        ]
      }
    ],
    "meter": [
      0,
      4000,
      "TYLENOL TODAY"
    ],
    "quiet": "After the 9:00 doses, nothing until morning. Rest.",
    "paired": "Tasha is paired and can log doses for you."
  },
  // PLACEHOLDER — needs clinic sign-off: every `usual` range below.
  "checkin": {
    "symptoms": [
      { "id": "cramping", "usual": [2, 3], "interpreter": "Cramping is intense" },
      { "id": "fever", "usual": [0, 1], "interpreter": "Fever or chills" },
      { "id": "nausea", "usual": [0, 2], "interpreter": "Nausea" },
      { "id": "tiredness", "usual": [1, 3] },
      { "id": "site" }
    ]
  },
  "interpreters": {
    "Cramping is intense": {
      "tag": "EXPECTED ON DAY 1",
      "head": "Strong, wave-like cramping is the procedure working.",
      "body": "Day 1 cramping is often like a very strong period, sometimes stronger. It fades over the next two to three days.",
      "threshold": "Your clinic's line: call if pain is <b>not controlled by your scheduled medicines</b> — that's what the PRN dose is for, and what Carrie wants to hear about."
    },
    "Fever or chills": {
      "tag": "EXPECTED ON DAY 1",
      "head": "A low fever tonight is your body responding.",
      "body": "Up to about 101°F with flu-like aches is common in the first three days.",
      "threshold": "Call if it reaches <b>101°F</b>, or comes with foul-smelling discharge."
    },
    "Nausea": {
      "tag": "EXPECTED ON DAY 1",
      "head": "Nausea is usually the medicines, not a problem.",
      "body": "The pain medicines cause it. Zofran is on your PRN list for exactly this. Small bland meals help.",
      "threshold": "Call if you <b>can't keep fluids down</b> — that one matters."
    }
  }
};
