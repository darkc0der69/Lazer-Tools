// Forgiving fuzzy search over the tool registry. Pure, node-testable.
export function levenshtein(a,b){a=String(a);b=String(b);if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let prev=Array.from({length:n+1},(_,i)=>i);for(let i=1;i<=m;i++){let cur=[i];for(let j=1;j<=n;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));}prev=cur;}return prev[n];}
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tokens=s=>norm(s).split(' ').filter(Boolean);
export function searchTools(query,tools,limit=40){
  const q=norm(query); if(!q) return tools.slice(0,limit).map(tool=>({tool,score:0,reasons:[]}));
  const qt=tokens(q); const results=[];
  for(const tool of tools){
    let score=0; const reasons=new Set();
    const name=norm(tool.name), desc=norm(tool.desc);
    const fields=[['name',name,50],['synonym',(tool.synonyms||[]).map(norm).join(' | '),45],['keyword',(tool.keywords||[]).map(norm).join(' '),25],['description',desc,10]];
    // whole-phrase matches
    for(const [label,text,w] of fields){ if(text.includes(q)){score+=w+30; reasons.add(label==='synonym'?`matched synonym: ${q}`:`matched ${label}: ${q}`);} }
    // typo phrases registered
    for(const t of (tool.typos||[])){ if(norm(t)===q){score+=70; reasons.add(`close spelling: ${q}`);} }
    // token matches (out of order)
    const hay=new Set(tokens(name+' '+(tool.keywords||[]).join(' ')+' '+(tool.synonyms||[]).join(' ')));
    const descTokens=new Set(tokens(desc+' '+(tool.how||[]).join(' ')+' '+(tool.example||'')));
    let matched=0;
    for(const tok of qt){
      if(hay.has(tok)){score+=18; matched++; reasons.add(`matched: ${tok}`); continue;}
      if(descTokens.has(tok)){score+=9; matched++; reasons.add(`in description: ${tok}`); continue;}
      let best=null,bestD=99;
      for(const h of hay){ if(h.startsWith(tok)||tok.startsWith(h)){best=h;bestD=0;break;} const d=levenshtein(tok,h); if(d<bestD){bestD=d;best=h;} }
      const allow=tok.length<=4?1:2;
      if(best&&bestD===0){score+=12;matched++;reasons.add(`partial match: ${tok} → ${best}`);}
      else if(best&&bestD<=allow){score+=14-bestD*3;matched++;reasons.add(`close spelling: ${tok} → ${best}`);}
    }
    if(qt.length>1&&matched===qt.length) score+=25;
    if(tool.available) score+=4; // available tools first among near ties
    if(matched>0) score+=(tool.boost||0); // featured everyday tools (timer/decision/link cleaner) win ties
    if(score>0&&matched>0||score>=70) results.push({tool,score,reasons:[...reasons].slice(0,3)});
  }
  return results.sort((a,b)=>b.score-a.score||a.tool.n-b.tool.n).slice(0,limit);
}
