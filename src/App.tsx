import React, { useEffect, useMemo, useRef, useState } from 'react';
import './styles.css';
import { autopsyClaim, createWard, exportWard, implantEvidence, replayWard, runScenario, shockWeirdInput, type ClaimId, type WardState } from './lib/ward';

declare global {
  interface Window {
    __CLAIM_WARD__?: {
      getState: () => WardState;
      autopsy: (claimId?: ClaimId) => WardState;
      implant: (claimId?: ClaimId) => WardState;
      shock: (input: string, claimId?: ClaimId) => WardState;
      replay: () => WardState;
      scenario: (seed?: number, weird?: string) => WardState;
      export: () => ReturnType<typeof exportWard>;
    };
  }
}

function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = Number(params.get('seed'));
  return Number.isFinite(raw) ? Math.max(1, Math.min(9999, Math.round(raw))) : 720;
}

function App() {
  const [state, setState] = useState(() => createWard(seedFromUrl()));
  const stateRef = useRef(state);
  const [needle, setNeedle] = useState('面白いはず、という空気だけ');
  const [copied, setCopied] = useState('');

  const commit = (next: WardState) => {
    stateRef.current = next;
    setState(next);
    return next;
  };

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    window.__CLAIM_WARD__ = {
      getState: () => stateRef.current,
      autopsy: (claimId) => commit(autopsyClaim(stateRef.current, claimId)),
      implant: (claimId) => commit(implantEvidence(stateRef.current, claimId)),
      shock: (input, claimId) => commit(shockWeirdInput(stateRef.current, input, claimId)),
      replay: () => commit(replayWard(stateRef.current)),
      scenario: (seed = 720, weird = 'debug面から入った変な針') => commit(runScenario(seed, weird)),
      export: () => exportWard(stateRef.current),
    };
    return () => {
      delete window.__CLAIM_WARD__;
    };
  }, []);

  const selected = state.claims.find((claim) => claim.id === state.selectedId) ?? state.claims[0];
  const proofAverage = useMemo(() => Math.round(state.claims.reduce((sum, claim) => sum + claim.proofPulse, 0) / state.claims.length), [state.claims]);

  async function copyExport() {
    const payload = JSON.stringify(exportWard(state), null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setCopied('export JSONをクリップボードへ写した');
    } catch {
      setCopied(payload.slice(0, 140));
    }
  }

  return (
    <main>
      <section className="hero" aria-labelledby="title">
        <p className="eyebrow">Claim Autopsy Ward / 約束解剖病棟</p>
        <h1 id="title">「面白いはず」という曖昧な約束を切開して、証拠の臓器を縫い込む。</h1>
        <p className="lead">Ryoに刺さらない抽象語はここで一度死亡診断される。操作するたびに、病室の脈・位置・傷跡・公開記録が変わる。</p>
        <div className="hero-actions">
          <button onClick={() => commit(autopsyClaim(state))}>選択中の約束を解剖</button>
          <button onClick={() => commit(implantEvidence(state))}>証拠を移植</button>
          <button onClick={() => commit(replayWard(state))}>傷を持って再入院</button>
        </div>
      </section>

      <section className="dashboard" aria-label="ward monitors">
        <div className="ward-map">
          <div className="monitor"><span>証拠脈</span><strong>{proofAverage}</strong><small>{state.verdict}</small></div>
          {state.claims.map((claim) => (
            <button
              key={claim.id}
              className={`organ ${claim.id === state.selectedId ? 'selected' : ''}`}
              style={{ left: `${claim.position.x}%`, top: `${claim.position.y}%`, '--proof': `${claim.proofPulse}%` } as React.CSSProperties}
              onClick={() => commit({ ...state, selectedId: claim.id })}
              aria-label={`${claim.title}を選択`}
            >
              <span>{claim.title}</span>
              <b>{claim.proofPulse}</b>
            </button>
          ))}
          {state.ghostScars.map((scar, index) => <i key={`${scar}-${index}`} className="ghost" style={{ left: `${12 + index * 10}%`, top: `${82 - (index % 3) * 9}%` }}>{scar}</i>)}
        </div>

        <aside className="panel">
          <h2>{selected.title}</h2>
          <dl>
            <div><dt>曖昧脈</dt><dd>{selected.vaguePulse}</dd></div>
            <div><dt>証拠脈</dt><dd>{selected.proofPulse}</dd></div>
            <div><dt>傷</dt><dd>{selected.scar}</dd></div>
          </dl>
          <div className="buttons">
            <button onClick={() => commit(autopsyClaim(state, selected.id))}>開腹</button>
            <button onClick={() => commit(implantEvidence(state, selected.id))}>証拠移植</button>
          </div>
          <label className="needle">変な入力を傷にする
            <input value={needle} onChange={(event) => setNeedle(event.target.value)} />
          </label>
          <button className="danger" onClick={() => commit(shockWeirdInput(state, needle, selected.id))}>異物ショック</button>
          <button className="secondary" onClick={copyExport}>公開/隠し記録をexport</button>
          {copied && <p className="copied">{copied}</p>}
        </aside>
      </section>

      <section className="lower">
        <article>
          <h2>移植済み証拠</h2>
          <ul>{selected.evidence.length ? selected.evidence.map((item) => <li key={item}>{item}</li>) : <li>まだ証拠なし。抽象語が高熱を出している。</li>}</ul>
        </article>
        <article>
          <h2>病棟ログ</h2>
          <ol>{state.events.slice(0, 8).map((event) => <li key={event.id}><span>{event.kind}</span>{event.text}</li>)}</ol>
        </article>
      </section>
    </main>
  );
}

export default App;
