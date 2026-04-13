import { useState } from 'react';
import Head from 'next/head';

// ═══════════════════════════════════════════════════════
//  UTILITY HELPERS
// ═══════════════════════════════════════════════════════

function cartPower(arr, n) {
  if (n === 0) return [[]];
  const sub = cartPower(arr, n - 1);
  return arr.flatMap(a => sub.map(s => [a, ...s]));
}

function formatPush(push) {
  return push && push.length > 0 ? push.join(' ') : 'ε';
}

function parsePushStr(str) {
  if (!str || str.trim() === 'ε' || str.trim() === '') return [];
  return str.trim().split(/\s+/);
}

// ═══════════════════════════════════════════════════════
//  ALGORITHM: CFG → PDA (6 Steps)
// ═══════════════════════════════════════════════════════

function cfgToPdaSteps(cfg) {
  const { variables, terminals, startVar, productions } = cfg;
  const stackAlphabet = ['Z0', ...variables, ...terminals.filter(t => !variables.includes(t))];
  const basePda = { states: ['q0', 'q1', 'q2'], inputAlphabet: terminals, stackAlphabet, startState: 'q0', startStack: 'Z0', acceptStates: ['q2'] };
  const steps = [];
  const allTrans = [];
  let nextId = 0;

  // Step 1
  steps.push({
    number: 1, total: 6, title: 'Initialize PDA',
    description: 'Create a PDA with three states: q0 (start), q1 (loop), and q2 (accept). The stack alphabet Γ = V ∪ Σ ∪ {Z0} includes all variables, terminals, and the bottom-of-stack marker Z0.',
    transitions: [], newIds: [], pda: { ...basePda }
  });

  // Step 2: Initialization transition
  const tInit = { id: nextId++, from: 'q0', input: 'ε', pop: 'Z0', to: 'q1', push: [startVar, 'Z0'] };
  allTrans.push(tInit);
  steps.push({
    number: 2, total: 6, title: 'Add Initialization Transition',
    description: `Push the start symbol ${startVar} onto the stack (over Z0) and move to the loop state q1. This "seeds" the PDA to begin simulating the grammar derivation.\nδ(q0, ε, Z0) = (q1, ${startVar} Z0)`,
    transitions: [...allTrans], newIds: [tInit.id], pda: { ...basePda }
  });

  // Step 3: Production (variable expansion) transitions
  const prodTrans = productions.map(p => ({
    id: nextId++, from: 'q1', input: 'ε', pop: p.from,
    to: 'q1', push: p.to[0] === 'ε' ? [] : [...p.to]
  }));
  prodTrans.forEach(t => allTrans.push(t));
  steps.push({
    number: 3, total: 6, title: 'Add Variable Expansion Transitions',
    description: 'For each production A → α in the CFG, add an ε-transition that pops A from the stack and pushes α. This simulates a leftmost derivation step non-deterministically.',
    transitions: [...allTrans], newIds: prodTrans.map(t => t.id), pda: { ...basePda }
  });

  // Step 4: Terminal matching transitions
  const termTrans = terminals.map(a => ({
    id: nextId++, from: 'q1', input: a, pop: a, to: 'q1', push: []
  }));
  termTrans.forEach(t => allTrans.push(t));
  steps.push({
    number: 4, total: 6, title: 'Add Terminal Matching Transitions',
    description: 'For each terminal a ∈ Σ, add a transition that reads a from the input and pops a from the stack. This matches derived terminals with the actual input string.',
    transitions: [...allTrans], newIds: termTrans.map(t => t.id), pda: { ...basePda }
  });

  // Step 5: Accepting transition
  const tAccept = { id: nextId++, from: 'q1', input: 'ε', pop: 'Z0', to: 'q2', push: ['Z0'] };
  allTrans.push(tAccept);
  steps.push({
    number: 5, total: 6, title: 'Add Accepting Transition',
    description: 'When Z0 appears on top of the stack (meaning all variables/terminals have been matched), move to the accept state q2.\nδ(q1, ε, Z0) = (q2, Z0)',
    transitions: [...allTrans], newIds: [tAccept.id], pda: { ...basePda }
  });

  // Step 6: Final
  steps.push({
    number: 6, total: 6, title: 'Conversion Complete!',
    description: 'The PDA is fully constructed. It accepts exactly the same language as the original CFG — the set of all strings that can be derived from the start variable. Both models characterize Context-Free Languages.',
    transitions: [...allTrans], newIds: [], pda: { ...basePda }, isFinal: true
  });

  return steps;
}

// ═══════════════════════════════════════════════════════
//  ALGORITHM: PDA → CFG (5 Steps)
// ═══════════════════════════════════════════════════════

function pdaToCfgSteps(pda) {
  const { states, inputAlphabet, stackAlphabet, startState, startStack, acceptStates, transitions } = pda;
  const steps = [];

  // Generate triple variable names [p,A,q]
  const tripleVars = [];
  for (const p of states)
    for (const A of stackAlphabet)
      for (const q of states)
        tripleVars.push(`[${p},${A},${q}]`);

  const allVars = ['S', ...tripleVars];

  // Step 1: Create variables
  steps.push({
    number: 1, total: 5, title: 'Create CFG Variables',
    description: 'Create a variable [p, A, q] for every pair of states p, q ∈ Q and stack symbol A ∈ Γ. The variable [p, A, q] represents: "starting in state p with A on top of the stack, read some input and end in state q with A consumed."',
    cfg: { variables: allVars, terminals: inputAlphabet, startVar: 'S', productions: [] },
    newProds: [], highlights: 'vars'
  });

  // Step 2: Start productions
  const startProds = acceptStates.map(q => ({
    from: 'S', to: [`[${startState},${startStack},${q}]`]
  }));
  steps.push({
    number: 2, total: 5, title: 'Add Start Productions',
    description: `For each accepting state q ∈ F, add: S → [${startState}, ${startStack}, q]. This means the entire input can be processed by consuming the initial stack symbol ${startStack} from state ${startState} to any accepting state.`,
    cfg: { variables: allVars, terminals: inputAlphabet, startVar: 'S', productions: [...startProds] },
    newProds: startProds, highlights: 'start'
  });

  // Steps 3 & 4: Transition-based productions
  const allProds = [...startProds];
  const popProds = [];
  const pushProds = [];

  for (const t of transitions) {
    const { from: p, input: a, pop: A, to: r, push } = t;
    const inp = (a === 'ε' || a === '') ? [] : [a];

    if (!push || push.length === 0) {
      // δ(p, a, A) = (r, ε): [p,A,r] → a
      const prod = { from: `[${p},${A},${r}]`, to: inp.length > 0 ? inp : ['ε'] };
      allProds.push(prod);
      popProds.push(prod);
    } else {
      // δ(p, a, A) = (r, B1..Bm): [p,A,s] → a [r,B1,r1]...[rm-1,Bm,s]
      const m = push.length;
      const combos = cartPower(states, m);
      for (const combo of combos) {
        const rhs = [...inp];
        let prev = r;
        for (let i = 0; i < m; i++) {
          rhs.push(`[${prev},${push[i]},${combo[i]}]`);
          prev = combo[i];
        }
        const prod = { from: `[${p},${A},${combo[m - 1]}]`, to: rhs };
        allProds.push(prod);
        pushProds.push(prod);
      }
    }
  }

  steps.push({
    number: 3, total: 5, title: 'Add Pop Transition Productions',
    description: 'For each transition δ(p, a, A) = (q, ε), add production [p, A, q] → a (or ε if a=ε). These handle transitions that consume a stack symbol without pushing anything new.',
    cfg: { variables: allVars, terminals: inputAlphabet, startVar: 'S', productions: [...startProds, ...popProds] },
    newProds: popProds, highlights: 'pop'
  });

  steps.push({
    number: 4, total: 5, title: 'Add Push Transition Productions',
    description: 'For each transition δ(p, a, A) = (r, B₁B₂…Bₘ), add productions that chain state-variable triples. Each variable [rᵢ, Bᵢ, rᵢ₊₁] tracks consuming Bᵢ from state rᵢ to rᵢ₊₁.',
    cfg: { variables: allVars, terminals: inputAlphabet, startVar: 'S', productions: [...allProds] },
    newProds: pushProds.slice(0, 20), highlights: 'push'
  });

  steps.push({
    number: 5, total: 5, title: 'CFG Conversion Complete!',
    description: 'The CFG is fully constructed. It generates exactly the language accepted by the original PDA. Note: many variables may be unreachable/unproductive and can be eliminated to simplify the grammar.',
    cfg: { variables: allVars, terminals: inputAlphabet, startVar: 'S', productions: allProds },
    newProds: [], highlights: 'none', isFinal: true
  });

  return steps;
}

// ═══════════════════════════════════════════════════════
//  SVG STATE DIAGRAM — CFG→PDA (always 3 states)
// ═══════════════════════════════════════════════════════

function CFGtoPDADiagram({ transitions, newIds }) {
  const W = 560, H = 260, R = 28;
  const pos = { q0: [100, 140], q1: [280, 140], q2: [460, 140] };

  const isNew = (t) => newIds && newIds.includes(t.id);
  const q01 = transitions.filter(t => t.from === 'q0' && t.to === 'q1');
  const q11 = transitions.filter(t => t.from === 'q1' && t.to === 'q1');
  const q12 = transitions.filter(t => t.from === 'q1' && t.to === 'q2');

  const hasNew = (group) => group.some(isNew);
  const col = (group) => hasNew(group) ? '#c8943a' : '#a08060';
  const sw = (group) => hasNew(group) ? 2.5 : 1.8;

  const mkLabel = (trans, max = 2) => {
    const shown = trans.slice(0, max);
    const rest = trans.length - max;
    const parts = shown.map(t => `${t.input},${t.pop}/${formatPush(t.push)}`);
    if (rest > 0) parts.push(`+${rest} more`);
    return parts;
  };

  const MultiLabel = ({ lines, x, y, color }) => lines.map((l, i) => (
    <text key={i} x={x} y={y + i * 13} textAnchor="middle" fill={color} fontSize={10.5} fontFamily="JetBrains Mono, monospace">{l}</text>
  ));

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#a08060" />
        </marker>
        <marker id="arr-new" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#c8943a" />
        </marker>
        <marker id="arr-accept" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#2e7a4f" />
        </marker>
      </defs>

      {/* Start indicator */}
      <line x1={28} y1={140} x2={70} y2={140} stroke="#a08060" strokeWidth={2} markerEnd="url(#arr)" />
      <text x={20} y={135} textAnchor="middle" fill="#a08060" fontSize={9}>start</text>

      {/* q0 circle */}
      <circle cx={100} cy={140} r={R} fill="#fdf3e8" stroke="#a08060" strokeWidth={2} />
      <text x={100} y={140} textAnchor="middle" dy="0.35em" fill="#5c3920" fontSize={13} fontFamily="JetBrains Mono, monospace" fontWeight="500">q0</text>

      {/* q1 circle */}
      <circle cx={280} cy={140} r={R} fill="#fdf3e8" stroke="#a08060" strokeWidth={2} />
      <text x={280} y={140} textAnchor="middle" dy="0.35em" fill="#5c3920" fontSize={13} fontFamily="JetBrains Mono, monospace" fontWeight="500">q1</text>

      {/* q2 circle (double = accept) */}
      <circle cx={460} cy={140} r={R} fill="#edf7f1" stroke="#2e7a4f" strokeWidth={2} />
      <circle cx={460} cy={140} r={R - 6} fill="none" stroke="#2e7a4f" strokeWidth={1.5} />
      <text x={460} y={140} textAnchor="middle" dy="0.35em" fill="#1a5c38" fontSize={13} fontFamily="JetBrains Mono, monospace" fontWeight="500">q2</text>

      {/* q0 → q1 */}
      {q01.length > 0 && <>
        <line x1={128} y1={140} x2={249} y2={140} stroke={col(q01)} strokeWidth={sw(q01)} markerEnd={hasNew(q01) ? 'url(#arr-new)' : 'url(#arr)'} />
        <MultiLabel lines={mkLabel(q01)} x={190} y={120} color={col(q01)} />
      </>}

      {/* q1 self-loop */}
      {q11.length > 0 && <>
        <path d="M 257,114 C 228,48 332,48 303,114" fill="none" stroke={col(q11)} strokeWidth={sw(q11)} markerEnd={hasNew(q11) ? 'url(#arr-new)' : 'url(#arr)'} />
        <MultiLabel lines={mkLabel(q11, 3)} x={280} y={32} color={col(q11)} />
      </>}

      {/* q1 → q2 */}
      {q12.length > 0 && <>
        <line x1={308} y1={140} x2={429} y2={140} stroke={col(q12)} strokeWidth={sw(q12)} markerEnd={hasNew(q12) ? 'url(#arr-new)' : 'url(#arr)'} />
        <MultiLabel lines={mkLabel(q12)} x={370} y={120} color={col(q12)} />
      </>}

      {/* Labels */}
      <text x={100} y={182} textAnchor="middle" fill="#9c7b5e" fontSize={10}>start</text>
      <text x={280} y={182} textAnchor="middle" fill="#9c7b5e" fontSize={10}>loop</text>
      <text x={460} y={182} textAnchor="middle" fill="#2e7a4f" fontSize={10}>accept</text>

      {/* Legend */}
      <rect x={390} y={220} width={10} height={10} rx={2} fill="#c8943a" />
      <text x={406} y={229} fill="#7a4f2e" fontSize={10}>New transitions</text>
      <rect x={476} y={220} width={10} height={10} rx={2} fill="#a08060" />
      <text x={492} y={229} fill="#7a4f2e" fontSize={10}>Existing</text>
    </svg>
  );
}

// ═══════════════════════════════════════════════════════
//  SVG STATE DIAGRAM — Generic PDA (dynamic layout)
// ═══════════════════════════════════════════════════════

function PDAStateDiagram({ pda }) {
  if (!pda || !pda.states || pda.states.length === 0) return null;
  const { states, startState, acceptStates = [], transitions = [] } = pda;
  const n = states.length;
  const W = 560, H = 280, R = 26;
  const cx = W / 2, cy = H / 2 - 10;
  const orbitR = n === 1 ? 0 : Math.min(100, 160 / Math.max(n, 2));

  const statePos = {};
  states.forEach((s, i) => {
    const angle = (2 * Math.PI * i / n) - Math.PI / 2;
    statePos[s] = [cx + orbitR * Math.cos(angle), cy + orbitR * Math.sin(angle)];
  });

  // Group transitions
  const transMap = {};
  for (const t of transitions) {
    const key = `${t.from}||${t.to}`;
    if (!transMap[key]) transMap[key] = [];
    transMap[key].push(t);
  }

  const renderArrow = (from, to, trans) => {
    if (!statePos[from] || !statePos[to]) return null;
    const [x1, y1] = statePos[from];
    const [x2, y2] = statePos[to];
    const label = trans.slice(0, 2).map(t => `${t.input},${t.pop}/${formatPush(t.push)}`).join('; ') + (trans.length > 2 ? `…` : '');
    const isSelf = from === to;

    if (isSelf) {
      return (
        <g key={`${from}-${to}`}>
          <path d={`M ${x1 - 14},${y1 - R} C ${x1 - 50},${y1 - 80} ${x1 + 50},${y1 - 80} ${x1 + 14},${y1 - R}`}
            fill="none" stroke="#a08060" strokeWidth={1.8} markerEnd="url(#arr-gen)" />
          <text x={x1} y={y1 - 78} textAnchor="middle" fill="#7a5c3c" fontSize={9.5} fontFamily="JetBrains Mono, monospace">{label}</text>
        </g>
      );
    }

    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const ux = dx / dist, uy = dy / dist;
    const sx = x1 + ux * R, sy = y1 + uy * R;
    const ex = x2 - ux * R, ey = y2 - uy * R;
    const midX = (sx + ex) / 2 - uy * 22, midY = (sy + ey) / 2 + ux * 22;

    return (
      <g key={`${from}-${to}`}>
        <path d={`M ${sx},${sy} Q ${midX},${midY} ${ex},${ey}`}
          fill="none" stroke="#a08060" strokeWidth={1.8} markerEnd="url(#arr-gen)" />
        <text x={midX} y={midY - 8} textAnchor="middle" fill="#7a5c3c" fontSize={9.5} fontFamily="JetBrains Mono, monospace">{label}</text>
      </g>
    );
  };

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
      <defs>
        <marker id="arr-gen" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#a08060" />
        </marker>
      </defs>

      {/* Transitions */}
      {Object.entries(transMap).map(([key, trans]) => {
        const [from, to] = key.split('||');
        return renderArrow(from, to, trans);
      })}

      {/* States */}
      {states.map(s => {
        const [x, y] = statePos[s];
        const isAccept = acceptStates.includes(s);
        const isStart = s === startState;
        return (
          <g key={s}>
            {isStart && <line x1={x - R - 28} y1={y} x2={x - R - 2} y2={y} stroke="#a08060" strokeWidth={2} markerEnd="url(#arr-gen)" />}
            <circle cx={x} cy={y} r={R} fill={isAccept ? '#edf7f1' : '#fdf3e8'} stroke={isAccept ? '#2e7a4f' : '#a08060'} strokeWidth={2} />
            {isAccept && <circle cx={x} cy={y} r={R - 5} fill="none" stroke="#2e7a4f" strokeWidth={1.5} />}
            <text x={x} y={y} textAnchor="middle" dy="0.35em" fill={isAccept ? '#1a5c38' : '#5c3920'} fontSize={12} fontFamily="JetBrains Mono, monospace" fontWeight="500">{s}</text>
          </g>
        );
      })}
    </svg>
  );
}

// ═══════════════════════════════════════════════════════
//  TRANSITION LIST COMPONENT
// ═══════════════════════════════════════════════════════

function TransitionList({ transitions, newIds = [], maxShow = 12 }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? transitions : transitions.slice(0, maxShow);
  const hidden = transitions.length - maxShow;

  if (transitions.length === 0) {
    return <p style={{ color: 'var(--text3)', fontSize: 13, fontStyle: 'italic' }}>No transitions yet.</p>;
  }

  return (
    <div>
      {shown.map(t => {
        const isN = newIds.includes(t.id);
        return (
          <div key={t.id} className={`prod-row${isN ? ' new' : ''}`}>
            <span className="sym variable">{t.from}</span>
            <span className="arrow">,</span>
            <span className="sym">{t.input}</span>
            <span className="arrow">,</span>
            <span className="sym">{t.pop}</span>
            <span className="arrow">→</span>
            <span className="sym variable">{t.to}</span>
            <span className="arrow">,</span>
            <span className="sym">{formatPush(t.push)}</span>
            {isN && <span className="new-badge">NEW</span>}
          </div>
        );
      })}
      {!showAll && hidden > 0 && (
        <button onClick={() => setShowAll(true)} style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 12, cursor: 'pointer', padding: '4px 0' }}>
          + show {hidden} more transitions
        </button>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
//  PRODUCTION LIST COMPONENT
// ═══════════════════════════════════════════════════════

function ProductionList({ productions, newProds = [], maxShow = 15 }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? productions : productions.slice(0, maxShow);
  const hidden = productions.length - maxShow;
  const newSet = new Set(newProds.map(p => `${p.from}→${p.to.join(' ')}`));

  if (productions.length === 0) {
    return <p style={{ color: 'var(--text3)', fontSize: 13, fontStyle: 'italic' }}>No productions yet.</p>;
  }

  const renderSym = (s, key) => {
    const isEps = s === 'ε';
    const isTriple = s.startsWith('[');
    const isTerminal = s.length === 1 && s === s.toLowerCase() && !isTriple;
    return (
      <span key={key} className={`sym ${isEps ? 'epsilon' : isTerminal ? 'terminal' : 'variable'}`}
        style={{ fontSize: isTriple ? 11 : undefined, padding: isTriple ? '1px 3px' : undefined }}>
        {s}
      </span>
    );
  };

  return (
    <div>
      {shown.map((p, i) => {
        const key = `${p.from}→${p.to.join(' ')}`;
        const isN = newSet.has(key);
        return (
          <div key={i} className={`prod-row${isN ? ' new' : ''}`}>
            {renderSym(p.from, 'from')}
            <span className="arrow">→</span>
            {p.to.map((s, j) => renderSym(s, j))}
            {isN && <span className="new-badge">NEW</span>}
          </div>
        );
      })}
      {!showAll && hidden > 0 && (
        <button onClick={() => setShowAll(true)} style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 12, cursor: 'pointer', padding: '4px 0' }}>
          + show {hidden} more productions
        </button>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
//  PDA FORMAL DEFINITION CARD
// ═══════════════════════════════════════════════════════

function PDAInfoCard({ pda }) {
  if (!pda) return null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 12 }}>
      {[
        ['States Q', pda.states?.join(', ')],
        ['Input Σ', pda.inputAlphabet?.join(', ')],
        ['Stack Γ', pda.stackAlphabet?.join(', ')],
        ['Start q₀', pda.startState],
        ['Start Stack', pda.startStack],
        ['Accept F', pda.acceptStates?.join(', ')],
      ].map(([label, val]) => (
        <div key={label} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text3)', marginBottom: 3 }}>{label}</div>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, color: 'var(--text)' }}>{val || '—'}</div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
//  CFG FORMAL DEFINITION CARD
// ═══════════════════════════════════════════════════════

function CFGInfoCard({ cfg }) {
  if (!cfg) return null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 12 }}>
      {[
        ['Variables V', cfg.variables?.slice(0, 5).join(', ') + (cfg.variables?.length > 5 ? '…' : '')],
        ['Terminals Σ', cfg.terminals?.join(', ')],
        ['Start S', cfg.startVar],
      ].map(([label, val]) => (
        <div key={label} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text3)', marginBottom: 3 }}>{label}</div>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, color: 'var(--text)' }}>{val || '—'}</div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
//  CFG INPUT FORM
// ═══════════════════════════════════════════════════════

const DEFAULT_CFG = {
  variables: 'S, A',
  terminals: 'a, b',
  startVar: 'S',
  productions: [
    { from: 'S', to: 'a A b' },
    { from: 'A', to: 'a A' },
    { from: 'A', to: 'ε' },
  ]
};

function CFGForm({ onConvert }) {
  const [vars, setVars] = useState(DEFAULT_CFG.variables);
  const [terms, setTerms] = useState(DEFAULT_CFG.terminals);
  const [startV, setStartV] = useState(DEFAULT_CFG.startVar);
  const [prods, setProds] = useState(DEFAULT_CFG.productions);
  const [error, setError] = useState('');

  const addProd = () => setProds([...prods, { from: '', to: '' }]);
  const removeProd = (i) => setProds(prods.filter((_, j) => j !== i));
  const updateProd = (i, field, val) => setProds(prods.map((p, j) => j === i ? { ...p, [field]: val } : p));

  const handleConvert = () => {
    setError('');
    const vArr = vars.split(',').map(v => v.trim()).filter(Boolean);
    const tArr = terms.split(',').map(t => t.trim()).filter(Boolean);
    const sv = startV.trim();

    if (!vArr.length) return setError('Please enter at least one variable.');
    if (!tArr.length) return setError('Please enter at least one terminal.');
    if (!sv) return setError('Please enter a start variable.');
    if (!vArr.includes(sv)) return setError(`Start variable "${sv}" must be in the variables list.`);

    const parsedProds = prods
      .filter(p => p.from.trim())
      .map(p => ({
        from: p.from.trim(),
        to: p.to.trim() ? p.to.trim().split(/\s+/) : ['ε']
      }));

    if (!parsedProds.length) return setError('Please add at least one production.');

    onConvert({ variables: vArr, terminals: tArr, startVar: sv, productions: parsedProds });
  };

  return (
    <div className="card animate-in">
      <h2 style={{ marginBottom: 20, fontSize: 22 }}>Input Context-Free Grammar</h2>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="form-group">
          <label className="form-label">Variables (comma separated)</label>
          <input className="form-input" value={vars} onChange={e => setVars(e.target.value)} placeholder="S, A, B" />
        </div>
        <div className="form-group">
          <label className="form-label">Terminals (comma separated)</label>
          <input className="form-input" value={terms} onChange={e => setTerms(e.target.value)} placeholder="a, b" />
        </div>
      </div>

      <div className="form-group" style={{ maxWidth: 200 }}>
        <label className="form-label">Start Variable</label>
        <input className="form-input" value={startV} onChange={e => setStartV(e.target.value)} placeholder="S" />
      </div>

      <div className="form-group">
        <label className="form-label">Productions</label>
        <div style={{ background: 'var(--bg2)', borderRadius: 8, padding: 12 }}>
          {prods.map((p, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <input className="form-input form-input-sm" value={p.from} onChange={e => updateProd(i, 'from', e.target.value)} placeholder="A" style={{ width: 60 }} />
              <span style={{ color: 'var(--text3)', fontFamily: 'monospace' }}>→</span>
              <input className="form-input" value={p.to} onChange={e => updateProd(i, 'to', e.target.value)} placeholder="a A b  (use ε for empty)" />
              <button className="btn-icon" onClick={() => removeProd(i)}>×</button>
            </div>
          ))}
          <button className="btn-add" onClick={addProd}>+ Add Production</button>
        </div>
      </div>

      {error && <p style={{ color: '#c0392b', fontSize: 13, marginBottom: 12, padding: '8px 12px', background: '#fdf0ef', borderRadius: 6 }}>{error}</p>}

      <button className="btn-primary" style={{ width: '100%', padding: 14, fontSize: 16 }} onClick={handleConvert}>
        Convert to PDA →
      </button>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
//  PDA INPUT FORM
// ═══════════════════════════════════════════════════════

const DEFAULT_PDA = {
  states: 'q0, q1, q2',
  inputAlphabet: 'a, b',
  stackAlphabet: 'Z0, A',
  startState: 'q0',
  startStack: 'Z0',
  acceptStates: 'q2',
  transitions: [
    { from: 'q0', input: 'ε', pop: 'Z0', to: 'q1', push: 'A Z0' },
    { from: 'q1', input: 'a', pop: 'A', to: 'q1', push: 'A A' },
    { from: 'q1', input: 'b', pop: 'A', to: 'q2', push: 'ε' },
  ]
};

function PDAForm({ onConvert }) {
  const [states, setStates] = useState(DEFAULT_PDA.states);
  const [inputAlph, setInputAlph] = useState(DEFAULT_PDA.inputAlphabet);
  const [stackAlph, setStackAlph] = useState(DEFAULT_PDA.stackAlphabet);
  const [startSt, setStartSt] = useState(DEFAULT_PDA.startState);
  const [startStk, setStartStk] = useState(DEFAULT_PDA.startStack);
  const [acceptSts, setAcceptSts] = useState(DEFAULT_PDA.acceptStates);
  const [trans, setTrans] = useState(DEFAULT_PDA.transitions);
  const [error, setError] = useState('');

  const addTrans = () => setTrans([...trans, { from: '', input: 'ε', pop: '', to: '', push: 'ε' }]);
  const removeTrans = (i) => setTrans(trans.filter((_, j) => j !== i));
  const updateTrans = (i, field, val) => setTrans(trans.map((t, j) => j === i ? { ...t, [field]: val } : t));

  const handleConvert = () => {
    setError('');
    const stArr = states.split(',').map(s => s.trim()).filter(Boolean);
    const iArr = inputAlph.split(',').map(s => s.trim()).filter(Boolean);
    const gArr = stackAlph.split(',').map(s => s.trim()).filter(Boolean);
    const ss = startSt.trim();
    const sk = startStk.trim();
    const fArr = acceptSts.split(',').map(s => s.trim()).filter(Boolean);

    if (!stArr.length || !iArr.length || !gArr.length || !ss || !sk || !fArr.length)
      return setError('Please fill all fields.');

    const parsedTrans = trans.filter(t => t.from && t.to && t.pop).map((t, i) => ({
      id: i, from: t.from.trim(), input: t.input.trim() || 'ε', pop: t.pop.trim(),
      to: t.to.trim(), push: parsePushStr(t.push)
    }));

    if (!parsedTrans.length) return setError('Please add at least one transition.');

    onConvert({ states: stArr, inputAlphabet: iArr, stackAlphabet: gArr, startState: ss, startStack: sk, acceptStates: fArr, transitions: parsedTrans });
  };

  return (
    <div className="card animate-in">
      <h2 style={{ marginBottom: 20, fontSize: 22 }}>Input Pushdown Automaton</h2>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
        <div className="form-group">
          <label className="form-label">States</label>
          <input className="form-input" value={states} onChange={e => setStates(e.target.value)} placeholder="q0, q1, q2" />
        </div>
        <div className="form-group">
          <label className="form-label">Input Alphabet</label>
          <input className="form-input" value={inputAlph} onChange={e => setInputAlph(e.target.value)} placeholder="a, b" />
        </div>
        <div className="form-group">
          <label className="form-label">Stack Alphabet</label>
          <input className="form-input" value={stackAlph} onChange={e => setStackAlph(e.target.value)} placeholder="Z0, A" />
        </div>
        <div className="form-group">
          <label className="form-label">Start State</label>
          <input className="form-input" value={startSt} onChange={e => setStartSt(e.target.value)} placeholder="q0" />
        </div>
        <div className="form-group">
          <label className="form-label">Start Stack Symbol</label>
          <input className="form-input" value={startStk} onChange={e => setStartStk(e.target.value)} placeholder="Z0" />
        </div>
        <div className="form-group">
          <label className="form-label">Accepting States</label>
          <input className="form-input" value={acceptSts} onChange={e => setAcceptSts(e.target.value)} placeholder="q2" />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Transitions: δ(state, input, pop) = (nextState, push)</label>
        <div style={{ background: 'var(--bg2)', borderRadius: 8, padding: 12 }}>
          {trans.map((t, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--text3)', fontSize: 13, fontFamily: 'monospace' }}>δ(</span>
              <input className="form-input form-input-sm" value={t.from} onChange={e => updateTrans(i, 'from', e.target.value)} placeholder="state" style={{ width: 55 }} />
              <span style={{ color: 'var(--text3)', fontFamily: 'monospace' }}>,</span>
              <input className="form-input form-input-sm" value={t.input} onChange={e => updateTrans(i, 'input', e.target.value)} placeholder="input" style={{ width: 50 }} />
              <span style={{ color: 'var(--text3)', fontFamily: 'monospace' }}>,</span>
              <input className="form-input form-input-sm" value={t.pop} onChange={e => updateTrans(i, 'pop', e.target.value)} placeholder="pop" style={{ width: 50 }} />
              <span style={{ color: 'var(--text3)', fontFamily: 'monospace' }}>)=(</span>
              <input className="form-input form-input-sm" value={t.to} onChange={e => updateTrans(i, 'to', e.target.value)} placeholder="state" style={{ width: 55 }} />
              <span style={{ color: 'var(--text3)', fontFamily: 'monospace' }}>,</span>
              <input className="form-input form-input-sm" value={t.push} onChange={e => updateTrans(i, 'push', e.target.value)} placeholder="push" style={{ width: 70 }} />
              <span style={{ color: 'var(--text3)', fontFamily: 'monospace' }}>)</span>
              <button className="btn-icon" onClick={() => removeTrans(i)}>×</button>
            </div>
          ))}
          <button className="btn-add" onClick={addTrans}>+ Add Transition</button>
        </div>
      </div>

      {error && <p style={{ color: '#c0392b', fontSize: 13, marginBottom: 12, padding: '8px 12px', background: '#fdf0ef', borderRadius: 6 }}>{error}</p>}

      <button className="btn-primary" style={{ width: '100%', padding: 14, fontSize: 16 }} onClick={handleConvert}>
        Convert to CFG →
      </button>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
//  CFG → PDA STEP VIEWER
// ═══════════════════════════════════════════════════════

function CFGtoPDAViewer({ steps, originalCFG, onReset }) {
  const [cur, setCur] = useState(0);
  const step = steps[cur];

  return (
    <div className="animate-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <button onClick={onReset} style={{ background: 'none', border: '1px solid var(--border2)', borderRadius: 8, padding: '7px 14px', cursor: 'pointer', color: 'var(--text2)', fontSize: 13 }}>
          ↩ Start Over
        </button>
        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, color: 'var(--text3)' }}>
          CFG → PDA Conversion
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        {/* Left: Step info + Original CFG */}
        <div>
          <div className={`card${step.isFinal ? '' : ''}`} style={{ marginBottom: 16, borderLeft: `4px solid ${step.isFinal ? '#2e7a4f' : 'var(--accent)'}` }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 6 }}>
              Step {step.number} of {step.total}
            </div>
            <h3 style={{ fontSize: 18, marginBottom: 10 }}>{step.title}</h3>
            <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text2)', whiteSpace: 'pre-line' }}>{step.description}</p>
          </div>

          {/* Original CFG */}
          <div className="card">
            <div className="section-label">Original CFG</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 10 }}>
              {[
                ['Variables V', originalCFG.variables.join(', ')],
                ['Terminals Σ', originalCFG.terminals.join(', ')],
                ['Start S', originalCFG.startVar],
              ].map(([l, v]) => (
                <div key={l} style={{ background: 'var(--bg2)', borderRadius: 6, padding: '5px 8px' }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{l}</div>
                  <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, color: 'var(--text)' }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Productions P</div>
            {originalCFG.productions.map((p, i) => (
              <div key={i} style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, color: 'var(--text2)', padding: '3px 0' }}>
                <span style={{ color: '#1a6b8a', fontWeight: 500 }}>{p.from}</span>
                <span style={{ color: 'var(--text3)' }}> → </span>
                <span style={{ color: p.to[0] === 'ε' ? 'var(--text3)' : 'var(--text)' }}>{p.to.join(' ')}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Current PDA state + Diagram */}
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="section-label">Current PDA State</div>
            <PDAInfoCard pda={step.pda} />
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Transitions Δ</div>
            <TransitionList transitions={step.transitions} newIds={step.newIds} />
          </div>

          {/* State Diagram */}
          <div className="card">
            <div className="section-label">State Diagram</div>
            <div className="diagram-box">
              <CFGtoPDADiagram transitions={step.transitions} newIds={step.newIds} />
            </div>
          </div>
        </div>
      </div>

      {/* Step Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '16px 20px', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10 }}>
        <button className="btn-nav" onClick={() => setCur(c => Math.max(0, c - 1))} disabled={cur === 0}>‹</button>
        <div style={{ display: 'flex', gap: 6 }}>
          {steps.map((_, i) => (
            <button key={i} onClick={() => setCur(i)} style={{
              width: 10, height: 10, borderRadius: '50%', border: 'none', cursor: 'pointer',
              background: i === cur ? 'var(--primary)' : i < cur ? 'var(--accent2)' : 'var(--border)',
              transition: 'all 0.2s'
            }} />
          ))}
        </div>
        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, color: 'var(--text2)' }}>Step {cur + 1} of {steps.length}</span>
        <button className="btn-nav" onClick={() => setCur(c => Math.min(steps.length - 1, c + 1))} disabled={cur === steps.length - 1}>›</button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
//  PDA → CFG STEP VIEWER
// ═══════════════════════════════════════════════════════

function PDAtoCFGViewer({ steps, originalPDA, onReset }) {
  const [cur, setCur] = useState(0);
  const step = steps[cur];

  return (
    <div className="animate-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <button onClick={onReset} style={{ background: 'none', border: '1px solid var(--border2)', borderRadius: 8, padding: '7px 14px', cursor: 'pointer', color: 'var(--text2)', fontSize: 13 }}>
          ↩ Start Over
        </button>
        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, color: 'var(--text3)' }}>
          PDA → CFG Conversion
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        {/* Left: Step info + Original PDA */}
        <div>
          <div className="card" style={{ marginBottom: 16, borderLeft: `4px solid ${step.isFinal ? '#2e7a4f' : 'var(--accent)'}` }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 6 }}>
              Step {step.number} of {step.total}
            </div>
            <h3 style={{ fontSize: 18, marginBottom: 10 }}>{step.title}</h3>
            <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text2)' }}>{step.description}</p>
          </div>

          {/* Original PDA */}
          <div className="card">
            <div className="section-label">Original PDA</div>
            <PDAInfoCard pda={originalPDA} />
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Transitions Δ</div>
            {originalPDA.transitions.map((t, i) => (
              <div key={i} className="prod-row">
                <span className="sym variable">{t.from}</span><span className="arrow">,</span>
                <span className="sym">{t.input}</span><span className="arrow">,</span>
                <span className="sym">{t.pop}</span><span className="arrow">→</span>
                <span className="sym variable">{t.to}</span><span className="arrow">,</span>
                <span className="sym">{formatPush(t.push)}</span>
              </div>
            ))}
          </div>

          {/* PDA State Diagram */}
          <div className="card" style={{ marginTop: 16 }}>
            <div className="section-label">PDA State Diagram</div>
            <div className="diagram-box">
              <PDAStateDiagram pda={originalPDA} />
            </div>
          </div>
        </div>

        {/* Right: Current CFG state */}
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="section-label">Current CFG State</div>
            <CFGInfoCard cfg={step.cfg} />
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
              Variables V ({step.cfg?.variables?.length || 0})
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text2)', background: 'var(--bg2)', padding: '8px 10px', borderRadius: 6, marginBottom: 10, maxHeight: 60, overflowY: 'auto', lineHeight: 1.8 }}>
              {step.cfg?.variables?.slice(0, 30).join(', ')}{step.cfg?.variables?.length > 30 ? ` … (+${step.cfg.variables.length - 30} more)` : ''}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
              Productions P ({step.cfg?.productions?.length || 0})
            </div>
            <ProductionList productions={step.cfg?.productions || []} newProds={step.newProds || []} />
          </div>
        </div>
      </div>

      {/* Step Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '16px 20px', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10 }}>
        <button className="btn-nav" onClick={() => setCur(c => Math.max(0, c - 1))} disabled={cur === 0}>‹</button>
        <div style={{ display: 'flex', gap: 6 }}>
          {steps.map((_, i) => (
            <button key={i} onClick={() => setCur(i)} style={{
              width: 10, height: 10, borderRadius: '50%', border: 'none', cursor: 'pointer',
              background: i === cur ? 'var(--primary)' : i < cur ? 'var(--accent2)' : 'var(--border)',
              transition: 'all 0.2s'
            }} />
          ))}
        </div>
        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, color: 'var(--text2)' }}>Step {cur + 1} of {steps.length}</span>
        <button className="btn-nav" onClick={() => setCur(c => Math.min(steps.length - 1, c + 1))} disabled={cur === steps.length - 1}>›</button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
//  MAIN APP
// ═══════════════════════════════════════════════════════

export default function Home() {
  const [mode, setMode] = useState('cfg2pda'); // 'cfg2pda' | 'pda2cfg'
  const [cfgSteps, setCfgSteps] = useState(null);
  const [pdaSteps, setPdaSteps] = useState(null);
  const [originalCFG, setOriginalCFG] = useState(null);
  const [originalPDA, setOriginalPDA] = useState(null);

  const handleCFGConvert = (cfg) => {
    setOriginalCFG(cfg);
    setCfgSteps(cfgToPdaSteps(cfg));
  };

  const handlePDAConvert = (pda) => {
    setOriginalPDA(pda);
    setPdaSteps(pdaToCfgSteps(pda));
  };

  return (
    <>
      <Head>
        <title>CFG ↔ PDA Visualizer | 2024UCM2598</title>
        <meta name="description" content="Context-Free Grammar and Pushdown Automata Conversion Visualizer — Roll No: 2024UCM2598" />
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>⚙️</text></svg>" />
      </Head>

      <main style={{ minHeight: '100vh', padding: '0 0 60px' }}>
        {/* Header */}
        <header style={{
          background: 'linear-gradient(135deg, #3d1f0a 0%, #5c3010 50%, #7a4525 100%)',
          padding: '32px 24px 28px',
          textAlign: 'center',
          boxShadow: '0 4px 24px rgba(60,20,5,0.3)'
        }}>
          <div style={{ fontSize: 12, fontFamily: 'JetBrains Mono, monospace', color: '#c8943a', letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 8 }}>
            Theory of Automata & Formal Languages | Roll No: 2024UCM2598
          </div>
          <h1 style={{ color: '#fdf6ea', fontSize: 38, fontWeight: 700, letterSpacing: '-0.01em', marginBottom: 8 }}>
            Automata Converter
          </h1>
          <p style={{ color: '#e2c9a8', fontSize: 16, fontWeight: 300, maxWidth: 560, margin: '0 auto' }}>
            Convert between Context-Free Grammars and Pushdown Automata with step-by-step visualizations and state diagrams.
          </p>
        </header>

        {/* Tab Bar */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, padding: '24px 0 20px', background: 'var(--bg2)', borderBottom: '1px solid var(--border)' }}>
          <button className={`btn-tab${mode === 'cfg2pda' ? ' active' : ''}`} onClick={() => { setMode('cfg2pda'); setCfgSteps(null); }}>
            CFG → PDA
          </button>
          <button className={`btn-tab${mode === 'pda2cfg' ? ' active' : ''}`} onClick={() => { setMode('pda2cfg'); setPdaSteps(null); }}>
            PDA → CFG
          </button>
        </div>

        {/* Content */}
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '30px 20px' }}>
          {mode === 'cfg2pda' ? (
            cfgSteps ? (
              <CFGtoPDAViewer steps={cfgSteps} originalCFG={originalCFG} onReset={() => setCfgSteps(null)} />
            ) : (
              <CFGForm onConvert={handleCFGConvert} />
            )
          ) : (
            pdaSteps ? (
              <PDAtoCFGViewer steps={pdaSteps} originalPDA={originalPDA} onReset={() => setPdaSteps(null)} />
            ) : (
              <PDAForm onConvert={handlePDAConvert} />
            )
          )}
        </div>

        {/* Footer */}
        <footer style={{ textAlign: 'center', padding: '20px', borderTop: '1px solid var(--border)', color: 'var(--text3)', fontSize: 13, fontFamily: 'JetBrains Mono, monospace' }}>
          CFG ↔ PDA Visualizer • Roll No: 2024UCM2598 • TAFL Project 2026
        </footer>
      </main>
    </>
  );
}
