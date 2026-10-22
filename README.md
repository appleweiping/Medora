# Medora

[![ci](https://github.com/appleweiping/medora/actions/workflows/ci.yml/badge.svg)](https://github.com/appleweiping/medora/actions/workflows/ci.yml)

Medora turns a Dexcom Clarity or FreeStyle Libre CSV export into a one-page glucose report you can print for a doctor's visit. It runs in the browser and never uploads the file.

**Try it:** [appleweiping.github.io/medora](https://appleweiping.github.io/medora/) · [open the demo report](https://appleweiping.github.io/medora/?demo=dexcom) (made-up data)

![Report for the synthetic Dexcom sample](docs/report.png)

The printed version fits on one Letter or A4 page ([preview](docs/print-summary.png)).

## Why

CGM apps are good at showing today's curve. At a clinic visit the conversation is usually about the last two weeks: how much time was spent in range, when the lows happen, whether there is a pattern after dinner. Those numbers have a standard form (the international consensus on time in range and the AGP-style daily profile), but getting them on paper means logging into the manufacturer's portal, and the layout differs between Dexcom and Libre.

I wanted a single page I could build from the raw export of either device, without sending the data anywhere. The whole site is static HTML and JavaScript; the CSV is parsed in the tab you open it in.

## What the report shows

For the most recent 14 days (or 7/30/90/all):

| | How it is computed |
|---|---|
| Time in ranges | Share of readings below 54, 54–69, 70–180, 181–250 and above 250 mg/dL (3.0 / 3.9 / 10.0 / 13.9 mmol/L), the bands from Battelino et al., *Diabetes Care* 2019 |
| Mean glucose, SD, CV | CV = SD / mean, with the sample standard deviation |
| GMI | 3.31 + 0.02392 × mean glucose in mg/dL (Bergenstal et al., *Diabetes Care* 2018) |
| Sensor active | readings × typical interval ÷ length of the period |
| Episodes | runs of at least 15 minutes below 70 and below 54 mg/dL |
| Glucose by time of day | all days overlaid on a 24-hour axis; 5th, 25th, 50th, 75th and 95th percentiles in 15-minute steps, each using readings within ±30 minutes |
| What stands out | plain sentences about where lows and highs cluster in the day, gaps in the data and high variability |

Each number is shown next to the consensus goal for most adults with type 1 or type 2 diabetes (for example time in range above 70%, below 70 mg/dL under 4%). The page says that a clinician may set different goals.

There is also a day-by-day strip of small charts on screen, and an optional section that asks a language model to draft questions for the visit (see below).

## Supported exports

| Source | How to get it | What Medora reads |
|---|---|---|
| Dexcom Clarity (patient or clinic) | Clarity web app → Export | header row `Index, Timestamp (YYYY-MM-DDThh:mm:ss), Event Type, …, Glucose Value (mg/dL)`; rows with Event Type `EGV`; `Low`/`High` are kept as out-of-range readings |
| LibreView (FreeStyle Libre 1/2/3) | LibreView → Download glucose data | header `Device, Serial Number, Device Timestamp, Record Type, Historic Glucose mg/dL, Scan Glucose mg/dL, …`; Record Type `0` (automatic readings) only, scans are ignored |

Both mg/dL and mmol/L files work, and the report stays in the file's units. LibreView writes dates in the account's locale (`10-23-2026 07:45 PM` in the US, `23-10-2026 19:45` in Europe); Medora works out the order from the data and warns when every date is ambiguous. Names, dates of birth and serial numbers in the file are never read into the report.

I do not have real exports to share, so the parsers are tested against hand-made fixtures that copy the published column layouts ([`tests/fixtures`](tests/fixtures)), and the demo uses synthetic data from [`src/lib/cgm/synthetic.ts`](src/lib/cgm/synthetic.ts). If your export does not load, please open an issue with the header row (no readings needed).

## Run it locally

Requires Node 20+.

```bash
git clone https://github.com/appleweiping/medora && cd medora
npm install
npm run dev          # http://localhost:3000, then load a CSV or click a sample
```

The same numbers in a terminal:

```text
$ npm run report -- public/samples/dexcom-clarity-sample.csv
Dexcom G7 Mobile App (dexcom-clarity), 2026-10-08 to 2026-10-21, 4007 readings every 5 min
CGM active      99.4%
mean glucose    161 mg/dL
GMI             7.2%
CV              27.6%
Very high  > 250          4.5%
High       181–250       23.0%
In range   70–180        71.3%
Low        54–69          0.4%
Very low   < 54           0.8%
episodes below 70 mg/dL: 3, below 54 mg/dL: 3
- 100% of readings below 70 mg/dL were overnight (00:00–06:00).
- 3 episodes below 54 mg/dL lasting 15 minutes or longer.
- Readings were above 180 mg/dL 44% of the time in the evening (18:00–24:00), compared with 28% over the whole day.
- Longest stretch without readings: 2 h 10 min, starting 2026-10-17 13:55.
```

`npm run samples` regenerates the two sample files. `npm run build` writes a static site to `out/`; the GitHub Pages workflow builds it with `PAGES_BASE_PATH=/medora`.

## Optional: questions drafted by a language model

Collapsed by default. If you paste an OpenAI-compatible endpoint, model name and your own API key, Medora sends the summary numbers and the "what stands out" sentences (never the readings or dates; the exact JSON is shown before you send) and asks for three to five questions to bring to the visit. The key lives only in the page's memory. The answer is checked with a few regular expressions, and anything that looks like an insulin or medication change, a diagnosis or "this is nothing to worry about" is withheld instead of shown. Regexes miss things, so treat the output as a draft.

## Limits

- **Not a medical device.** The report describes past readings. It does not diagnose anything or suggest treatment changes.
- Times are the device's local clock as written in the export; there is no time-zone or daylight-saving handling.
- Only glucose is read. Insulin, carbs and events in the export are ignored.
- Libre 1/2 historic data has one reading every 15 minutes, so short lows can be missed or shortened.
- The goals shown are the general adult targets; pregnancy, older or high-risk adults and children have different ones.

## Why not something that already exists?

- **Dexcom Clarity and LibreView** already make AGP reports as PDFs. Use them if you have one device and are happy with the portal; Medora gives the same layout for either device, works from the CSV you already downloaded and can be read offline.
- **Tidepool** and **Nightscout** are full data platforms: an account and uploader, or a server you host. Medora is one static page with no account.

## History

This repository started as a much larger "AI health record" prototype (Prisma, workflow runners, text-note ingestion). It had no real data path, so I replaced it with this focused tool. The old code is on the [`archive/notes-prototype`](https://github.com/appleweiping/medora/tree/archive/notes-prototype) branch.

## Development

```bash
npm test          # vitest: parsers, metrics, observations, safety screen
npm run typecheck
```

MIT licence.
