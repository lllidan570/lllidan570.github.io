// Signal processing for 16 kHz Paraformer. 25 ms Hamming windows, 10 ms shift,
// 80 log-mel bands and seven-frame context subsampled by a factor of six.
const rate=16000,N=512,frame=400,hop=160,bands=80,dim=560
const windowing=Float64Array.from({length:frame},(_,i)=>.54-.46*Math.cos(2*Math.PI*i/(frame-1)))
const reverse=Uint16Array.from({length:N},(_,i)=>{
 let n=0
 for(let k=1;k<N;k*=2){n=n*2+(i&1);i>>=1}
 return n
})
const cos=Float64Array.from({length:N/2},(_,i)=>Math.cos(2*Math.PI*i/N))
const sin=Float64Array.from({length:N/2},(_,i)=>-Math.sin(2*Math.PI*i/N))
const mel=hz=>1127*Math.log1p(hz/700)
const low=mel(20),step=(mel(rate/2)-low)/(bands+1)
const filters=Array.from({length:bands},(_,i)=>{
 const row=[]
 for(let j=1;j<N/2;j++){
 const weight=1-Math.abs((mel(j*rate/N)-low)/step-1-i)
 if(weight>0)row.push([j,weight])
 }
 return row
})
function power(samples,start,re,im){
 let mean=0
 for(let n=0;n<frame;n++)mean+=samples[start+n]
 mean/=frame
 let last=samples[start]-mean
 re.fill(0);im.fill(0)
 for(let n=0;n<frame;n++){
 const x=samples[start+n]-mean
 re[reverse[n]]=32768*windowing[n]*(x-.97*last)
 last=x
 }
 for(let len=2;len<=N;len*=2){
 const half=len/2
 for(let offset=0;offset<N;offset+=len){
 for(let i=offset,k=0;i<offset+half;i++,k+=N/len){
 const j=i+half
 const a=cos[k]*re[j]-sin[k]*im[j]
 const b=sin[k]*re[j]+cos[k]*im[j]
 re[j]=re[i]-a;im[j]=im[i]-b
 re[i]+=a;im[i]+=b
 }
 }
 }
 for(let i=0;i<N/2;i++)re[i]=re[i]*re[i]+im[i]*im[i]
}
export function features(audio,cmvn){
 if(audio.length<frame)throw Error('音频片段过短')
 const count=1+Math.floor((audio.length-frame)/hop)
 const re=new Float64Array(N),im=new Float64Array(N),logMel=new Float32Array(count*bands)
 for(let t=0;t<count;t++){
 power(audio,t*hop,re,im)
 for(let m=0;m<bands;m++){
 let energy=0
 for(const [k,weight] of filters[m])energy+=re[k]*weight
 logMel[t*bands+m]=Math.log(Math.max(1.192092896e-7,energy))
 }
 }
 const frames=Math.ceil(count/6)
 const packed=new Float32Array(frames*dim)
 for(let t=0;t<frames;t++){
 for(let k=0;k<7;k++){
 const row=Math.max(0,Math.min(count-1,t*6+k-3))*bands
 for(let m=0;m<bands;m++){
 const column=k*bands+m
 packed[t*dim+column]=(logMel[row+m]+cmvn[0][column])*cmvn[1][column]
 }
 }
 }
 return {frames,packed}
}
export async function decodePCM(ort,session,config,samples){
 const {frames,packed}=features(samples,config.cmvn)
 const speech=new ort.Tensor('float32',packed,[1,frames,dim])
 const speech_lengths=new ort.Tensor('int32',Int32Array.of(frames),[1])
 const outputs=await session.run({speech,speech_lengths})
 try{
 const logits=outputs.logits
 const classes=logits.dims.at(-1)
 const scores=logits.data
 const steps=Math.min(Number(outputs.token_num.data[0]),scores.length/classes)
 let content='',margin=0,lastWord=false,subword=false
 for(let i=0;i<steps;i++){
 const base=i*classes
 let top=-Infinity,second=-Infinity,id=0
 for(let j=0;j<classes;j++){
 const score=scores[base+j]
 if(score>top){second=top;top=score;id=j}
 else if(score>second)second=score
 }
 const token=config.tokens[id]
 if(!token||id<4||token==='<unk>')continue
 margin+=Math.min(8,top-second)
 const word=/^[a-zA-Z]/.test(token)
 content+=(lastWord&&!subword&&word?' ':'')+token.replace(/@@$/,'')
 subword=token.endsWith('@@');lastWord=word
 }
 return {text:content.trim(),margin:margin/Math.max(1,steps),steps}
 }finally{
 for(const value of Object.values(outputs))value.dispose?.()
 speech.dispose?.();speech_lengths.dispose?.()
 }
}
