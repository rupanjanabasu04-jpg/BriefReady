const $=id=>document.getElementById(id)
const tabs=[...document.querySelectorAll('.tabs button')]
let state,tab=0,previous,timer,controller
function notify(text){
 $('notice').textContent=text
 clearTimeout(timer)
 timer=setTimeout(()=>$('notice').textContent='',3000)
}
function persist(){
 try{
   if($('save').checked) localStorage.setItem('briefready',JSON.stringify(state||{text:$('request').value}))
   else localStorage.removeItem('briefready')
 }catch{notify('Storage unavailable. Copy your work before leaving.')}
}
function element(parent,tag,text){
 const node=document.createElement(tag)
 node.textContent=text
 parent.append(node)
 return node
}
function highlight(row){
 const box=row.reply?$('history'):$('source')
 const text=box.textContent
 const start=!row.reply && text.slice(row.start,row.end)===row.quote ? row.start : text.indexOf(row.quote)
 if(start<0)return
 box.textContent=text.slice(0,start)
 const mark=element(box,'mark',row.quote)
 box.append(text.slice(start+row.quote.length))
 mark.scrollIntoView({block:'center'})
}
function render(){
 $('resultMode').textContent=state.mode==='ai'?'Gemini review · Check the source quotes':state.mode==='fallback'?'Gemini unavailable. Local review is ready. Edit the brief or retry.':'Local review'
 $('retry').hidden=state.mode!=='fallback'
 $('start').hidden=true
 $('work').hidden=false
 $('source').textContent=state.text
 $('history').textContent=state.replies.map(t=>'Reply · '+t).join('\n')
 $('undo').hidden=!previous
 tabs.forEach((button,i)=>button.classList.toggle('active',i===tab))
 $('findings').hidden=tab!==0
 $('output').hidden=tab===0
 $('draft').placeholder=tab===2?'No open questions. Add a question here if needed.':''
 $('draft').value=state.edits[tab]??outputs(state.rows)[tab-1]??''
 $('copy').textContent=tab===1?'Copy brief':'Copy questions'
 $('findings').replaceChildren()
 for(const status of ['Confirmed','Unclear','Missing','Excluded']){
   for(const row of state.rows.filter(r=>r.status===status)){
     const article=element($('findings'),'article','')
     const badge=element(article,'b',status)
     badge.className=status.toLowerCase()
     if(status==='Confirmed' && row.key!=='task')badge.textContent+=' · Agreed detail'
     if(row.message!==row.quote) article.append(row.message)
     if(row.quote) element(article,'button','“'+row.quote+'” ↗').onclick=()=>highlight(row)
   }
 }
 persist()
}
tabs.forEach((button,i)=>button.onclick=()=>{tab=i;render()})
$('help').onclick=()=>document.querySelector('dialog').showModal()
$('close').onclick=()=>document.querySelector('dialog').close()
$('request').oninput=()=>{
 $('count').textContent=$('request').value.length+' / 10,000'
 if(!state && $('save').checked)persist()
}
$('example').onclick=()=>{
 if($('request').value && !confirm('Replace the current message with the example?'))return
 $('request').value='Build a modern website quickly. We need a contact form but no online payments. Launch by 10 March. Actually, we need it by 1 March.'
 $('ai').checked=false
 $('ai').onchange()
 $('request').oninput()
 $('request').focus()
}
$('ai').onchange=()=>{$('privacy').hidden=!$('ai').checked}
$('retry').onclick=()=>{
 $('edit').click()
 $('ai').checked=true
 $('ai').onchange()
 $('entry').requestSubmit()
}
$('entry').onsubmit=async e=>{
 e.preventDefault()
 const text=$('request').value
 const useAI=$('ai').checked
 if(text.length>10000) return notify('Please shorten this request to 10,000 characters.')
 if(!text.trim()) return notify('Paste a request first.')
 if(state && state.text===text && (state.mode==='ai')===useAI){
   render()
   return
 }
 if(state && (state.replies.length || Object.keys(state.edits).length) &&
    !confirm('Replace your current edits and replies if the new review succeeds?')) return
 let rows=analyze(text)
 let mode='local'
 if(useAI){
   controller=new AbortController()
   const signal=controller.signal
   const timeout=setTimeout(()=>controller.abort(),20000)
   $('submit').textContent='Checking request…'
   for(const control of $('entry').elements) control.disabled=true
   try{
     const response=await fetch('/api/review',{
       method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal
     })
     if(!response.ok) throw Error('Review unavailable')
     const data=await response.json()
     if(!Array.isArray(data.rows) || !data.rows.length) throw Error('Empty review')
     rows=data.rows
     mode='ai'
   }catch{
     if(state && state.text===text){
       render()
       notify('Gemini unavailable. Your previous review is saved.')
       return
     }
     mode='fallback'
   }finally{
     clearTimeout(timeout)
     for(const control of $('entry').elements) control.disabled=false
     $('submit').textContent='Review request　→'
   }
 }
 state={text,rows,mode,replies:[],edits:{}}
 previous=null
 $('changes').replaceChildren()
 $('reply').value=''
 tab=0
 render()
 scrollTo(0,0)
}
$('edit').onclick=()=>{
 $('work').hidden=true
 $('start').hidden=false
 $('request').focus()
}
function clear(){
 if(!confirm('Clear this request and its saved draft?'))return
 $('save').checked=false
 persist()
 state=undefined
 previous=null
 $('request').value=''
 $('reply').value=''
 $('changes').replaceChildren()
 $('work').hidden=true
 $('start').hidden=false
 $('ai').checked=false
 $('ai').onchange()
 $('request').oninput()
 $('request').focus()
}
$('reset').onclick=clear
$('brand').onclick=e=>{e.preventDefault();if(state)$('edit').click()}
$('save').onchange=persist
$('draft').oninput=()=>{state.edits[tab]=$('draft').value;persist()}
$('restore').onclick=()=>{
 if(confirm('Replace your edits with the current suggestions?')){
   delete state.edits[tab]
   render()
 }
}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('draft').value);notify('Copied')}
 catch{$('draft').select();notify('Text selected. Use your device’s Copy action.')}
}
$('reply').oninput=()=>$('changes').replaceChildren()
$('preview').onclick=()=>{
 const text=$('reply').value.trim()
 const box=$('changes')
 box.replaceChildren()
 const matches=replyChanges(state.rows,text)
 if(!matches.length)box.textContent='No matching decision found. Try an explicit date, page count or content owner.'
 const labels={date:'Deadline',pages:'Page count',copy:'Text owner',images:'Image owner',done:'Sign-off'}
 for(const row of matches){
   const panel=element(box,'article','')
   element(panel,'b',labels[row.key])
   const old=state.rows.filter(item=>item.key===row.key && item.status!=='Excluded')
   element(panel,'div',old.map(item=>item.quote||'To be confirmed').join(' / ')+' → '+row.quote)
   const actions=element(panel,'div','')
   actions.className='line'
   element(actions,'button','Approve').onclick=()=>{
     previous=structuredClone(state)
     const rows=state.rows.filter(item=>!old.includes(item))
     rows.push({...row,reply:true})
     state.edits=mergeDraftEdits(state.edits,state.rows,rows)
     state.rows=rows
     if(!state.replies.includes(text))state.replies.push(text)
     panel.remove()
     render()
     notify('Change approved. Check your edited text before copying.')
   }
   element(actions,'button','Keep pending').onclick=()=>panel.remove()
 }
}
$('undo').onclick=()=>{
 if(!previous)return
 state={...previous,edits:mergeDraftEdits(state.edits,state.rows,previous.rows)}
 previous=null
 $('changes').replaceChildren()
 render()
}
try{
 const saved=JSON.parse(localStorage.getItem('briefready'))
 if(saved){
   $('save').checked=true
   $('request').value=saved.text
   if(saved.rows){state=saved;$('ai').checked=state.mode==='ai';$('ai').onchange();render()}
   $('request').oninput()
 }
}catch{notify('Saved draft unavailable')}
