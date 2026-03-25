import https from 'https';

const key = "AIzaSyAGWiRbCTAlVSls5CoxUGoxiTVvPckRctk";
const data = JSON.stringify({ email: "test@test.com", password: "password", returnSecureToken: true });

const req = https.request({
  hostname: 'identitytoolkit.googleapis.com',
  path: `/v1/accounts:signInWithPassword?key=${key}`,
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
}, res => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => console.log("RESPONSE:", body));
});

req.write(data);
req.end();
