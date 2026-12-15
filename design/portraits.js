// Local standard-mode preview. Production results must consume each seat's matches.
function matchNames(cards){
 const groups=[]
 for(let i=0;i<cards.length;){
  let name=''
  for(let n=Math.min(4,cards.length-i);n>=2;n--){
   const test=cards.slice(i,i+n).join('')
   if(names[test]){name=test;break}
  }
  if(!name){i++;continue}
  groups.push({name,startIndex:i,endIndex:i+name.length-1})
  i+=name.length
 }
 return groups
}
function pointsFor(groups){
 const schools={}
 let total=0
 for(const {name} of groups){
  const school=names[name]
  schools[school]=(schools[school]||0)+1
  total+=({2:30,3:50,4:90})[name.length]
 }
 for(const count of Object.values(schools))if(count>=2)total+=10*count
 return total
}

// Original stand-ins. Each roster entry keeps its own palette, fringe and clip.
function portrait(name){
 const id=studentIds[name]
 if(id==null)return '<span class="pin fallback">?</span>'
 const seed=(Object.keys(studentIds).indexOf(name)*37)%126
 const hue=[197,12,278,155,338,39,227,175,320][seed%9]
 const hair='hsl('+hue+' 55% 67%)',shade='hsl('+hue+' 39% 37%)'
 const ink='#342f50',iris='hsl('+((hue+175)%360)+' 65% 49%)'
 const bangs=[
 'M5 57Q2 6 49 5Q91 4 95 59Q71 53 60 28Q57 43 40 51L42 34Q30 49 5 57',
 'M6 57Q0 5 51 4Q96 5 94 55L79 46L78 50L51 48L46 33L43 49L20 50L18 43Z',
 'M6 60Q1 8 48 4Q97 3 94 57Q71 51 59 32L67 51Q45 44 38 27Q35 51 6 60',
 'M5 55Q2 2 50 4Q94 5 95 57Q76 51 67 34Q55 50 28 51L40 39Q21 50 5 55'
 ][Math.floor(seed/9)%4]
 const eye='<path d="M22 56Q30 51 40 56" stroke="'+ink+'" fill="none" stroke-width="4" stroke-linecap="round"/><ellipse cx="32" cy="63" rx="7" ry="10" fill="'+ink+'"/><ellipse cx="32" cy="67" rx="5.6" ry="5" fill="'+iris+'"/><circle cx="29" cy="59" r="3" fill="white"/>'
 const clip=['M74 25l4 7 8 1-7 5 2 8-7-5-7 5 2-8-7-5 8-1Z','M69 25h17v6H69zm4 10h14v5H73z','M75 22l10 12-10 11-10-11Z','M75 44Q53 28 68 25Q73 25 75 29Q87 19 88 30Q87 37 75 44'][Math.floor(seed/36)]
 return `<span class="pin" data-id="${id}" aria-hidden="true"><span><svg viewBox="0 0 100 92">
 <rect width="100" height="92" fill="hsl(${hue} 88% 90%)"/>
 <path fill="${shade}" d="M1 100Q-5 -2 48 -2Q103 -5 99 100"/>
 <path d="M10 55Q9 12 50 12T90 55Q87 85 50 87Q13 85 10 55" fill="#ffeadf"/>
 <path fill="${hair}" stroke="${shade}" stroke-width="2" d="M12 30Q0 45 4 93Q16 90 23 82Q14 71 20 39M87 30Q101 48 96 93Q85 90 77 82Q86 71 80 39"/>
 <path fill="${hair}" stroke="${shade}" stroke-width="2" d="${bangs}"/>
 <path d="M18 28Q40 6 65 17" stroke="white" opacity=".55" fill="none" stroke-width="6" stroke-dasharray="14 3 5 3 9 3"/>
 ${eye}<g transform="translate(100) scale(-1 1)">${eye}</g>
 <path d="M20 73h8M72 73h8" stroke="#ffa4a2" stroke-width="5" stroke-linecap="round"/>
 <path d="M45 76Q50 81 55 76" fill="none" stroke="${ink}" stroke-width="2.4"/>
 <path fill="#fff7a4" stroke="${shade}" stroke-width="1.6" d="${clip}"/>
 <path fill="#264367" d="M22 96L34 83L50 90L66 83L80 96"/>
 </svg></span></span>`
}
const narrow=matchMedia('(max-width:720px)')
function showPins(cards,preview){
 const layer=$('pins'),cols=narrow.matches?6:11
 layer.classList.toggle('preview',preview)
 const groups=matchNames(cards)
 const key=cols+JSON.stringify(groups)
 if(layer.dataset.key===key)return
 layer.dataset.key=key
 const old=new Map([...layer.children].map(node=>[node.dataset.key,node]))
 const nodes=[]
 for(const {startIndex:a,endIndex:b,name} of groups){
  for(let i=a;i<=b;){
   const row=Math.floor(i/cols),end=Math.min(b,(row+1)*cols-1)
   const k=[name,a,b,i,cols].join('-')
   const node=old.get(k)||document.createElement('span')
   if(!old.has(k)){
    node.dataset.key=k
    node.className='range'+(i>a?' carry':'')+(end<b?' split':'')
    node.style.gridArea=(row+1)+' / '+(i%cols+1)+' / auto / span '+(end-i+1)
    if(i===a){
     node.innerHTML=portrait(name)
     node.setAttribute('role','img')
     node.setAttribute('aria-label',name+'，第 '+(a+1)+' 到 '+(b+1)+' 张')
    }
   }
   nodes.push(node);i=end+1
  }
 }
 for(const node of old.values())if(!nodes.includes(node))node.remove()
 nodes.forEach((node,i)=>{if(layer.children[i]!==node)layer.insertBefore(node,layer.children[i]||null)})
}
narrow.addEventListener('change',()=>{if(drag)cancel();else showPins(hand,false)})

function finalTiles(cards,groups){
 let html=''
 for(let i=0;i<cards.length;){
  const group=groups.find(g=>g.startIndex===i)
  const end=group?group.endIndex:i
  const tiles=cards.slice(i,end+1).map(v=>'<b>'+v+'</b>').join('')
  html+=group?'<span class="combo">'+portrait(group.name)+tiles+'</span>':tiles
  i=end+1
 }
 return html
}
function results(){
 $('sheet').close()
 $('cover').hidden=true
 document.querySelector('main').inert=true
 const page=$('results')
 page.hidden=false
 const seats=['ホシノヒナアルカツミヨ','ユウカマキエイミレンス','シロコノノミツキセタナ','リオリオフワネクテチサ'].map((s,i)=>{
  const cards=[...s],groups=matchNames(cards)
  return {i,cards,groups,score:pointsFor(groups)}
 }).sort((a,b)=>b.score-a.score)
 page.innerHTML='<div class="report"><header><button onclick="backToHand()">‹ 手牌</button><strong>终局成绩</strong><span></span><small>FINAL　/　04</small>四人示例　</header>'+
 seats.map(({i,cards,groups,score})=>{
  const rank=1+seats.findIndex(s=>s.score===score)
  return `<section class="record ${rank===1?'winner':''}"><div class="who"><i>${rank}</i>${mascot(i)}<strong>${players[i]}${i===0?' · 我':i===2?' [BOT]':''}</strong>${rank===1?'<em>胜者</em>':''}</div>
  <div class="total">${score} <small>分</small></div>
  <div class="sequence" lang="ja">${finalTiles(cards,groups)}</div>
  <div class="words" lang="ja">${groups.map(g=>g.name).join('　·　')||'未组成姓名'}</div></section>`
 }).join('')+'</div>'
 page.scrollTop=0
 page.querySelector('button').focus()
}
function backToHand(){
 history.replaceState(null,'',location.pathname)
 boardView()
}
