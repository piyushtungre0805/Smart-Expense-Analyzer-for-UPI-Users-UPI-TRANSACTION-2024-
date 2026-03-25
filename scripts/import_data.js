import fs from 'fs';
import csv from 'csv-parser';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

// Your web app's Firebase configuration (provided by user)
const firebaseConfig = {
  apiKey: "AIzaSyA8W1H0cIAivSIsSCoxu9Goxl1YvPckRctk",
  authDomain: "falconx-d11b1.firebaseapp.com",
  projectId: "falconx-d11b1",
  storageBucket: "falconx-d11b1.firebasestorage.app",
  messagingSenderId: "81541249221",
  appId: "1:81541249221:web:ff73c12b4171613f0f08ec",
  measurementId: "G-LUFYL3TKUV"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const results = [];
const CSV_FILE = 'upi_transactions_2024.csv';
const SAMPLE_SIZE = 500; // Sample size for prototype

console.log(`Starting import from ${CSV_FILE}...`);

fs.createReadStream(CSV_FILE)
  .pipe(csv())
  .on('data', (data) => {
    if (results.length < SAMPLE_SIZE) {
      results.push(data);
    }
  })
  .on('end', async () => {
    console.log(`CSV parsed. Uploading ${results.length} samples to Firestore...`);
    
    for (const [index, txn] of results.entries()) {
      try {
        await addDoc(collection(db, "transactions"), {
          transaction_id: txn['transaction id'],
          timestamp: txn['timestamp'],
          transaction_type: txn['transaction type'],
          merchant_category: txn['merchant_category'],
          amount: parseFloat(txn['amount (INR)']),
          status: txn['transaction_status'],
          sender_age: txn['sender_age_group'],
          receiver_age: txn['receiver_age_group'],
          sender_state: txn['sender_state'],
          sender_bank: txn['sender_bank'],
          receiver_bank: txn['receiver_bank'],
          device: txn['device_type'],
          network: txn['network_type'],
          is_fraud: txn['fraud_flag'] === '1',
          created_at: serverTimestamp()
        });
        
        if ((index + 1) % 50 === 0) {
          console.log(`Uploaded ${index + 1} transactions...`);
        }
      } catch (e) {
        console.error("Error adding document: ", e);
      }
    }
    
    console.log("Import completed successfully!");
    process.exit(0);
  });
