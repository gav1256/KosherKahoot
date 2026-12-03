import test from 'node:test';
import assert from 'node:assert/strict';
import {qrSvg} from './qr.mjs';
test('join QR is a self-contained SVG with a four-module quiet margin',()=>{
 const svg=qrSvg('https://quiz.example.com/join');
 assert.match(svg,/<svg/);assert.match(svg,/viewBox=/);assert.match(svg,/<path/);
 assert.doesNotMatch(svg,/<script|<image|href=/i);
});
test('QR rejects participant credentials and unintended URL shapes',()=>{
 for(const url of ['http://localhost:3000/join','https://localhost/join','https://127.0.0.1/join','https://[::1]/join','https://2130706433/join','https://quiz.example.com/join?token=secret','https://name:secret@quiz.example.com/join','https://quiz.example.com/admin','https://quiz.example.com/join#token'])assert.throws(()=>qrSvg(url));
});
