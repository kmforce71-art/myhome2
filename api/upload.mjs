import { handleUpload } from '@vercel/blob/client';
import { session, sameOrigin } from '../lib/auth.mjs';

export default async function handler(req,res) {
  if(req.method!=='POST') return res.status(405).end();
  // Vercel's signed completion webhook is handled by handleUpload; no application state changes there.
  if(req.body?.type !== 'blob.upload-completed' && (!session(req) || !sameOrigin(req))) return res.status(403).json({error:'관리자 로그인이 필요합니다.'});
  try {
    const result=await handleUpload({body:req.body,request:req,onBeforeGenerateToken:async pathname=>{
      if(!session(req) || !sameOrigin(req) || !/^uploads\/[a-z0-9-]+\/(media|cover)$/.test(pathname)) throw Error('잘못된 업로드 요청입니다.');
      return {allowedContentTypes:['image/jpeg','image/png','image/webp','video/mp4','video/webm','application/pdf'],maximumSizeInBytes:500*1024*1024,addRandomSuffix:true};
    },onUploadCompleted:async()=>{}});
    return res.status(200).json(result);
  } catch { return res.status(400).json({error:'업로드를 시작하지 못했습니다.'}); }
}
