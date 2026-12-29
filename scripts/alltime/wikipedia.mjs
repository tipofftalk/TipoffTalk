import fs from 'fs';
/* First NBA regular-season table on the page: season rows plus the Career row. */
const COLS=['gp','gs','mpg','fg','three','ft','rpg','apg','spg','bpg','ppg'];
const strip=c=>c.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g,'').replace(/\{\{sort\|[^|]*\|([^}]*)\}\}/g,'$1').replace(/\{\{(?:double-dagger|dagger|asterisk|nbsp)[^}]*\}\}|[†‡*]/g,'').replace(/^\s*(?:style|bgcolor|class|align|data-sort-value|scope|colspan|width)\s*=[^|]*\|(?!\|)/i,'').replace(/'''?|<[^>]+>/g,'').trim();
const num=t=>{const m=t.replace(/,/g,'').match(/^-?\d*\.?\d+$/);return m?Number(m[0]):null};
export function parse(name){
  const t=fs.readFileSync(`at/wiki/${name}.txt`,'utf8'),lines=t.split('\n');
  const starts=[];lines.forEach((l,i)=>{if(/\{\{NBA player statistics start|^\{\|\s*class="?wikitable/i.test(l))starts.push(i)});
  for(const s of starts){
    let e=lines.findIndex((l,i)=>i>s&&/^\s*(\|\}|\{\{s-end|\{\{end\}\}|={2,}[^=])/i.test(l));if(e<0)e=lines.length;
    const block=lines.slice(s,e).join('\n');if(!/NBA season|nbay|Career/i.test(block)||!/\n\|\s*-/.test(block))continue;
    let cols=COLS;if(!/statistics start/i.test(lines[s])){const h=[...block.matchAll(/^!(.*)$/gm)].filter(m=>!/scope="?row|career|all-star|\d{4}[–-]\d\d/i.test(m[1])).flatMap(m=>m[1].split('!!')).map(x=>strip(x.replace(/\{\{abbr\|([^|}]*)[^}]*\}\}/gi,'$1').replace(/\{\{Tooltip\|([^|}]*)[^}]*\}\}/gi,'$1').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1')).toUpperCase().replace(/[^A-Z0-9%]/g,''));const map={GP:'gp',G:'gp',GS:'gs',MPG:'mpg','FG%':'fg','3P%':'three','FT%':'ft',RPG:'rpg',APG:'apg',SPG:'spg',BPG:'bpg',MIN:'mpg',REB:'rpg',AST:'apg',STL:'spg',BLK:'bpg',PPG:'ppg',PTS:'ppg'};cols=h.filter(x=>!/^(YEAR|SEASON|TEAMS?|LEAGUE|LG)$/.test(x)).map((x,i)=>map[x]||'_'+i);if(!cols.includes('ppg')||!cols.includes('gp'))continue}
    const rows=block.split(/\n\s*\|\s*-[^\n]*/).slice(1).map(r=>{const cells=r.split('\n').filter(l=>/^[|!]/.test(l.trim())).flatMap(l=>l.trim().slice(1).split('||'));return cells.map(c=>c.trim())}).filter(c=>c.length);
    const seasons=[],careers=[];
    for(const c of rows){
      const vals=c.slice(-cols.length).map(strip),v=Object.fromEntries(cols.map((k,i)=>[k,num(vals[i]||'')]));const head=c.slice(0,c.length-cols.length).join(' ');
      if(/career/i.test(head)&&v.gp&&v.ppg!==null){careers.push({...v,label:strip(head.replace(/^.*\|/,''))});continue}
      if(/all-star|playoff/i.test(head)||careers.length)continue;
      const y=head.match(/[an]bay\|(\d{4})/i)||head.match(/((?:19|20)\d\d)[–-](?:\d\d|\d{4})/);if(!y||v.gp===null||v.ppg===null)continue;
      seasons.push({year:+y[1]+1,aba:/ABA|abay\|/.test(head),club:[...head.matchAll(/(?:19|20)\d\d[–-]\d\d(?:\d\d)? ([^\]|]+?) season/g)].map(m=>m[1].trim().replace(/–/g,'-')).filter(x=>!/^(NBA|ABA|BAA|NBL|National Basketball Association|American Basketball Association|Basketball Association of America)$/.test(x)).at(-1)||((head.match(/\[\[[^\]]*\]\]/g)||[]).at(-1)||'').replace(/^\[\[|\|.*|\]\]$/g,''),team:strip((head.match(/season\|([^\]]*)\]\]/g)||[]).at(-1)||''),...v});
    }
    const aba=seasons.some(x=>x.aba),nbaRow=careers.find(c=>/NBA/.test(c.label)&&!/ABA/.test(c.label)),career=nbaRow||careers[0];if(career?.gp<2&&career)career.gp=Math.round(career.gp*1000);
    if(seasons.length>=2&&career&&career.gp>=250){if(nbaRow)for(let i=seasons.length;i--;)if(seasons[i].aba)seasons.splice(i,1);const mixed=aba&&!nbaRow;const b=t.match(/\{\{\s*birth[ -]date(?: and age)?\s*\|([^}]*)\}\}/i)||t.match(/\{\{\s*Birth date[^|]*\|([^}]*)\}\}/i);const d=b&&b[1].split('|').filter(x=>/^\s*\d+\s*$/.test(x)).map(Number);return {name,career,seasons,mixed,dob:d?.length>=3?`${d[1]}/${d[2]}/${d[0]}`:''}}
  }
  return null;
}
/* Do the season rows add up to the Career row? */
export function check(p){const n=p.seasons.reduce((s,r)=>s+r.gp,0),w=k=>{const r=p.seasons.filter(x=>x[k]!==null);const g=r.reduce((s,x)=>s+x.gp,0);return g?r.reduce((s,x)=>s+x[k]*x.gp,0)/g:null};return {gp:n-p.career.gp,ppg:+(w('ppg')-p.career.ppg).toFixed(2),rpg:p.career.rpg===null?null:+(w('rpg')-p.career.rpg).toFixed(2),apg:p.career.apg===null?null:+(w('apg')-p.career.apg).toFixed(2)}}
if(process.argv[2]==='run')for(const f of fs.readdirSync('at/wiki')){const n=f.replace('.txt','');let p;try{p=parse(n)}catch(e){console.log('ERR',n,e.message);continue}if(!p){console.log('NONE',n);continue}const c=p.career,k=check(p);console.log((k.gp||Math.abs(k.ppg)>.1||Math.abs(k.rpg)>.1||Math.abs(k.apg)>.1?'?? ':'ok ')+n,p.dob,c.gp,c.mpg,c.fg,c.three,c.ft,c.rpg,c.apg,c.spg,c.bpg,c.ppg,'n',p.seasons.length,p.mixed?'ABA+NBA':'',JSON.stringify(k))}
