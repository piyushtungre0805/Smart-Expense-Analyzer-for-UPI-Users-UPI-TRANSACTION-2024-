import https from 'https';
import fs from 'fs';

const apiKeys = [
  "AIzaSyAGWiRbCTAlVSls5CoxUGoxiTVvPckRctk",
  "AIzaSyAGWiRbCTAlVS1s5CoxUGoxiTVvPckRctk",
  "AIzaSyAGWiRbCTAlVSIs5CoxUGoxiTVvPckRctk",
  "AIzaSyAGWiRbCTA1VSls5CoxUGoxiTVvPckRctk",
  "AIzaSyAGWiRbCTA1VS1s5CoxUGoxiTVvPckRctk",
  "AIzaSyAGWiRbCTAlVSls5CoxU6oxiTVvPckRctk",
  "AIzaSyAGWiRbCTAlVS1s5CoxU6oxiTVvPckRctk",
  "AIzaSyAGWiRbCTAlVSIs5CoxU6oxiTVvPckRctk"
];

async function findKey() {
  for (const key of apiKeys) {
    const data = JSON.stringify({ email: "test@test.com", password: "password", returnSecureToken: true });
    
    await new Promise(resolve => {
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
        res.on('end', () => {
          const result = JSON.parse(body);
          if (result.error && result.error.message && result.error.message.includes("API key not valid")) {
            // invalid
          } else {
            console.log("FOUND_KEY=" + key);
            fs.writeFileSync('found_key.txt', key);
          }
          resolve();
        });
      });
      req.write(data);
      req.end();
    });
  }
}

findKey();
