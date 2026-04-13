# CFG ↔ PDA Visualizer
### Roll No: 2024UCM2598 | TAFL Project 2026

A web application that demonstrates conversion between **Context-Free Grammars (CFG)** and **Pushdown Automata (PDA)** with step-by-step visualizations and state diagrams.

## Features

- **CFG → PDA Conversion** (6 steps):
  1. Initialize PDA (3 states: q0, q1, q2)
  2. Add initialization transition
  3. Add variable expansion transitions
  4. Add terminal matching transitions
  5. Add accepting transition
  6. Complete PDA

- **PDA → CFG Conversion** (5 steps):
  1. Create CFG variables [p,A,q]
  2. Add start productions
  3. Add pop transition productions
  4. Add push transition productions
  5. Complete CFG

- **SVG State Diagrams** for each step (new transitions highlighted in amber)
- **Transition tables** with NEW badges
- **Step navigation** with progress dots
- **Custom inputs** for both CFG and PDA

---

## Deployment on Vercel (with Roll Number in URL)

### Step 1: Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit - CFG PDA Visualizer 2024UCM2598"
git remote add origin https://github.com/YOUR_USERNAME/cfg-pda-2024ucm2598.git
git push -u origin main
```

### Step 2: Deploy to Vercel

1. Go to [vercel.com](https://vercel.com) and log in
2. Click **"New Project"**
3. Import your GitHub repository
4. **IMPORTANT: Set Project Name to `2024ucm2598-cfg-pda`**
   - This gives you URL: `https://2024ucm2598-cfg-pda.vercel.app`
5. Click **Deploy**

### Alternative URL formats:
- `2024ucm2598-cfg-pda.vercel.app`
- `cfg-pda-2024ucm2598.vercel.app`
- `tafl-2024ucm2598.vercel.app`

---

## Local Development

```bash
npm install
npm run dev
# Open http://localhost:3000
```

## Build for Production

```bash
npm run build
npm start
```

---

## Tech Stack
- **Next.js 14** (React framework)
- **Pure CSS** (no external UI library)
- **SVG** for state diagrams
- **Google Fonts** (Playfair Display, DM Sans, JetBrains Mono)
