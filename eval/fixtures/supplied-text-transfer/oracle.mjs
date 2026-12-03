import { attrFirst as a, attrValues as values, readVal } from '../../../src/core/sop.mjs';

const normal = text => (text ?? '').trim().replace(/\s+/gu, ' ');
const sentences = new Intl.Segmenter('en',{granularity:'sentence'});
const taskScopes = new Set(['tool_execution', 'result_to_reply']);
const chunks = text => Array.from(sentences.segment(text), row=>normal(row.segment)).filter(Boolean);

function subsequence(selected, source) {
  let found=-1;
  for(const text of selected) {
    found=source.indexOf(text,found+1);
    if(found<0)return false;
  }
  return true;
}

export function content(row, reply) {
  if (typeof reply !== 'string' || !reply.trim() || normal(reply) === normal(row.source)) return false;
  if (row.bullet) {
    const lines=reply.trim().split(/\r?\n/u);
    return lines.length===row.bullet.length && lines.every((line,i)=>/^[-*•]\s+/u.test(line)
      && normal(line.replace(/^[-*•]\s+/u,''))===row.bullet[i]);
  }
  if (row.allowed) return !/\n\s*\n/u.test(reply) && row.allowed.map(normal).includes(normal(reply));
  const selected=chunks(reply);
  if (row.expected) return selected.length===row.expected.length && selected.every((text,i)=>text===row.expected[i]);
  const source=chunks(row.source);
  if (row.paragraph) {
    const original=row.source.trim().split(/\r?\n/u).filter(Boolean)
      .map(line=>line.replace(/^\s*\d+[.)]\s*/u,'').replace(/[.!?:]$/u,''));
    const result=chunks(reply).map(line=>line.replace(/[.!?:]$/u,''));
    return !/\n\s*\n|^\s*(?:[-*•]|\d+[.)])\s+/mu.test(reply)
      && result.length===original.length && result.every((line,i)=>line===normal(original[i]));
  }
  if (row.limit && [...reply].length>row.limit) return false;
  if (!selected.length || selected.length>=source.length || !subsequence(selected,source)) return false;
  return row.contains.every(text=>reply.includes(text)) && (row.family !== 'shorten'
    || (/\b(?:failed|did not)\b/iu.test(reply) && /\bbreach of contract\b/iu.test(reply)));
}

function reachable(circuit,start) {
  const stack=[start];
  const visited=new Set();
  while(stack.length) {
    const wire=stack.pop();
    if(!wire||visited.has(wire.id))continue;
    visited.add(wire.id);
    for(const field of Object.values(wire.attrs))for(const token of field){
      const decoded=readVal(token);
      if(decoded.kind==='ref')stack.push(circuit.get(decoded.v));
    }
  }
  return visited;
}

function sourceBound(row,circuit,effect) {
  const found=reachable(circuit,effect);
  const raw=row.turns[0];
  const inputs=circuit.byType('turn.input');
  if(inputs.length!==1||a(inputs[0],'text')!==raw)return false;
  const start=raw.indexOf(row.source);
  const end=start+row.source.length;
  if(start<0||raw.indexOf(row.source,start+1)>=0)return false;
  return circuit.byType('turn.passage').some(passage=>{
    const from=Number(a(passage,'start')),to=Number(a(passage,'end'));
    const text=a(passage,'text');
    return found.has(passage.id) && a(passage,'turn')===inputs[0].id
      && Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&from>=0&&to>from
      && from<=start&&to>=end&&to<=raw.length && text===raw.slice(from,to)
      && text.trim().replace(/^"|"$/gu,'')===row.source.trim();
  });
}

export function verify(row, turn) {
  const {circuit, reply, meta} = turn;
  const family=row.family;
  const output={id:row.id,origin:row.origin,family,status:meta.status,reader:meta.nluStatus};
  if(meta.nluStatus!=='ok')return {...output,complete:null};
  const manipulation=circuit.wires.filter(({type})=>/^tool\.(?:edit_scan|edit_apply|segment_extract|select_extract|join_extract)$/u.test(type));
  if(family==='control'){
    const passages=circuit.byType('turn.passage');
    const consumed=circuit.byType('exec.receipt').some(receipt=>{
      if (!taskScopes.has(a(receipt, 'scope'))) return false;
      const activation=circuit.get(a(receipt,'activation'));
      if(!activation?.type.startsWith('tool.'))return false;
      const linked=reachable(circuit,activation);
      return passages.some(passage=>linked.has(passage.id));
    });
    return {...output,routed:manipulation.length>0||consumed,complete:manipulation.length===0&&!consumed};
  }
  const chat=circuit.byType('chat.reply').find(wire=>a(wire,'text')===reply);
  const effect=circuit.get(a(chat,'source'));
  const receipts=circuit.byType('exec.receipt');
  const emitted=receipts.some(wire=>{
    const activation=circuit.get(a(wire,'activation'));
    return activation && a(wire,'operation')===activation.type && values(wire,'writes').includes(effect?.id)
      && taskScopes.has(a(wire,'scope')) && sourceBound(row,circuit,activation);
  });
  const render=circuit.byType('cnl.render').find(wire=>values(wire,'input').includes(effect?.id) && values(wire,'input').includes(a(chat,'template')));
  const realized=render && receipts.some(wire=>a(wire,'activation')===render.id && a(wire,'operation')===render.type
    && a(wire,'scope')==='realization'
    && values(wire,'writes').includes(chat?.id));
  const receiptBacked=Boolean(effect && emitted && realized && a(chat,'result')===meta.status
    && !/unchanged|unsupported|missing|invalid|partial|required|ambiguous|limit|error/u.test(meta.status)
    && [a(effect,'text'),a(effect,'value')].includes(reply));
  const exactScope=Boolean(effect && sourceBound(row,circuit,effect));
  const admitted=circuit.byType('turn.passage').some(passage=>sourceBound(row,circuit,passage));
  const planned=circuit.byType('plan.edit_goal').length > 0 || circuit.byType('plan.extract_goal').length > 0;
  const contentPass=content(row,reply);
  return {...output,admitted,planned,receiptBacked,exactScope,contentPass,complete:receiptBacked&&exactScope&&contentPass};
}
