import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import csv from 'csv-parser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.static(path.join(__dirname, 'public')));

// Login page
app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Dashboard (root)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// CSV Data API
app.get('/api/data', (req, res) => {
    const results = [];
    const CSV_FILE = 'upi_transactions_2024.csv';
    const SAMPLE_SIZE = 500;

    console.log(`API: Fetching data from ${CSV_FILE}...`);

    let count = 0;
    fs.createReadStream(CSV_FILE)
        .pipe(csv())
        .on('data', (data) => {
            if (count < SAMPLE_SIZE) {
                results.push({
                    transaction_id: data['transaction id'],
                    timestamp: data['timestamp'],
                    transaction_type: data['transaction type'],
                    merchant_category: data['merchant_category'],
                    amount: parseFloat(data['amount (INR)']),
                    status: data['transaction_status'],
                    sender_bank: data['sender_bank'],
                    receiver_bank: data['receiver_bank']
                });
                count++;
            }
        })
        .on('end', () => {
            res.json(results);
        })
        .on('error', (err) => {
            console.error("API Error: ", err);
            res.status(500).json({ error: "Failed to read data" });
        });
});

app.listen(PORT, () => {
    console.log(`\n🚀 FalconX (Firebase Proxy) running at http://localhost:${PORT}`);
    console.log(`   Login page: http://localhost:${PORT}/login`);
    console.log(`   Dashboard:  http://localhost:${PORT}/\n`);
});
