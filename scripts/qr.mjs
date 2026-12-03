import qrcode from '../vendor/qrcode.mjs';

export function qrSvg(joinUrl) {
  const parsed=new URL(joinUrl);
  const host=parsed.hostname.toLowerCase().replace(/\.+$/,'');
  const ipv4=/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
  if(host==='localhost'||host.endsWith('.localhost')||(ipv4&&/^(127|0)\./.test(host))||['[::1]','[::]'].includes(host)||/^\[::(?:ffff:)?7f[0-9a-f]{2}:/.test(host))throw new Error('Use a public HTTPS tunnel URL that guests can reach.');
  if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=='/join'||joinUrl.length>1024)throw new Error('QR requires a public HTTPS join URL.');
  const qr=qrcode(0,'M');
  qr.addData(parsed.href,'Byte');qr.make();
  return qr.createSvgTag({cellSize:6,margin:24,scalable:true});
}
