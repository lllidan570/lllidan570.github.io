// Never run duplicate suppression on typed interviews, or infer corrections
// from a person's name, the topic, or the contents of the demonstration.
const word=/[\p{L}\p{N}]/u
const canon=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const heading=/^第[零〇一二三四五六七八九十百两\d]{1,4}(?:题|问|个问题)?/
function foldNumbered(value){
 const parts=value.match(/[^。！？!?]*[。！？!?]+|[^。！？!?]+$/gu)||[]
 let out=''
 for(let i=0;i<parts.length;){
 const key=canon(parts[i])
 const question=key.replace(heading,'')
 if(key===question||question.length<7||!/[?？]/.test(parts[i])){out+=parts[i++];continue}
 let j=i+1
 const seen=new Set([key])
 while(j<parts.length){
 const next=canon(parts[j])
 if(!heading.test(next)||next.replace(heading,'')!==question)break
 seen.add(next);j++
 }
 // A decoder can change the question number while looping. A genuinely
 // numbered list with different content or unique numbers is left alone.
 if(j-i>=5&&j-i>=seen.size*2)out+=parts[i]
 else out+=parts.slice(i,j).join('')
 i=j
 }
 return out
}
export function foldLoops(raw,seconds=Infinity){
 const text=foldNumbered(raw)
 const chars=[],indices=[]
 for(let pos=0;pos<text.length;){
 const character=String.fromCodePoint(text.codePointAt(pos))
 if(word.test(character)){
 chars.push(character.toLowerCase())
 indices.push(pos)
 }
 pos+=character.length
 }
 // A long number (for example, an imported timecode or an ID) is not a
 // speech loop. Skip numeric-only candidates before scanning their repeats.
 const letters=new Uint32Array(chars.length+1)
 for(let i=0;i<chars.length;i++)letters[i+1]=letters[i]+Number(/\p{L}/u.test(chars[i]))
 if(!letters[chars.length])return {text:text.trim(),changed:text!==raw}
 let kept='',anchor=0
 const fast=Number.isFinite(seconds)&&chars.length>Math.max(22,seconds*11)
 for(let i=0;i+6<=chars.length;i++){
 let end=i,width=0
 const cap=Math.min(115,Math.floor((chars.length-i)/3))
 for(let length=1;length<=cap;length++){
 if(chars[i]!==chars[i+length]||chars[i+1]!==chars[i+length+1])continue
 if(letters[i+length]===letters[i])continue
 let n=length
 while(i+n<chars.length&&chars[i+n]===chars[i+n%length])n++
 const repeats=Math.floor(n/length)
 // Preserve stutters, normal emphasis, paired words, years and digit strings.
 if(repeats<(length<=2?8:fast&&length>=6?3:4)||length*repeats<(fast?15:20))continue
 if(i+repeats*length>end){end=i+repeats*length;width=length}
 }
 if(!width)continue
 // Retain the first instance and the punctuation after the last one.
 const point=indices[i+width-1]
 kept+=text.slice(anchor,point+String.fromCodePoint(text.codePointAt(point)).length)
 const last=indices[end-1]
 anchor=last+String.fromCodePoint(text.codePointAt(last)).length
 i=end-1
 }
 kept+=text.slice(anchor)
 return {text:kept.trim(),changed:kept!==raw}
}
export function readablePhrase(text){
 let s=text.trim().replace(/\s*([,?！!，。？])\s*/g,'$1')
 s=s.replace(/([^\d]),/g,'$1，').replaceAll('?','？').replaceAll('!','！')
 s=s.replace(/^(第[一二三四五六七八九十\d]{1,3})(?=请问|我们|关于|现在|您|你)/,'$1，')
 s=s.replace(/^(比如说|比如|首先|其次|最后)(?![，。！？]|$)/,'$1，')
 s=s.replace(/([\p{Script=Han}\d]{4,}?)(?=但是|不过|或者|有些|也有|同时|然后|谢谢)/gu,'$1，')
 // Compatibility decoding sometimes returns Traditional Chinese with
 // a full stop at the end of a question. Keep the words as spoken.
 const stem=s.replace(/[。.]$/u,'')
 const question=/(?:吗|嗎|呢|怎样|怎樣|如何|什么|什麼|哪[里裡儿兒]|多少|几[点岁]|幾[點歲]|多大|有什[么麼]不同|怎么样|怎麼樣|好不好|是不是|为什么|為什麼)$/.test(stem)||/(^|，)(?:请问|請問)/.test(stem)
 if(question&&!/[，,！？!?…]$/u.test(stem))s=stem+'？'
 else if(!/[。！？!?….]$/u.test(s))s+='。'
 return s
}
const snapshot=p=>({lines:p.lines,marks:p.marks||[],insight:p.insight,recognition:p.audio.recognition})
function apply(p,version){
 p.lines=version.lines
 p.marks=version.marks
 if(version.insight)p.insight=version.insight
 else delete p.insight
 p.audio.recognition=version.recognition||{engine:'历史转写',restored:true}
}
export function repairLegacy(p){
 if(!p.audio||p.audio.recognition||!p.lines?.length)return false
 const lines=[],marks=[]
 let changed=false
 for(let i=0;i<p.lines.length;i++){
 const row=p.lines[i],start=Number(row[3])
 const length=Number(p.lines[i+1]?.[3]??p.audio.seconds)-start
 const cleaned=foldLoops(row[2],length>0?length:Infinity)
 changed||=cleaned.changed
 const prev=lines.at(-1)
 // Collapse a duplicate emitted twice at the same instant, never across speakers
 // or independently timed turns, even when two questions are word-for-word equal.
 if(prev&&prev[0]===row[0]&&prev[1]===row[1]&&start===prev[3]&&canon(cleaned.text).length>=6&&canon(cleaned.text)===canon(prev[2]))changed=true
 else lines.push([row[0],row[1],cleaned.text,row[3]])
 if(p.marks?.includes(i)&&!marks.includes(lines.length-1))marks.push(lines.length-1)
 }
 if(!changed)return false
 p.previousTranscript=snapshot(p)
 apply(p,{lines,marks,recognition:{engine:'历史转写',folded:true}})
 return true
}
export function replaceTranscript(p,result){
 // The automatically folded preview must never supersede its original backup.
 if(!(p.audio.recognition?.folded&&!p.audio.recognition.edited&&p.previousTranscript))p.previousTranscript=snapshot(p)
 const marks=[]
 for(const i of p.marks||[]){
 const start=p.lines[i]?.[3]
 if(start==null)continue
 let dest=0
 for(let j=1;j<result.lines.length;j++)if(Math.abs(result.lines[j][3]-start)<Math.abs(result.lines[dest][3]-start))dest=j
 if(!marks.includes(dest))marks.push(dest)
 }
 apply(p,{lines:result.lines,marks,recognition:result.audio.recognition})
}
export function swapTranscript(p){
 if(!p.previousTranscript)return false
 const original=p.previousTranscript
 p.previousTranscript=snapshot(p)
 apply(p,original)
 return true
}
