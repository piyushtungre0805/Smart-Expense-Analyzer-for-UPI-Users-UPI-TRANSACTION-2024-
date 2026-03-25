import fs from 'fs';
import csv from 'csv-parser';

const insights = {
    totalTxns: 0,
    totalVolume: 0,
    statusCounts: {},
    bankShare: {},
    categorySpending: {},
    deviceFraud: {
        Android: { txns: 0, fraud: 0 },
        iOS: { txns: 0, fraud: 0 },
        Web: { txns: 0, fraud: 0 }
    },
    peakHours: new Array(24).fill(0),
    ageGroups: {},
    stateSpending: {}
};

console.log("Analyzing 250,000+ transactions... This might take a few seconds.");

fs.createReadStream('upi_transactions_2024.csv')
    .pipe(csv())
    .on('data', (row) => {
        insights.totalTxns++;
        const amount = parseFloat(row['amount (INR)']);
        insights.totalVolume += amount;

        // Status
        const status = row['transaction_status'];
        insights.statusCounts[status] = (insights.statusCounts[status] || 0) + 1;

        // Bank Share
        const bank = row['sender_bank'];
        insights.bankShare[bank] = (insights.bankShare[bank] || 0) + 1;

        // Category
        const cat = row['merchant_category'];
        insights.categorySpending[cat] = (insights.categorySpending[cat] || 0) + amount;

        // Device Fraud
        const device = row['device_type'];
        if (insights.deviceFraud[device]) {
            insights.deviceFraud[device].txns++;
            if (row['fraud_flag'] === '1') {
                insights.deviceFraud[device].fraud++;
            }
        }

        // Peak Hours
        const hour = parseInt(row['hour_of_day']);
        if (!isNaN(hour)) insights.peakHours[hour]++;

        // Age Groups
        const age = row['sender_age_group'];
        insights.ageGroups[age] = (insights.ageGroups[age] || 0) + amount;

        // State Spending
        const state = row['sender_state'];
        insights.stateSpending[state] = (insights.stateSpending[state] || 0) + amount;
    })
    .on('end', () => {
        // Finalize and sort some data
        const sortedBanks = Object.entries(insights.bankShare)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
        
        const sortedStates = Object.entries(insights.stateSpending)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        const summary = {
            totalTxns: insights.totalTxns,
            totalVolume: Math.round(insights.totalVolume),
            successRate: ((insights.statusCounts['SUCCESS'] / insights.totalTxns) * 100).toFixed(1),
            topBanks: sortedBanks,
            topStates: sortedStates,
            deviceFraud: insights.deviceFraud,
            peakHours: insights.peakHours,
            ageGroupSpending: insights.ageGroups,
            categorySpending: insights.categorySpending
        };

        fs.writeFileSync('public/js/advanced-insights.js', `window.advancedInsights = ${JSON.stringify(summary, null, 2)};`);
        console.log("Analysis Complete! Insights saved to public/js/advanced-insights.js");
        process.exit(0);
    });
