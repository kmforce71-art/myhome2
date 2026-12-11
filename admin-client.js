import { upload } from '@vercel/blob/client';
const $=s=>document.querySelector(s);
const form=$('#work-form'), status=$('#status'), login=$('#login'), logout=$('#logout');
const labels={story:'창작 동화', 'story-video':'동화 영상','gaeto-video':'개토 영상',ai:'포트폴리오 · AI 개토',real:'포트폴리오 · 실사 사진',video:'포트폴리오 · 실사 동영상',baby:'포트폴리오 · 아기 개토'};
function notice(s){status.textContent=s}
async function load(){
 try {const r=await fetch('/api/works?session=1');const data=await r.json();form.hidden=!data.authenticated;login.hidden=data.authenticated;logout.hidden=!data.authenticated;notice(data.authenticated?'로그인되었습니다.':'작품을 올리려면 관리자 계정으로 로그인해 주세요.');}
 catch{notice('로그인 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.')}
}
logout.addEventListener('click',async()=>{await fetch('/api/works?logout=1',{method:'POST'});await load()});
form.addEventListener('submit',async e=>{
 e.preventDefault();const file=$('#file').files[0],cover=$('#cover').files[0],category=$('#category').value;
 if(!file)return notice('작품 파일을 선택해 주세요.');
 if(file.size>500*1024*1024 || (cover && cover.size>10*1024*1024))return notice('작품은 500MB, 대표 사진은 10MB 이하로 선택해 주세요.');
 const isVideo=['story-video','gaeto-video','video'].includes(category), isPhoto=['ai','real','baby'].includes(category);
 if((isVideo && !['video/mp4','video/webm'].includes(file.type)) || (isPhoto && !['image/jpeg','image/png','image/webp'].includes(file.type)) || (category==='story' && file.type!=='application/pdf'))return notice(isVideo?'MP4 또는 WebM 영상을 선택해 주세요.':isPhoto?'JPG, PNG 또는 WebP 사진을 선택해 주세요.':'동화는 PDF 파일을 선택해 주세요.');
 const button=$('#submit');button.disabled=true;const id=crypto.randomUUID();
 try {
  notice('작품 파일을 올리고 있습니다. 창을 닫지 말아 주세요.');
  const a=await upload(`uploads/${id}/media`,file,{access:'public',contentType:file.type,handleUploadUrl:'/api/upload',multipart:file.size>80*1024*1024,onUploadProgress:p=>notice(`작품 파일 업로드 ${Math.round(p.percentage)}%`)});
  let coverUrl='';if(cover){notice('대표 사진을 올리고 있습니다.');const b=await upload(`uploads/${id}/cover`,cover,{access:'public',contentType:cover.type,handleUploadUrl:'/api/upload'});coverUrl=b.url}
  notice('작품 정보를 저장하고 있습니다.');const r=await fetch('/api/works',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({category,title:$('#title').value,description:$('#description').value,mediaUrl:a.url,coverUrl})});const result=await r.json();if(!r.ok||!result.ok)throw Error(result.error||'등록에 실패했습니다.');
  notice(`${labels[category]}에 작품을 등록했습니다.`);form.reset();
 } catch(err){notice(`등록하지 못했습니다. ${err.message||'잠시 후 다시 시도해 주세요.'}`)} finally {button.disabled=false}
});
load();
