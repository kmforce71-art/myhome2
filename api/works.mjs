import { list, put, head } from '@vercel/blob';
import { session, sameOrigin, setCookie } from '../lib/auth.mjs';
import crypto from 'node:crypto';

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
