// Standalone audio conversion worker. Source distributed under GPL-2.0.
// The worker accepts one File and returns 16 kHz mono PCM in a transferable buffer.
self.onmessage=async({data:file})=>{
 try{
 const bytes=new Uint8Array(await file.arrayBuffer())
 const tag=new TextDecoder().decode(bytes.subarray(0,12))
 let kind
 if(tag.startsWith('RIFF')||/wav/i.test(file.type))kind='wav'
 else if(tag.startsWith('#!AMR')||/\.amr$/i.test(file.name))kind='amr'
 else if(tag.slice(4,8)==='ftyp'||/\.(m4a|mp4|aac)$/i.test(file.name)||/mp4|aac/.test(file.type))kind='aac'
 else if(tag.startsWith('ID3')||/\.mp3$/i.test(file.name)||/mpeg|mp3/.test(file.type))kind='mp3'
 if(!kind)throw Error('该浏览器无法解码这种录音，请用系统录音机导出为 MP3、WAV 或 M4A。')
 const {default:decode}=await import('./decode-'+kind+'.js')
 const {channelData,sampleRate}=await decode(bytes)
 const n=channelData[0]?.length
 if(!n||!sampleRate)throw Error('录音解码后没有声音数据。')
 if(n/sampleRate>1800)throw Error('录音超过 30 分钟，请拆分后导入。')
 const step=sampleRate/16000
 const pcm=new Float32Array(Math.floor(n/step))
 const count=channelData.length
 // Weighted box downsampling handles arbitrary source rates (including 44.1 kHz).
 for(let i=0;i<pcm.length;i++){
 const start=i*step,end=Math.min(n,(i+1)*step)
 let total=0
 for(let j=Math.floor(start);j<end;j++){
 let sample=0
 for(let c=0;c<count;c++)sample+=channelData[c][j]
 total+=sample*(Math.min(j+1,end)-Math.max(j,start))
 }
 pcm[i]=total/(count*step)
 }
 self.postMessage({pcm},[pcm.buffer])
 }catch(e){self.postMessage({error:e.message})}
}
