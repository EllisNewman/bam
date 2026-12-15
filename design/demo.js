// Local interaction study only. No network or persistent state.
const $=id=>document.getElementById(id)
const players=['小满','阿晴','シロコ','小遥']
const seats=['south','east','north','west']
const colors=['#86ddff','#ffc1c8','#baaafa','#ffdf87']
function mascot(i){
 const ears=[
 'M18 45L15 14L42 30H55L78 14L77 48',
 'M27 42Q2 -6 33 8L45 35H52Q58 -7 75 10L67 45',
 'M19 48C-9 24 24 4 38 31H57C72 4 103 25 76 48',
 'M18 50L8 16Q38 22 42 35H56Q67 17 88 16L78 50'
 ]
 return '<svg viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" fill="'+colors[i]+'"/><path d="M4 96Q8 71 48 71T92 96" fill="#264367"/><path d="M30 80L48 96L66 80" fill="white"/><g stroke="#243e59" stroke-width="3.5" stroke-linejoin="round"><path fill="white" d="'+ears[i]+'"/><path fill="white" d="M17 42Q47 15 79 42Q98 85 48 82Q-2 85 17 42Z" stroke-dasharray="180 14 26 14"/></g><path fill="'+colors[i]+'" d="M43 32L49 44L54 32Z"/><path stroke="#203655" stroke-width="6" stroke-linecap="round" d="M32 54v6M64 54v6"/><path d="M42 65Q44 70 48 65Q52 70 54 65" fill="none" stroke="#203655" stroke-width="2.5"/><path d="M23 66h9M64 66h9" stroke="#ffadb4" stroke-width="5"/></svg>'
}
let hand,river,selected,historyLog,drag,locked
function reset(){
 hand=[...'ホシノヒナアルカツミヨ']
 river=[...'リキフサネマセイコクシタ']
 selected=[7];locked=false
 historyLog=river.map((v,i)=>players[i%4]+' 打出了 '+v)
 render()
}
function render(){
 seats.forEach((s,i)=>document.querySelector('.'+s).innerHTML=mascot(i)+'<div>'+players[i]+(i===2?' [BOT]':'')+'<em>'+['本人 · '+hand.length+' 张','在线 · 10 张','Lv.3 · 10 张','在线 · 10 张'][i]+'</em></div>')
 $('deck').innerHTML='牌堆　<b>34</b> 张'
 $('turn').innerHTML='第 4 轮<b>▸ '+(locked?'阿晴的回合':'你的回合')+'</b>'
 $('count').textContent=river.length
 $('river').innerHTML=river.map(v=>'<b>'+v+'</b>').join('')
 $('river').scrollTop=$('river').scrollHeight
 $('hand').innerHTML=hand.map((v,i)=>'<button aria-label="第 '+(i+1)+' 张 '+v+'"></button>').join('')
 paint()
}
function paint(cards=hand,moving=-1){
 Array.from($('hand').children).forEach((el,i)=>{
  const v=cards[i],on=moving<0&&selected.includes(i)
  el.textContent=v;el.dataset.next=nextFace[v]===v?'':'↻ '+nextFace[v]
  el.className=i===moving?'moving':on?'chosen':''
  el.setAttribute('aria-pressed',on);el.disabled=locked
 })
 showPins(cards,moving>=0)
 const v=hand[selected[0]],one=selected.length===1
 $('swap').disabled=selected.length!==2
 $('play').disabled=!one
 $('change').disabled=!one||nextFace[v]===v
 $('tip').textContent=locked?'样稿演示至此，点消息可重置':one?'已选 '+v+(nextFace[v]!==v?'　可变为 '+nextFace[v]:'　不可变牌'):selected.length?'已选两张 · 交换位置':'拖动排序，或选两张交换'
 document.querySelectorAll('.actions button').forEach(b=>{if(locked)b.disabled=true})
}
function select(i){
 if(locked)return
 selected=selected.includes(i)?selected.filter(x=>x!==i):selected.length===2?[i]:[...selected,i]
 paint()
}
const rack=$('hand')
rack.onclick=e=>{if(e.detail===0&&e.target.tagName==='BUTTON')select([...rack.children].indexOf(e.target))}
rack.onpointerdown=e=>{
 if(locked||drag||e.button!==0||e.target.tagName!=='BUTTON')return
 rack.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:[...rack.children].indexOf(e.target),slots:[...rack.children].map(el=>el.getBoundingClientRect())}
}
rack.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const x=e.clientX,y=e.clientY,{slots,from}=drag
 if(!drag.active&&Math.hypot(x-drag.x,y-drag.y)<6)return
 drag.active=true
 const r=rack.getBoundingClientRect()
 drag.preview=null
 if(x<r.left||x>r.right||y<r.top-12||y>r.bottom)return paint()
 const row=slots.filter(s=>y>=s.top&&y<=s.bottom)
 if(!row.length)return paint()
 let to=slots.findIndex(s=>row.includes(s)&&x>=s.left&&x<=s.right)
 if(to<0){
  const gap=row.find(s=>s.left>x)
  const before=gap?slots.indexOf(gap):slots.indexOf(row.at(-1))+1
  to=before-(from<before?1:0)
 }
 const copy=hand.slice()
 copy.splice(to,0,copy.splice(from,1)[0])
 drag.preview=copy;paint(copy,to)
}
function cancel(){drag=null;paint()}
rack.onpointercancel=rack.onlostpointercapture=cancel
rack.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 rack.onpointermove(e)
 const {active,preview,from}=drag
 drag=null
 if(!active)return select(from)
 if(preview){hand=preview;selected=[];render()}else paint()
}
function swapTiles(){
 const [a,b]=selected
 ;[hand[a],hand[b]]=[hand[b],hand[a]]
 selected=[];render()
}
function flip(){
 const i=selected[0]
 hand[i]=nextFace[hand[i]];render()
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)rack.children[i].animate([{transform:'scaleX(.2)'},{transform:'scaleX(1)'}],{duration:140})
}
function score(){
 const groups=matchNames(hand)
 return (groups.map(g=>g.name).join(' · ')||'未组成姓名')+'　'+pointsFor(groups)+' 分'
}
function modal(title,content){
 $('body').innerHTML='<h2>'+title+'</h2>'+content
 $('sheet').showModal()
}
function judge(){modal('判定预览',score()+'<p>仅本人可见。继续理牌后请重新判定。</p>')}
const restart='<button onclick="board()">重置样稿</button>'
function settle(){modal('确认结算？',score()+'<p>锁定手牌，退出后续回合。其他人仍可继续。</p><button onclick="finish()">确认结算</button>')}
function finish(){modal('已结算',score()+'<p>等待全局结束后公开所有手牌。</p><button onclick="results()">查看独立终局示例</button>'+restart)}
function discard(){
 const v=hand.splice(selected[0],1)[0]
 selected=[];locked=true;river.push(v);historyLog.push('小满 打出了 '+v);render()
}
function logs(){modal('对局消息',historyLog.join('<br>')+restart)}
function help(){modal('天台点名簿','拖动插入，选两张交换。选一张变牌或出牌，出牌结束回合。轮到你且不足 11 张时自动摸牌。<p>从左向右优先取最长姓名，计分后跳过。2 / 3 / 4 字得 30 / 50 / 90 分。同校两组加 20，每多一组再加 10。</p>摸完末张或全员结算后比总分，同分可并列。')}
function summary(){
 let unseen=pool
 for(let v of hand.concat(river)){
  while(!pool.includes(v))v=nextFace[v]
  unseen=unseen.replace(v,'')
 }
 modal('牌堆 · 剩余 34 张','初始 87 张　已出 '+river.length+' 张<p>含对手暗牌，下列为单种上限，不能求和。变牌按原字统计。</p>'+[...new Set(unseen)].map(v=>v+' ×'+(unseen.split(v).length-1)).join('　')+'<button onclick="help()">计分与规则</button>')
}
function boardView(){$('cover').hidden=true;$('results').hidden=true;document.querySelector('main').inert=false}
function home(){history.replaceState(null,'','#home');$('cover').hidden=false;document.querySelector('main').inert=true}
function board(){$('results').hidden=true;history.replaceState(null,'',location.pathname);$('sheet').close();$('cover').hidden=true;document.querySelector('main').inert=false;reset()}
document.onkeydown=e=>{
 if(!$('results').hidden||$('sheet').open||!$('cover').hidden||locked||e.repeat)return
 if(e.key==='Escape'){selected=[];cancel();return}
 if(e.target.tagName==='BUTTON'||drag)return
 if(e.key===' '){e.preventDefault();judge()}
 if(e.key==='Enter'&&selected.length===1)discard()
}
reset()
if(location.hash==='#home')home()
if(location.hash==='#results')results()
window.onhashchange=()=>{boardView();if(location.hash==='#home')home();if(location.hash==='#results')results()}
