export type ClaimId = 'alive' | 'agentic' | 'replayable' | 'emotional';

export type Claim = {
  id: ClaimId;
  title: string;
  vaguePulse: number;
  proofPulse: number;
  scar: string;
  position: { x: number; y: number };
  evidence: string[];
  autopsied: boolean;
};

export type WardEvent = {
  id: string;
  turn: number;
  kind: 'boot' | 'autopsy' | 'implant' | 'shock' | 'replay';
  text: string;
};

export type WardState = {
  seed: number;
  turn: number;
  selectedId: ClaimId;
  claims: Claim[];
  events: WardEvent[];
  ghostScars: string[];
  verdict: string;
};

const CLAIM_TEMPLATES: Omit<Claim, 'position' | 'evidence' | 'autopsied'>[] = [
  { id: 'alive', title: '「生きている感じ」', vaguePulse: 82, proofPulse: 18, scar: '鼓動だけで手触りがない' },
  { id: 'agentic', title: '「AIが本当に働いた」', vaguePulse: 73, proofPulse: 31, scar: '作業痕跡がログに閉じ込められている' },
  { id: 'replayable', title: '「2回目が面白い」', vaguePulse: 69, proofPulse: 27, scar: 'リプレイ差分が見えない' },
  { id: 'emotional', title: '「感情が揺れる」', vaguePulse: 88, proofPulse: 12, scar: '何に揺れるかが抽象的' },
];

const EVIDENCE_BANK: Record<ClaimId, string[]> = {
  alive: ['血管メーターが操作で脈を変えた', '傷跡が次の診断名に混ざった', '入力された言葉が消えずに標本瓶へ残った'],
  agentic: ['CLI scenario が同じseedで再現ログを出した', 'debug API からHermesが直接処置した', 'ブラウザ操作後にmonitor値が変わった'],
  replayable: ['Replayで前回の傷がghost scarとして残った', '同じ処置でも2回目は診断文が変わった', 'export JSONに公開記録と隠れ記録のズレが残った'],
  emotional: ['曖昧な約束が死亡診断書に変わった', '証拠を入れると病室の色と台詞が変わった', '変な入力が安全に縫合跡として残った'],
};

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(value)));

export function sanitizeNeedle(input: string): string {
  return input.replace(/[<>]/g, '').replace(/[\n\r\t]+/g, ' ').slice(0, 52).trim() || '無名の違和感';
}

function hashSeed(seed: number, salt: number): number {
  let x = (seed + 31) * (salt + 17);
  x ^= x << 13;
  x ^= x >> 7;
  x ^= x << 17;
  return Math.abs(x % 1000) / 1000;
}

function makeEvent(state: WardState, kind: WardEvent['kind'], text: string): WardEvent {
  const stable = `${kind}-${state.turn + 1}-${state.events.length + 1}`;
  return { id: stable, turn: state.turn + 1, kind, text };
}

export function createWard(seed = 720): WardState {
  const claims = CLAIM_TEMPLATES.map((claim, index) => ({
    ...claim,
    vaguePulse: clamp(claim.vaguePulse + hashSeed(seed, index) * 16 - 8),
    proofPulse: clamp(claim.proofPulse + hashSeed(seed, index + 10) * 16 - 8),
    evidence: [] as string[],
    autopsied: false,
    position: { x: 12 + index * 21 + Math.round(hashSeed(seed, index + 20) * 4), y: 22 + Math.round(hashSeed(seed, index + 30) * 36) },
  }));
  const state: WardState = { seed, turn: 0, selectedId: 'alive', claims, events: [], ghostScars: [], verdict: '曖昧な面白さはまだ麻酔下。証拠を移植すると起きる。' };
  return {
    ...state,
    events: [{ id: 'boot-0-1', turn: 0, kind: 'boot', text: `seed ${seed}: 4体の曖昧な約束が搬入された` }],
  };
}

function updateClaim(state: WardState, claimId: ClaimId, update: (claim: Claim) => Claim): WardState {
  return { ...state, claims: state.claims.map((claim) => (claim.id === claimId ? update(claim) : claim)) };
}

export function autopsyClaim(state: WardState, claimId = state.selectedId): WardState {
  const claim = state.claims.find((item) => item.id === claimId) ?? state.claims[0];
  let next = updateClaim(state, claim.id, (item) => ({ ...item, autopsied: true, vaguePulse: clamp(item.vaguePulse - 19), proofPulse: clamp(item.proofPulse + 7) }));
  const event = makeEvent(next, 'autopsy', `${claim.title}を開腹: 「${claim.scar}」が見つかった`);
  next = { ...next, turn: next.turn + 1, selectedId: claim.id, events: [event, ...next.events], verdict: '抽象語を切った。ここから証拠を縫い込める。' };
  return next;
}

export function implantEvidence(state: WardState, claimId = state.selectedId): WardState {
  const claim = state.claims.find((item) => item.id === claimId) ?? state.claims[0];
  const choices = EVIDENCE_BANK[claim.id];
  const evidence = choices[(claim.evidence.length + state.seed) % choices.length];
  let next = updateClaim(state, claim.id, (item) => ({
    ...item,
    evidence: item.evidence.includes(evidence) ? item.evidence : [evidence, ...item.evidence],
    proofPulse: clamp(item.proofPulse + 24),
    vaguePulse: clamp(item.vaguePulse - 14),
    position: { x: clamp(item.position.x + 4, 5, 92), y: clamp(item.position.y - 3, 8, 86) },
  }));
  const event = makeEvent(next, 'implant', `${claim.title}へ証拠移植: ${evidence}`);
  const averageProof = Math.round(next.claims.reduce((sum, item) => sum + item.proofPulse, 0) / next.claims.length);
  next = { ...next, turn: next.turn + 1, selectedId: claim.id, events: [event, ...next.events], verdict: averageProof > 62 ? '病棟が少し起きた。抽象語より証拠の脈が強い。' : 'まだ弱い。別の約束にも証拠が必要。' };
  return next;
}

export function shockWeirdInput(state: WardState, raw: string, claimId = state.selectedId): WardState {
  const clean = sanitizeNeedle(raw);
  let next = updateClaim(state, claimId, (item) => ({
    ...item,
    scar: `${clean} の縫合跡`,
    evidence: [`変な入力を標本化: ${clean}`, ...item.evidence.filter((entry) => !entry.startsWith('変な入力を標本化:')).slice(0, 3)],
    proofPulse: clamp(item.proofPulse + 11),
    vaguePulse: clamp(item.vaguePulse - 8),
    position: { x: clamp(item.position.x - 6, 5, 92), y: clamp(item.position.y + 7, 8, 86) },
  }));
  const event = makeEvent(next, 'shock', `異物ショック: 「${clean}」は実行されず、傷として保存された`);
  next = { ...next, turn: next.turn + 1, events: [event, ...next.events], ghostScars: [clean, ...next.ghostScars.filter((scar) => scar !== clean)].slice(0, 6), verdict: '壊れそうな入力が、消えずに触れる傷になった。' };
  return next;
}

export function replayWard(state: WardState): WardState {
  const ghostScars = state.claims.flatMap((claim) => claim.evidence.slice(0, 1).map((entry) => `${claim.title}:${entry}`)).slice(0, 8);
  const inheritedScars = [...state.ghostScars, ...ghostScars].slice(0, 8);
  let next = createWard(state.seed + 1);
  next = {
    ...next,
    turn: state.turn + 1,
    ghostScars: inheritedScars,
    claims: next.claims.map((claim, index) => ({
      ...claim,
      title: inheritedScars[index] ? `${claim.title}（${inheritedScars[index]}痕）` : claim.title,
      proofPulse: clamp(claim.proofPulse + Math.min(18, inheritedScars.length * 3)),
      evidence: inheritedScars[index] ? [`前回ループの白糸: ${inheritedScars[index]}`] : [],
    })),
  };
  const echoEvents = state.events.slice(0, 4).map((event, index) => ({
    id: `echo-${next.turn}-${index + 1}-${event.id}`,
    turn: next.turn,
    kind: 'replay' as const,
    text: `前回反響: ${event.text}`,
  }));
  const event: WardEvent = { id: `replay-${next.turn}-${echoEvents.length + 1}`, turn: next.turn, kind: 'replay', text: `replay: ${next.ghostScars.length}個の前回傷が白い糸として残った` };
  return { ...next, events: [event, ...echoEvents, ...next.events], verdict: 'リセットではなく再入院。前回の証拠が名前・脈・ログ反響に混ざった。' };
}

export function exportWard(state: WardState) {
  const publicRecord = state.claims.map(({ title, proofPulse }) => ({ title, proofPulse }));
  const hiddenRecord = state.claims.map(({ title, vaguePulse, scar, evidence, position }) => ({ title, vaguePulse, scar, evidence, position }));
  return { seed: state.seed, turn: state.turn, publicRecord, hiddenRecord, ghostScars: state.ghostScars, verdict: state.verdict };
}

export function runScenario(seed = 720, weird = '抽象語だけで完成と言い張る') {
  let state = createWard(seed);
  state = autopsyClaim(state, 'emotional');
  state = implantEvidence(state, 'emotional');
  state = shockWeirdInput(state, weird, 'agentic');
  state = implantEvidence(state, 'agentic');
  state = replayWard(state);
  return state;
}
