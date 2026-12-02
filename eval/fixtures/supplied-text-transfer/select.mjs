import { digest, readPool, sampleCases } from '../../external/sample.mjs';
import {selectRegisterEdits} from '../register-edit/selection.mjs';
import {selectHoldout} from '../register-edit/holdout.mjs';
import {select as info} from '../information-transfer/select.mjs';
import {select as qualified} from '../qualified-information-transfer/select.mjs';

export const seed='supplied-text-transfer-01';
const {cases,manifestDigest}=readPool('wildchat-1m');
const excluded = new Set([
  ...['general-transfer-01','conversation-transfer-02'].flatMap(s=>sampleCases(cases,1,s).map(x=>x.id)),
  ...[selectRegisterEdits(),selectHoldout()].flatMap(x=>[...x.general,...x.explicit]).map(x=>x.conversation),
  ...[...info().rows,...qualified().rows].map(x=>x.id),
]);
const candidates=[];
for (const {id,turns} of cases) for(let i=0;i<turns.length;i++){
 if(excluded.has(id))continue;
 const prompt=turns[i]; const text=prompt.trim();
 if(text.length>660 || /(?:https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\+?\d[\d ().-]{8,}\d)/iu.test(text))continue;
 const split=/[:\n]\s+/u.exec(text);
 if(!split || split.index>155) continue;
 const head=text.slice(0,split.index);
 const body=text.slice(split.index+split[0].length);
 if(body.length<55|| (body.match(/[.!?](?:\s|$)/gu)||[]).length<2 || !/\d/u.test(body))continue;
 const family=/^(?:please )?(?:(?:can|could|would) you )?(?:summarize|summarise|provide a summary|give a summary)\b/iu.test(head)?'summary'
 : /^(?:please )?(?:(?:can|could|would) you )?(?:shorten|condense|trim)\b|\b(?:shorter|more concise)\b/iu.test(head)?'shorten'
 : /\b(?:formal|professional|grammar|paragraphs|bullet points)\b/iu.test(head)&&/^(?:please )?(?:(?:can|could|would) you )?(?:edit|rewrite|rephrase|correct|fix|make|refine|format|reformat)\b/iu.test(head)?'edit':null;
 if(!family)continue;
 candidates.push({id:id+'/turn-'+(i+1),conversation:id, turns:[prompt], family, head, body, rank:digest(seed+'\0'+id+'\0'+i)});
}
export {manifestDigest,candidates};
candidates.sort((a,b)=>a.rank.localeCompare(b.rank));
