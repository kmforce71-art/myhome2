import crypto from 'node:crypto';
import { seal, unseal, cookie, setCookie, adminLogin } from '../lib/auth.mjs';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const origin = `https://${req.headers.host}`;
  const clientId = process.env.GITHUB_CLIENT_ID || 'Ov23lifdv3BPBPLnLIWP';
  if (!process.env.GITHUB_CLIENT_SECRET || process.env.GITHUB_CLIENT_SECRET.length < 32) return res.status(503).send('관리자 로그인 설정이 아직 완료되지 않았습니다.');
  if (req.query.code) {
    const state = unseal(cookie(req, 'gaeto_oauth'));
    if (!state || state.nonce !== req.query.state) return res.status(403).send('로그인 요청이 만료되었습니다. 다시 시도해 주세요.');
    try {
      const tokenResponse = await fetch('https://github.com/login/oauth/access_token', { method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'}, body:JSON.stringify({client_id:clientId,client_secret:process.env.GITHUB_CLIENT_SECRET,code:req.query.code,redirect_uri:`${origin}/api/login`}) });
      const data=await tokenResponse.json(); if(!data.access_token) throw Error('login');
      const profileResponse=await fetch('https://api.github.com/user',{headers:{Authorization:`Bearer ${data.access_token}`,Accept:'application/vnd.github+json','User-Agent':'Gaetomom-Admin'}});
      const profile=await profileResponse.json();
      if (!profileResponse.ok || profile.login !== adminLogin()) return res.status(403).send('이 계정에는 관리자 권한이 없습니다.');
      setCookie(res,'gaeto_admin',seal({user:profile.login,exp:Date.now()+8*60*60*1000}),8*60*60);
      return res.redirect('/admin.html');
    } catch { return res.status(502).send('로그인에 실패했습니다. 다시 시도해 주세요.'); }
  }
  const nonce=crypto.randomBytes(32).toString('base64url');
  setCookie(res,'gaeto_oauth',seal({nonce,exp:Date.now()+10*60*1000}),600);
  const params=new URLSearchParams({client_id:clientId,redirect_uri:`${origin}/api/login`,state:nonce});
  return res.redirect(`https://github.com/login/oauth/authorize?${params}`);
}
