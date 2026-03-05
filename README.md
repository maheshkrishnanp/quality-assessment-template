# Assessment Web (Next.js)

This is a small Next.js TypeScript app implementing the assessment requested in Requirements.txt.

Quick start:

1. Install dependencies

```bash
npm install
```

2. Run development server

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

Notes:
- Top dropdowns (Year, Quarter, Country, Region) are required before starting.
- There are 5 sections with 6 questions each (30 total sample questions).
- Even question ids allow multi-select; odd ids allow single select.
- For odd ids, if the second option is chosen, comment is mandatory.
- Results are stored in `sessionStorage` and shown on the results page after submit.
