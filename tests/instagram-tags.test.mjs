import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
const core = read('core.js');
const ctx = vm.createContext({});
vm.runInContext(`${core.match(/^const teams=.*$/m)[0]}
function teamData(c){return teams.find(t=>t[0]===c)}
const SAV={currentData:[['Shai Gilgeous-Alexander','OKC'],['Luka Doncic','LAL'],['Luka Garza','BOS'],['Scottie Barnes','TOR'],['Derrick Jones Jr.','DEN'],['PJ Washington','DAL'],['Jamal Murray','DEN']].map(([name,team])=>({name,team}))};
${read('instagram-tags.js')}\n${read('instagram.js')}
IG_TAG_FIXES['FIX1']={teams:['CHI']};`, ctx);
let n = 0;
const sorted = t => ({ teams: t.teams.sort(), players: t.players.sort() });
const tags = (caption, code = 'X' + ++n) => sorted(JSON.parse(vm.runInContext(`JSON.stringify(igTags(${JSON.stringify({ id: code, caption, permalink: `https://www.instagram.com/p/${code}/` })}))`, ctx)));

for (const [caption, teams, players] of [
  ['Raptors take down the Celtics', ['BOS', 'TOR'], []],
  ['LAKERS WIN AGAIN', ['LAL'], []],
  ['Big night #GoStateFarm #TorontoRaptors', ['TOR'], []],
  ['SGA drops 40 in 3 quarters', ['OKC'], ['Shai Gilgeous-Alexander']],
  ['Dončić is unreal. Luka Dončić with 50', ['LAL'], ['Luka Doncic']],
  ['Luka Garza off the bench', ['BOS'], ['Luka Garza']],
  ['Mock trade: Jamal Murray to the Raptors', ['TOR'], ['Jamal Murray']],
  ['Derrick Jones and P.J. Washington', ['DAL', 'DEN'], ['Derrick Jones Jr.', 'PJ Washington']],
  ['Turn up the heat, this is magic. Two kings.', [], []],
  ['TURN UP THE HEAT', [], []],
  ['The Heat are rolling', ['MIA'], []],
  ['Magic Johnson was different', [], []],
  ['#scottiebarnes is an All-Star', ['TOR'], ['Scottie Barnes']],
]) test(caption, () => assert.deepEqual(tags(caption), { teams, players }));

test('a manual fix beats the automatic tags', () => assert.deepEqual(tags('Raptors win', 'FIX1'), { teams: ['CHI'], players: [] }));
