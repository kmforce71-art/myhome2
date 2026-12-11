import test from 'node:test';
import assert from 'node:assert/strict';
import {seal,unseal,session,sameOrigin} from '../lib/auth.mjs';
import upload from '../api/upload.mjs';
import works from '../api/works.mjs';
import login from '../api/login.mjs';

process.env.ADMIN_SESSION_SECRET='0123456789abcdef0123456789abcdef';
process.env.ADMIN_GITHUB_LOGIN='owner';
function response(){return {code:200,body:null,headers:{},setHeader(k,v){this.headers[k]=v;return this},status(n){this.code=n;return this},json(v){this.body=v;return this},end(){return this},send(v){this.body=v;return this}}}
test('signed session rejects modifications, expired values and wrong user',()=>{
 const valid=seal({user:'owner',exp:Date.now()+60000});
 assert.equal(unseal(valid).user,'owner');
 assert.equal(unseal(valid+'x'),null);
 assert.equal(unseal(seal({user:'owner',exp:Date.now()-1})),null);
 assert.ok(session({headers:{cookie:`gaeto_admin=${valid}`}}));
 assert.equal(session({headers:{cookie:`gaeto_admin=${seal({user:'other',exp:Date.now()+60000})}`}}),null);
});
test('writes require same-origin authentication',async()=>{
 const req={method:'POST',headers:{host:'example.com',origin:'https://evil.example'},body:{type:'blob.generate-client-token'},query:{}};
 assert.equal(sameOrigin(req),false);
 const a=response();await upload(req,a);assert.equal(a.code,403);
 process.env.BLOB_READ_WRITE_TOKEN='test';const b=response();await works(req,b);assert.equal(b.code,403);
});
test('login fails closed until OAuth credentials exist',async()=>{
 delete process.env.GITHUB_CLIENT_ID;delete process.env.GITHUB_CLIENT_SECRET;
 const res=response();await login({headers:{host:'example.com'},query:{}},res);
 assert.equal(res.code,503);
});
test('expired login cannot create a work',async()=>{
 const token=seal({user:'owner',exp:Date.now()-1});const req={method:'POST',headers:{host:'example.com',origin:'https://example.com',cookie:`gaeto_admin=${token}`},query:{},body:{}};
 const res=response();await works(req,res);assert.equal(res.code,403);
});
