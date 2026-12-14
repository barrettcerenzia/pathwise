import {createClient} from '@supabase/supabase-js';
import {randomUUID,randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {sample} from '../lib/project.mjs';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const make=()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const users=[];
try{
for(let i=0;i<2;i++){const c=make(),email=`pathwise-test-${randomUUID()}@example.com`,password=randomBytes(32).toString('hex');const {data,error}=await c.auth.signUp({email,password});assert.ifError(error);assert.ok(data.session);users.push({c,email,password,id:data.user.id});console.log('Temporary account: '+email);}
for(const u of users){const paths=[{...sample,name:u.email}];assert.ifError((await u.c.from('saved_plans').upsert({user_id:u.id,paths})).error);await u.c.auth.signOut();assert.ifError((await u.c.auth.signInWithPassword({email:u.email,password:u.password})).error);const r=await u.c.from('saved_plans').select('paths').eq('user_id',u.id).single();assert.ifError(r.error);assert.deepEqual(r.data.paths,paths);console.log('PASS save and reload after new login');}
for(const [a,b] of [[users[0],users[1]],[users[1],users[0]]]){let r=await a.c.from('saved_plans').select('*').eq('user_id',b.id);assert.ifError(r.error);assert.deepEqual(r.data,[]);r=await a.c.from('saved_plans').update({paths:[sample]}).eq('user_id',b.id).select();assert.ifError(r.error);assert.deepEqual(r.data,[]);assert.ok((await a.c.from('saved_plans').upsert({user_id:b.id,paths:[sample]})).error);r=await a.c.from('saved_plans').delete().eq('user_id',b.id).select();assert.ifError(r.error);assert.deepEqual(r.data,[]);const own=await b.c.from('saved_plans').select('paths').eq('user_id',b.id).single();assert.equal(own.data.paths[0].name,b.email);console.log('PASS cross-account read/update/upsert/delete isolation');}
assert.ok((await make().from('saved_plans').select('user_id').limit(0)).error);console.log('PASS anonymous read denied');
}finally{for(const u of users){const r=await u.c.from('saved_plans').delete().eq('user_id',u.id);console.log(r.error?'Test plan cleanup failed':'Test plans removed');await u.c.auth.signOut();}console.log('Temporary Auth users remain; delete the listed accounts in Supabase Users.');}
