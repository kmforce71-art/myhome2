import { list, put, head, del } from '@vercel/blob';
import { session, sameOrigin, setCookie } from '../lib/auth.mjs';
import crypto from 'node:crypto';

const videoCategories=['story-video','gaeto-video','video'];
const workIdOK=id=>typeof id==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
async function deleteVideo(id) {
  let cursor, blobs=[];
  do {const page=await list({prefix:'works/',limit:1000,cursor});blobs.push(...page.blobs);cursor=page.hasMore?page.cursor:undefined;} while(cursor);
  const target=blobs.find(b=>b.pathname===`works/${id}.json`);
  if(!target)return {status:404,error:'이미 삭제되었거나 등록되지 않은 영상입니다.'};
  const records=await Promise.all(blobs.map(async b=>{
    const r=await fetch(b.url,{cache:'no-store'});
    if(!r.ok)throw Error('Unable to read work record');
    return {blob:b,work:await r.json()};
  }));
  const work=records.find(x=>x.blob.pathname===target.pathname).work;
  if(work.id!==id||!videoCategories.includes(work.category))return {status:400,error:'관리 화면에서 등록한 영상만 삭제할 수 있습니다.'};
  const urls=[...new Set([work.mediaUrl,work.coverUrl].filter(Boolean))];
  if(!urlOK(work.mediaUrl)||urls.some(u=>!urlOK(u)||new URL(u).hostname!==new URL(target.url).hostname))throw Error('Invalid stored media URL');
  const otherWorks=records.filter(x=>x.blob.pathname!==target.pathname).map(x=>x.work);
  const unused=urls.filter(u=>!otherWorks.some(w=>w.mediaUrl===u||w.coverUrl===u));
  // Keep the record until asset cleanup completes so an interrupted request can be retried.
  if(unused.length)await del(unused);
  await del(target.url);
  return {status:200,ok:true};
}
const categories=['story','story-video','gaeto-video','ai','real','video','baby'];
const urlOK=value=>{try { const u=new URL(value); return u.protocol==='https:' && u.hostname.endsWith('.public.blob.vercel-storage.com') && u.pathname.startsWith('/uploads/'); }catch {return false}};
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method==='GET' && req.query.session==='1') return res.status(200).json({authenticated:!!session(req)});
  if(req.method==='POST' && req.query.logout==='1') { if(!sameOrigin(req)) return res.status(403).end(); setCookie(res,'gaeto_admin','',0); return res.status(200).json({ok:true}); }
  if(!process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).json({error:'작품 저장 공간이 아직 연결되지 않았습니다.'});
  if(req.method==='GET') {
    try {
      let cursor, blobs=[]; do {const page=await list({prefix:'works/',limit:1000,cursor});blobs.push(...page.blobs);cursor=page.hasMore?page.cursor:undefined;} while(cursor);
      const works=await Promise.all(blobs.map(async b=>{const r=await fetch(b.url,{cache:'no-store'});return r.ok?r.json():null}));
      return res.status(200).json({works:works.filter(Boolean).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))});
    } catch {return res.status(503).json({error:'작품 목록을 불러오지 못했습니다.'})}
  }
  if(req.method==='DELETE') {
    if(!session(req) || !sameOrigin(req)) return res.status(403).json({error:'관리자 로그인이 필요합니다.'});
    const id=req.body?.id;
    if(!workIdOK(id))return res.status(400).json({error:'영상 정보를 확인해 주세요.'});
    try {
      const {status,...result}=await deleteVideo(id);
      return res.status(status).json(result);
    } catch {return res.status(500).json({error:'영상 삭제를 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.'});}
  }
  if(req.method!=='POST') return res.status(405).end();
  if(!session(req) || !sameOrigin(req)) return res.status(403).json({error:'관리자 로그인이 필요합니다.'});
  const {category,title,description,mediaUrl,coverUrl}=req.body||{};
  if(!categories.includes(category) || typeof title!=='string' || !title.trim() || title.length>100 || typeof description!=='string' || description.length>1000 || !urlOK(mediaUrl) || (coverUrl && !urlOK(coverUrl))) return res.status(400).json({error:'작품 정보를 확인해 주세요.'});
  try {
    await head(mediaUrl); if(coverUrl) await head(coverUrl);
    const id=crypto.randomUUID(); const work={id,category,title:title.trim(),description:description.trim(),mediaUrl,coverUrl:coverUrl||'',createdAt:new Date().toISOString()};
    await put(`works/${id}.json`,JSON.stringify(work),{access:'public',contentType:'application/json',addRandomSuffix:false});
    return res.status(200).json({ok:true,work});
  } catch { return res.status(500).json({error:'작품 등록을 완료하지 못했습니다.'}); }
}
