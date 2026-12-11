(()=>{
 const page=document.body.dataset.worksPage;
 const safe=u=>{try{const x=new URL(u);return x.protocol==='https:'&&x.hostname.endsWith('.public.blob.vercel-storage.com')}catch{return false}};
 const el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text)x.textContent=text;return x};
 function heart(id,title){const b=el('button','heart-button');b.type='button';b.dataset.heart='work-'+id;b.setAttribute('aria-label',title+' 하트');b.setAttribute('aria-pressed','false');b.disabled=true;const i=el('span','heart-icon','♡');i.setAttribute('aria-hidden','true');b.append(i,document.createTextNode(' '),el('span','heart-count','–'));return b}
 function insert(w){
  if(!w || !safe(w.mediaUrl) || (w.coverUrl&&!safe(w.coverUrl)) || !/^[a-f0-9-]{36}$/.test(w.id) || typeof w.title!=='string')return;
  if(page==='stories' && w.category==='story'){
   const list=document.querySelector('.book-list'),article=el('article','book'),info=el('div','book-info'),link=el('a','book-cover');link.href=w.mediaUrl;link.target='_blank';link.rel='noopener noreferrer';if(w.coverUrl){const img=el('img');img.src=w.coverUrl;img.alt=w.title+' 표지';link.append(img)}else link.textContent='동화 읽기';const read=el('a','read-book','동화 읽기');read.href=w.mediaUrl;read.target='_blank';read.rel='noopener noreferrer';info.append(el('h3','',w.title),el('p','',w.description),read);article.append(link,info);list.prepend(article);
  } else if((page==='videos'&&w.category==='story-video')||(page==='gaeto-videos'&&w.category==='gaeto-video')){
   const video=el('video');video.controls=true;video.preload='metadata';video.playsInline=true;video.src=w.mediaUrl;if(w.coverUrl)video.poster=w.coverUrl;
   const article=el('article',page==='videos'?'video-card':'gaeto-card'), info=el('div',page==='videos'?'video-info':'gaeto-card-info');info.append(el('h3','',w.title),heart(w.id,w.title));if(w.description)info.append(el('p','',w.description));if(page==='videos')article.append(info,video);else article.append(video,info);document.querySelector(page==='videos'?'.video-list':'.gaeto-grid').append(article);
  }else if(page==='portfolio' && ['ai','real','baby','video'].includes(w.category)){
   const item=el('div','photo-item');item.dataset.album=w.category;if(w.category==='video'){const v=el('video');v.src=w.mediaUrl;v.controls=true;v.preload='metadata';v.style.width='100%';if(w.coverUrl)v.poster=w.coverUrl;item.append(v)}else{const a=el('a','photo');a.href=w.mediaUrl;a.dataset.photo='';a.setAttribute('aria-label',w.title+' 크게 보기');const image=el('img');image.src=w.mediaUrl;image.alt=w.title;image.loading='lazy';a.append(image);item.append(a)}item.append(heart(w.id,w.title));document.querySelector('.photo-grid').prepend(item);
  }
 }
 function script(src){return new Promise(resolve=>{const s=document.createElement('script');s.src=src;s.onload=s.onerror=resolve;document.body.append(s)})}
 async function init(){
  try {const c=new AbortController(),timer=setTimeout(()=>c.abort(),5000);const r=await fetch('/api/works',{signal:c.signal});clearTimeout(timer);if(r.ok){const data=await r.json();if(Array.isArray(data.works))data.works.forEach(insert)}}catch{}
  if(page==='portfolio')await script('portfolio.js');
  if(page!=='stories')await script('hearts.js');
 }
 init();
})();
