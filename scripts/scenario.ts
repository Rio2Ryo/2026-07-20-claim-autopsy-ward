import { autopsyClaim, createWard, exportWard, implantEvidence, replayWard, shockWeirdInput, type ClaimId } from '../src/lib/ward.ts';

function argValue(name: string, fallback: string) {
  const direct = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  if (direct) return direct.slice(name.length + 3);
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const seed = Number(argValue('seed', '720')) || 720;
const weird = argValue('weird', 'CLIから来た「面白い」の空洞');
const claim = (argValue('claim', 'emotional') as ClaimId) || 'emotional';

let state = createWard(seed);
state = autopsyClaim(state, claim);
state = implantEvidence(state, claim);
state = shockWeirdInput(state, weird, 'agentic');
state = implantEvidence(state, 'agentic');
state = replayWard(state);

const report = exportWard(state);
console.log(JSON.stringify({
  scenario: 'claim-autopsy-ward',
  seed,
  weirdSanitizedInto: report.ghostScars[0],
  verdict: report.verdict,
  latestEvents: state.events.slice(0, 5),
  publicRecord: report.publicRecord,
  hiddenScarCount: report.ghostScars.length,
}, null, 2));
