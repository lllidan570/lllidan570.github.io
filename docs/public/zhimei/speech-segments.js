// All sample positions are on the same 16 kHz timeline as the original file.
// Silence is trimmed for inference only. Adjacent windows never share speech.
const hz=16000,block=320
export function speechSpans(data){
 const count=Math.ceil(data.length/block)
 const level=new Float32Array(count)
 for(let i=0;i<count;i++){
 const end=Math.min(data.length,(i+1)*block)
 let sum=0,sum2=0
 for(let j=i*block;j<end;j++){sum+=data[j];sum2+=data[j]*data[j]}
 const n=end-i*block
 level[i]=Math.sqrt(Math.max(0,(sum2-sum*sum/n)/n))
 }
 const voiced=new Uint8Array(count)
 for(let i=0;i<count;i+=250){
 const around=level.slice(Math.max(0,i-110),Math.min(count,i+360)).sort()
 const floor=around[Math.floor(.10*around.length)]
 const loud=around[Math.floor(.95*around.length)]
 const threshold=Math.max(.00018,floor*1.14,Math.min(loud*.42,Math.max(loud*.026,floor*1.5)))
 for(let k=i;k<Math.min(count,i+250);k++)voiced[k]=level[k]>threshold?1:0
 }
 // Require sustained activity. A click in an otherwise silent gap should
 // not become a separate phrase. Preserve brief replies such as "是".
 const active=[]
 for(let i=0;i<count;i++){
 if(!voiced[i])continue
 let hits=0
 for(let j=i-3;j<=i+3;j++)hits+=voiced[j]||0
 if(hits>=3)active.push(i)
 }
 if(active.length<4)return []
 const regions=[]
 let start=active[0],last=start,hits=0
 for(const i of active){
 if(i-last>27){
 if(hits>=4)regions.push({start,end:last+1})
 start=i;hits=0
 }
 hits++;last=i
 }
 if(hits>=4)regions.push({start,end:last+1})
 const result=[]
 for(let r=0;r<regions.length;r++){
 const region=regions[r]
 let a=Math.max(0,region.start-10)
 const end=Math.min(count,region.end+11)
 while(end-a>550){
 // Cut long turns in their quietest valley, leaving at least 1.8 s
 // for the next turn. No repeated 4-second context at the joins.
 let best=a+355,score=Infinity
 const limit=Math.min(a+520,end-90)
 for(let i=a+240;i<=limit;i++){
 let total=0
 for(let j=i-4;j<=i+4;j++)total+=level[j]
 total=(total+1e-6)*(1+Math.abs(i-a-400)/220)
 if(total<score){score=total;best=i}
 }
 result.push([a*block,best*block])
 a=best
 }
 if(end>a)result.push([a*block,Math.min(data.length,end*block)])
 }
 return result
}
export function preparePCM(input){
 const out=new Float32Array(input.length)
 let mean=0,peak=0,energy=0
 for(const sample of input)mean+=sample
 mean/=Math.max(1,input.length)
 for(const sample of input){
 const x=sample-mean
 peak=Math.max(peak,Math.abs(x));energy+=x*x
 }
 const gain=Math.min(24,.94/Math.max(peak,1e-5),.08/Math.max(.0001,Math.sqrt(energy/input.length)))
 // Fixed, tiny triangular dither avoids log-mel artifacts in digital silence.
 let seed=137
 const jitter=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
 for(let i=0;i<input.length;i++)out[i]=(input[i]-mean)*gain+(jitter()-jitter())/16384
 return out
}
