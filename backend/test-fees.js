require('dotenv').config();
const fs = require('fs');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Challan = require('./models/Challan');
const User = require('./models/User');

const BASE = { hostname: 'localhost', port: process.env.PORT || 5000 };

function req(opts, body) {
  return new Promise((resolve) => {
    const r = http.request({ ...BASE, ...opts }, (res) => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => {
        let j = null; try { j = JSON.parse(d); } catch { j = d; }
        resolve({ status: res.statusCode, body: j });
      });
    });
    r.on('error', e => resolve({ error: e.message, status: 0, body: null }));
    if (body) r.write(body);
    r.end();
  });
}

async function login(identifier, password) {
  const res = await req({ path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    JSON.stringify({ identifier, password }));
  return { status: res.status, token: res.body?.token, user: res.body?.user, body: res.body };
}

function row(name, pass, detail='') {
  const status = pass ? 'PASS' : 'FAIL';
  console.log(`${status} | ${name}${detail ? ' | ' + detail : ''}`);
  return pass;
}

async function main() {
  await connectDB();
  let passed = 0, failed = 0;
  const mark = (ok) => { ok ? passed++ : failed++; return ok; };

  // 1) 22 verification tests from dataset
  const testsPath = path.join(__dirname, '..', 'dataset', 'UniversityChaos_Dataset', 'data', 'challan_verification_tests.json');
  const tests = JSON.parse(fs.readFileSync(testsPath, 'utf8'));
  let vPass = 0;
  for (const t of tests) {
    const res = await req({ path: `/api/fees/verify/${encodeURIComponent(t.challanNumber)}?code=${encodeURIComponent(t.verificationCode || '')}`, method: 'GET' });
    const got = res.body?.result;
    if (res.status === 200 && got === t.expectedResult) vPass++;
    else console.log(`  FAIL case ${t.challanNumber} expected=${t.expectedResult} got=${got} status=${res.status}`);
  }
  mark(row(`Verification tests (${vPass}/${tests.length})`, vPass === tests.length, 'dataset challan_verification_tests.json'));

  // 2) 10 simultaneous pay requests on one unpaid challan
  const target = await Challan.findOne({ status: 'generated' }).lean();
  if (!target) throw new Error('No generated challan found for concurrency test');
  const targetUser = await User.findById(target.student).lean();
  const loginRes = await login(targetUser.rollNumber, 'Student@123');
  if (!loginRes.token) throw new Error('Could not login target student: ' + JSON.stringify(loginRes.body));

  const backup = { status: target.status, paidAt: target.paidAt, verificationCode: target.verificationCode };
  const payReq = () => req({
    path: `/api/fees/pay/${target._id}`, method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${loginRes.token}` }
  }, '{}');

  const results = await Promise.all(Array.from({ length: 10 }, () => payReq()));
  const success = results.filter(r => r.status === 200);
  const codes = new Set(success.map(r => r.body?.challan?.verificationCode).filter(Boolean));
  const after = await Challan.findById(target._id).lean();
  const paidCount = await Challan.countDocuments({ _id: target._id, status: 'paid' });

  mark(row('10 simultaneous pays => all responses 200', success.length === 10, `success=${success.length}/10`));
  mark(row('Only one verification code created', codes.size === 1, `codes=${[...codes].join(',')}`));
  mark(row('Challan has single paidAt and status paid', after.status === 'paid' && !!after.paidAt && paidCount === 1, `status=${after.status} paidAt=${after.paidAt}`));
  mark(row('No duplicate challan records', paidCount === 1, `count=${paidCount}`));

  // restore
  await Challan.updateOne({ _id: target._id }, { $set: backup });
  const restored = await Challan.findById(target._id).lean();
  mark(row('Restored test challan to original state', restored.status === backup.status && restored.verificationCode === backup.verificationCode, `${restored.challanNumber} -> ${restored.status}`));

  // 3) Pay another student's challan
  const other = await Challan.findOne({ status: 'generated', student: { $ne: target.student } }).lean();
  const otherRes = await req({ path: `/api/fees/pay/${other._id}`, method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${loginRes.token}` } }, '{}');
  mark(row("Pay another student's challan blocked", otherRes.status === 404, `status=${otherRes.status}`));

  // 4) Pay rejected challan
  const rejected = await Challan.findOne({ status: 'rejected' }).lean();
  const rejOwner = await User.findById(rejected.student).lean();
  const rejLogin = await login(rejOwner.rollNumber, 'Student@123');
  // need to call as the owner
  const rejRes = await req({ path: `/api/fees/pay/${rejected._id}`, method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${rejLogin.token}` } }, '{}');
  mark(row('Pay rejected challan blocked', rejRes.status === 400, `status=${rejRes.status} msg=${rejRes.body?.message || ''}`));

  // 5) Student token on admin route
  const adminRes = await req({ path: '/api/admin/challans', method: 'GET', headers: { 'Authorization': `Bearer ${loginRes.token}` } });
  mark(row('Student token on admin route => 403', adminRes.status === 403, `status=${adminRes.status}`));

  console.log('---');
  console.log(`TOTAL: ${passed} passed, ${failed} failed`);
  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(async (e) => { console.error('TEST ERROR', e); try{await mongoose.disconnect();}catch{} process.exit(1); });
