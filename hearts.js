(()=>{
  const endpoint='https://script.google.com/macros/s/AKfycbwQ3JPcDP5QKdahIivpVNaDK7S_zWQ1lCY89k6Kng8LpbyYZL2iE3_VIxDuUeXNZZ_E/exec';
  const buttons=[...document.querySelectorAll('[data-heart]')]; if(!buttons.length)return;
  const message=document.createElement('p');message.className='heart-message';message.setAttribute('role','status');message.setAttribute('aria-live','polite');
  const section=document.querySelector('main section');if(section)section.appendChild(message);
  let visitor, liked={};
  try{visitor=localStorage.getItem('gaeto-heart-visitor');if(!visitor){visitor=crypto.randomUUID();localStorage.setItem('gaeto-heart-visitor',visitor)}liked=JSON.parse(localStorage.getItem('gaeto-heart-likes')||'{}');if(!liked||typeof liked!=='object')liked={};}
  catch(e){message.textContent='하트를 저장하려면 브라우저 저장 기능을 허용해 주세요.';return;}
  function draw(button,count){const on=!!liked[button.dataset.heart];button.setAttribute('aria-pressed',String(on));button.querySelector('.heart-icon').textContent=on?'♥':'♡';button.querySelector('.heart-count').textContent=String(count);}
  const counts={};let ready=false;
  function load(){
    const callback='heartcb_'+crypto.randomUUID().replace(/-/g,'_');const script=document.createElement('script');let done=false;
    const timer=setTimeout(()=>finish(null),15000);
    function finish(data){if(done)return;done=true;clearTimeout(timer);delete window[callback];script.remove();if(!data||data.ok!==true){message.textContent='하트 수를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';return;}
      Object.assign(counts,data.counts||{});ready=true;buttons.forEach(b=>{draw(b,Number(counts[b.dataset.heart]||0));b.disabled=false});message.textContent='';}
    window[callback]=finish;script.onerror=()=>finish(null);script.src=endpoint+'?callback='+encodeURIComponent(callback);document.head.appendChild(script);
  }
  const pending=new Map();
  window.addEventListener('message',event=>{
    let host;try{host=new URL(event.origin).hostname}catch(e){return}if(!(host==='script.googleusercontent.com'||host.endsWith('.googleusercontent.com')))return;
    const data=event.data;if(!data||data.kind!=='heart'||!pending.has(data.requestId))return;
    const entry=pending.get(data.requestId);
    clearTimeout(entry.timer);entry.frame.remove();pending.delete(data.requestId);entry.button.disabled=false;
    if(data.ok!==true||data.item!==entry.item||typeof data.count!=='number'||data.liked!==entry.desired){message.textContent='하트를 저장하지 못했습니다. 잠시 후 다시 눌러 주세요.';return;}
    liked[entry.item]=data.liked;try{localStorage.setItem('gaeto-heart-likes',JSON.stringify(liked))}catch(e){message.textContent='하트는 저장됐지만 이 브라우저에 선택 상태를 기억하지 못했습니다.'}
    counts[entry.item]=data.count;buttons.filter(b=>b.dataset.heart===entry.item).forEach(b=>draw(b,data.count));
  });
  buttons.forEach(button=>button.addEventListener('click',()=>{
    if(!ready||button.disabled)return;const item=button.dataset.heart,desired=!liked[item],id=crypto.randomUUID();button.disabled=true;message.textContent='';
    const frame=document.createElement('iframe');frame.hidden=true;frame.name='heart_'+id.replace(/-/g,'');frame.title='하트 저장 결과';document.body.appendChild(frame);
    const form=document.createElement('form');form.hidden=true;form.method='POST';form.action=endpoint;form.target=frame.name;
    for(const [name,value] of Object.entries({action:'heart',requestId:id,item,visitor,liked:desired?'1':'0'})){const input=document.createElement('input');input.name=name;input.value=value;form.appendChild(input)}
    document.body.appendChild(form);const timer=setTimeout(()=>{if(!pending.has(id))return;pending.delete(id);frame.remove();button.disabled=false;message.textContent='저장 확인이 지연되고 있습니다. 새로고침 후 확인해 주세요.'},45000);
    pending.set(id,{button,item,desired,frame,timer});form.submit();form.remove();
  }));
  load();
})();