(()=>{
 'use strict'
 const el=id=>document.getElementById(id)
 const params=new URLSearchParams(location.search)
 const port=el('port'),guide=el('guide'),ocean=el('ocean'),track=el('line')
 const quality=guide.querySelector('form').elements.quality
 if(['standard','compact'].includes(params.get('mode')))quality.value=params.get('mode')
 let index=Math.max(0,places.findIndex(d=>d.id===params.get('place')))
 let pass=0
 const buttons=places.map((p,n)=>{
  const button=document.createElement('button')
  const item=document.createElement('img')
  item.alt='';item.draggable=false;item.src='views/'+p.id+'-t.webp'
  const name=document.createElement('span')
  name.textContent=p.title
  button.append(item,name)
  button.type='button';button.setAttribute('aria-label',p.title);button.title=p.title
  button.addEventListener('click',()=>choose(n))
  track.appendChild(button)
  return button
 })
 function link(){
  const d=places[index],q='?place='+d.id+(quality.value==='auto'?'':'&mode='+quality.value)
  el('manage').href='./manage/'+(quality.value==='auto'?'':'?mode='+quality.value)
  el('enter').href='./walk/'+q
  el('enter').setAttribute('aria-label','自由漫游，从'+d.title+'出发'+(matchMedia('(pointer:coarse)').matches?'，手机横屏':''))
  try{history.replaceState(null,'',index===0&&quality.value==='auto'?location.pathname:q)}catch{}
 }
 function show(d){
  const seq=++pass
  const old=el('scenery')
  if(old.dataset.place===d.id)return
  const pic=document.createElement('picture')
  pic.dataset.place=d.id
  const src=document.createElement('source')
  const img=document.createElement('img')
  img.alt=d.title+'的游戏实景';img.draggable=false
  src.media='(max-aspect-ratio: 9/10)'
  src.srcset='views/'+d.id+'-p.webp'
  pic.append(src,img)
  img.onerror=()=>{
   if(pic.isConnected&&src.parentNode){src.remove();img.src='views/'+d.id+'-t.webp'}
  }
  img.onload=()=>{
   if(seq===pass&&pic.isConnected)pic.classList.add('clear')
  }
  img.src='views/'+d.id+'.webp'
  pic.id='scenery'
  pic.className='incoming'
  old.replaceWith(pic)
 }
 function choose(n,moveFocus=false){
  index=(n+places.length)%places.length
  const d=places[index]
  port.dataset.place=d.id
  ocean.style.backgroundImage='url("views/'+d.id+'-t.webp")'
  show(d)
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  if(moveFocus)buttons[index].focus({preventScroll:true})
  el('place').textContent=d.title
  el('current').textContent=String(index+1).padStart(2,'0')
  el('intro').textContent=d.text
  link()
 }
 el('scenery').dataset.place=places[0].id
 el('before').onclick=()=>choose(index-1)
 el('after').onclick=()=>choose(index+1)
 el('tips').onclick=()=>guide.showModal()
 guide.addEventListener('click',e=>{if(e.target===guide)guide.close()})
 guide.addEventListener('change',link)
 window.addEventListener('keydown',e=>{
  if(port.inert||guide.open||el('playlistPanel').open||e.ctrlKey||e.metaKey||e.altKey)return
  const moves={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:places.length-1}
  if(!Object.hasOwn(moves,e.key))return
  e.preventDefault();choose(moves[e.key],track.contains(document.activeElement))
 })
 let touch
 port.addEventListener('pointerdown',e=>{
  if(e.isPrimary&&!e.target.closest('button,a'))touch={id:e.pointerId,x:e.clientX,y:e.clientY}
 })
 port.addEventListener('pointercancel',()=>{touch=null})
 port.addEventListener('pointerup',e=>{
  if(!touch||touch.id!==e.pointerId)return
  const dx=e.clientX-touch.x,dy=e.clientY-touch.y
  touch=null
  if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.4)choose(index-Math.sign(dx))
 })
 choose(index)
})()
