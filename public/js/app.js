// Initialize Firebase (Compat Mode)
if (!firebase.apps.length) {
    firebase.initializeApp(window.firebaseConfig);
}
const db = firebase.firestore();

// Dashboard Elements
const totalSpentEl = document.getElementById('total-spent');
const avgTxnEl = document.getElementById('avg-txn');
const totalTxnsEl = document.getElementById('total-txns');
const txnTableBody = document.getElementById('txn-table-body');
const fullTxnTableBody = document.getElementById('full-txn-table-body');
const refreshBtn = document.getElementById('refresh-data');
const sidebarNav = document.getElementById('sidebar-nav');
const navSections = document.querySelectorAll('.nav-section');
const timeFilter = document.getElementById('time-filter');

let allTransactions = [];
let charts = {};

async function loadDashboardData() {
    console.log("Loading live data from Firestore...");
    try {
        let transactions = [];
        
        try {
            const snapshot = await db.collection("transactions")
                .orderBy("timestamp", "desc")
                .limit(500)
                .get();
            
            snapshot.forEach((doc) => transactions.push(doc.data()));
            console.log(`Loaded ${transactions.length} transactions from Firestore.`);
        } catch (e) {
            console.warn("Firestore fetch error, falling back to local data:", e);
        }

        // Fallback to local data if Firestore fails or is empty
        if (transactions.length === 0) {
            console.log("Using local sample data (window.sampleData)");
            if (!window.sampleData) {
                throw new Error("Local sampleData not found on window object.");
            }
            transactions = window.sampleData.map(txn => ({
                transaction_id: txn['transaction id'],
                timestamp: txn['timestamp'],
                transaction_type: txn['transaction type'],
                merchant_category: txn['merchant_category'],
                amount: parseFloat(txn['amount (INR)']),
                status: txn['transaction_status'],
                sender_bank: txn['sender_bank'],
                receiver_bank: txn['receiver_bank']
            }));
        }

        allTransactions = transactions;
        filterData('all');
    } catch (error) {
        console.error("Critical Load Error: ", error);
        alert("System encountered an error. Check console (F12) for details.");
    }
}

function filterData(range) {
    let filtered = [...allTransactions];
    const now = new Date('2024-10-31'); // Simulation base date (latest in dataset)

    if (range === 'daily') {
        filtered = allTransactions.filter(t => {
            const date = new Date(t.timestamp);
            return date.toDateString() === now.toDateString();
        });
    } else if (range === 'monthly') {
        filtered = allTransactions.filter(t => {
            const date = new Date(t.timestamp);
            return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
        });
    } else if (range === 'yearly') {
        filtered = allTransactions.filter(t => {
            const date = new Date(t.timestamp);
            return date.getFullYear() === now.getFullYear();
        });
    }

    updateStats(filtered);
    renderCharts(filtered);
    renderTable(filtered, txnTableBody, 10);
    renderTable(filtered, fullTxnTableBody, 50);
}

function updateStats(txns) {
    const successTxns = txns.filter(t => t.status === 'SUCCESS');
    const totalSpent = successTxns.reduce((sum, t) => sum + t.amount, 0);
    const avgSpent = totalSpent / successTxns.length || 0;

    totalSpentEl.textContent = `₹${totalSpent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    avgTxnEl.textContent = `₹${avgSpent.toFixed(2)}`;
    totalTxnsEl.textContent = txns.length;
}

function renderTable(txns, container, count) {
    if (!container) return;
    container.innerHTML = '';
    txns.slice(0, count).forEach(txn => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${txn.timestamp}</td>
            <td>${txn.merchant_category}</td>
            <td>${txn.transaction_type}</td>
            <td>${txn.sender_bank}</td>
            <td>₹${txn.amount}</td>
            <td><span class="status-pill status-${txn.status.toLowerCase()}">${txn.status}</span></td>
        `;
        container.appendChild(row);
    });
}

function renderCharts(txns) {
    // Category Chart
    const categories = {};
    txns.forEach(t => {
        categories[t.merchant_category] = (categories[t.merchant_category] || 0) + t.amount;
    });

    const categoryCtx = document.getElementById('categoryChart').getContext('2d');
    if (charts.category) charts.category.destroy();
    charts.category = new Chart(categoryCtx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(categories),
            datasets: [{
                data: Object.values(categories),
                backgroundColor: [
                    '#6A4C93', '#7B5FB0', '#5A3E85', '#a3aedd', '#DDA0DD', '#E6E6FA'
                ],
                hoverOffset: 10,
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            cutout: '70%',
            plugins: {
                legend: { position: 'right', labels: { color: '#a3aedd', font: { weight: '600', size: 11 } } }
            }
        }
    });

    // Trend Chart
    const trendCtx = document.getElementById('trendChart').getContext('2d');
    if (charts.trend) charts.trend.destroy();
    
    const gradient = trendCtx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(106, 76, 147, 0.4)');
    gradient.addColorStop(1, 'rgba(106, 76, 147, 0)');

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const spendingByDay = new Array(7).fill(0);
    txns.forEach(t => {
        const date = new Date(t.timestamp);
        spendingByDay[date.getDay()] += t.amount;
    });

    charts.trend = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: days,
            datasets: [{
                label: 'Spending',
                data: spendingByDay,
                borderColor: '#6A4C93',
                backgroundColor: 'rgba(106, 76, 147, 0.1)',
                fill: true,
                tension: 0.45,
                pointRadius: 4,
                pointBackgroundColor: '#6A4C93',
                borderWidth: 3
            }]
        },
        options: {
            scales: {
                y: { grid: { color: 'rgba(163, 174, 221, 0.1)', drawBorder: false }, ticks: { color: '#a3aedd' } },
                x: { grid: { display: false }, ticks: { color: '#a3aedd' } }
            },
            plugins: {
                legend: { display: false }
            }
        }
    });
}

function renderAdvancedInsights() {
    const data = window.advancedInsights;
    if (!data) {
        console.error("Advanced insights data not found on window object.");
        return;
    }
    
    // Stats
    document.getElementById('insight-success-rate').textContent = `${data.successRate}%`;
    document.getElementById('insight-total-volume').textContent = `₹${(data.totalVolume / 10000000).toFixed(2)} Cr`;

    // 1. Bank Share (Bar)
    const bankCtx = document.getElementById('bankShareChart').getContext('2d');
    if (charts.bank) charts.bank.destroy();
    charts.bank = new Chart(bankCtx, {
        type: 'bar',
        data: {
            labels: data.topBanks.map(b => b[0]),
            datasets: [{
                label: 'Transactions',
                data: data.topBanks.map(b => b[1]),
                backgroundColor: '#6A4C93',
                borderRadius: 8
            }]
        },
        options: {
            plugins: { legend: { display: false } },
            scales: {
                y: { grid: { color: 'rgba(163, 174, 221, 0.1)' }, ticks: { color: '#a3aedd' } },
                x: { grid: { display: false }, ticks: { color: '#a3aedd' } }
            }
        }
    });

    // 2. Peak Hours (Line)
    const hoursCtx = document.getElementById('peakHoursChart').getContext('2d');
    if (charts.hours) charts.hours.destroy();
    charts.hours = new Chart(hoursCtx, {
        type: 'line',
        data: {
            labels: Array.from({length: 24}, (_, i) => `${i}h`),
            datasets: [{
                label: 'Usage Intensity',
                data: data.peakHours,
                borderColor: '#7B5FB0',
                fill: false,
                tension: 0.4
            }]
        },
        options: {
            plugins: { legend: { display: false } },
            scales: {
                y: { display: false },
                x: { ticks: { color: '#a3aedd' } }
            }
        }
    });

    // 3. Fraud Rate (Doughnut)
    const fraudCtx = document.getElementById('fraudDeviceChart').getContext('2d');
    if (charts.fraud) charts.fraud.destroy();
    charts.fraud = new Chart(fraudCtx, {
        type: 'pie',
        data: {
            labels: Object.keys(data.deviceFraud),
            datasets: [{
                data: Object.values(data.deviceFraud).map(d => d.fraud),
                backgroundColor: ['#5A3E85', '#6A4C93', '#7B5FB0', '#A3AEDD']
            }]
        },
        options: {
            plugins: { legend: { position: 'bottom', labels: { color: '#a3aedd' } } }
        }
    });

    // 4. Age Group (Radar)
    const ageCtx = document.getElementById('ageGroupChart').getContext('2d');
    if (charts.age) charts.age.destroy();
    charts.age = new Chart(ageCtx, {
        type: 'radar',
        data: {
            labels: Object.keys(data.ageGroupSpending),
            datasets: [{
                label: 'Spending Power',
                data: Object.values(data.ageGroupSpending),
                borderColor: '#6A4C93',
                backgroundColor: 'rgba(106, 76, 147, 0.2)'
            }]
        },
        options: {
            scales: {
                r: { ticks: { display: false }, grid: { color: 'rgba(163, 174, 221, 0.1)' }, pointLabels: { color: '#a3aedd' } }
            }
        }
    });
}

function renderEmptyState() {
    if (txnTableBody) txnTableBody.innerHTML = '<tr><td colspan="6" style="text-align:center">No data available.</td></tr>';
}

/* ─── Category Pill Filter ─────────────────────────────────────────── */
let categoryDrillChart = null;

function renderCategoryPills(txns) {
    const pillsContainer = document.getElementById('category-pills');
    if (!pillsContainer) return;

    const cats = [...new Set(txns.map(t => t.merchant_category).filter(Boolean))].sort();
    pillsContainer.innerHTML = '';

    // "All" pill
    const allPill = createPill('All', true);
    allPill.addEventListener('click', () => {
        pillsContainer.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
        allPill.classList.add('active');
        document.getElementById('category-drill-container').style.display = 'none';
        if (categoryDrillChart) { categoryDrillChart.destroy(); categoryDrillChart = null; }
    });
    pillsContainer.appendChild(allPill);

    cats.forEach(cat => {
        const pill = createPill(cat, false);
        pill.addEventListener('click', () => {
            pillsContainer.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            showCategoryDrill(cat, txns);
        });
        pillsContainer.appendChild(pill);
    });
}

function createPill(label, active) {
    const btn = document.createElement('button');
    btn.className = 'cat-pill' + (active ? ' active' : '');
    btn.textContent = label;
    btn.style.cssText = `
        padding: 6px 16px; border-radius: 20px; border: 1.5px solid #E2E8F0;
        background: ${active ? 'linear-gradient(90deg,#5A3E85,#7B5FB0)' : '#fff'};
        color: ${active ? '#fff' : '#6A4C93'}; font-weight: 600; font-size: 0.85rem;
        cursor: pointer; transition: all 0.2s ease;
    `;
    btn.addEventListener('mouseenter', () => {
        if (!btn.classList.contains('active')) btn.style.borderColor = '#6A4C93';
    });
    btn.addEventListener('mouseleave', () => {
        if (!btn.classList.contains('active')) btn.style.borderColor = '#E2E8F0';
    });
    return btn;
}

function showCategoryDrill(category, txns) {
    const container = document.getElementById('category-drill-container');
    container.style.display = 'block';

    // spent per day for this category
    const byDay = {};
    txns.filter(t => t.merchant_category === category && t.status === 'SUCCESS').forEach(t => {
        const d = t.timestamp ? t.timestamp.split(' ')[0] : '';
        if (d) byDay[d] = (byDay[d] || 0) + t.amount;
    });
    const sortedDays = Object.keys(byDay).sort();
    const amounts = sortedDays.map(d => byDay[d]);

    const ctx = document.getElementById('categoryDrillChart').getContext('2d');
    if (categoryDrillChart) categoryDrillChart.destroy();
    categoryDrillChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: sortedDays.map(d => d.slice(5)),
            datasets: [{
                label: `${category} – Daily Spend (₹)`,
                data: amounts,
                backgroundColor: 'rgba(106,76,147,0.7)',
                borderColor: '#5A3E85',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            plugins: { legend: { display: false } },
            scales: {
                x: { ticks: { color: '#718096', maxRotation: 45 }, grid: { display: false } },
                y: { ticks: { color: '#718096' }, grid: { color: 'rgba(163,174,221,0.1)' } }
            }
        }
    });
}

/* ─── Goal Tracker Grid ────────────────────────────────────────────── */
let currentGoal = { amount: 500, category: 'all' };

function renderGoalGrid() {
    const grid = document.getElementById('goal-grid');
    if (!grid || allTransactions.length === 0) return;

    grid.innerHTML = '';

    // Build daily spending map for October 2024
    const year = 2024, month = 9; // Oct is month index 9
    const daysInMonth = 31;

    const dailySpend = {};
    allTransactions.filter(t => {
        if (!t.timestamp || t.status !== 'SUCCESS') return false;
        const d = new Date(t.timestamp);
        if (d.getFullYear() !== year || d.getMonth() !== month) return false;
        if (currentGoal.category !== 'all' && t.merchant_category !== currentGoal.category) return false;
        return true;
    }).forEach(t => {
        const day = new Date(t.timestamp).getDate();
        dailySpend[day] = (dailySpend[day] || 0) + t.amount;
    });

    for (let day = 1; day <= daysInMonth; day++) {
        const cell = document.createElement('div');
        cell.style.cssText = `
            aspect-ratio:1; border-radius:6px; cursor:pointer;
            display:flex; align-items:center; justify-content:center;
            font-size:0.7rem; font-weight:700; color:#fff;
            transition: transform 0.15s ease; position:relative;
        `;

        const spent = dailySpend[day] || 0;
        if (spent === 0) {
            cell.style.background = '#E2E8F0';
            cell.style.color = '#718096';
        } else if (spent <= currentGoal.amount) {
            cell.style.background = '#22c55e';
        } else {
            cell.style.background = '#ef4444';
        }

        cell.textContent = day;
        cell.title = spent > 0
            ? `Day ${day}: ₹${spent.toLocaleString('en-IN')} — ${spent <= currentGoal.amount ? '✅ Under budget' : '❌ Over budget'}`
            : `Day ${day}: No transactions`;

        cell.addEventListener('mouseenter', () => { cell.style.transform = 'scale(1.15)'; });
        cell.addEventListener('mouseleave', () => { cell.style.transform = 'scale(1)'; });

        grid.appendChild(cell);
    }
}

/* ─── Event Listeners ──────────────────────────────────────────────── */
refreshBtn.addEventListener('click', loadDashboardData);

timeFilter.addEventListener('click', (e) => {
    if (e.target.classList.contains('filter-btn')) {
        timeFilter.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');
        filterData(e.target.getAttribute('data-range'));
    }
});

sidebarNav.addEventListener('click', (e) => {
    if (e.target.tagName === 'A') {
        e.preventDefault();
        const sectionId = e.target.getAttribute('data-section');
        sidebarNav.querySelectorAll('a').forEach(a => a.classList.remove('active'));
        e.target.classList.add('active');

        navSections.forEach(section => {
            section.style.display = section.id === `section-${sectionId}` ? 'block' : 'none';
        });

        if (sectionId === 'insights') renderAdvancedInsights();
        if (sectionId === 'goals') renderGoalGrid();
    }
});

// Goal save button
document.addEventListener('DOMContentLoaded', () => {
    const saveBtn = document.getElementById('save-goal-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', () => {
            const amt = parseFloat(document.getElementById('goal-amount').value);
            const cat = document.getElementById('goal-category').value;
            if (!amt || amt <= 0) { alert('Please enter a valid daily budget.'); return; }
            currentGoal = { amount: amt, category: cat };
            renderGoalGrid();
            // animate button
            saveBtn.textContent = '✅ Goal Set!';
            setTimeout(() => { saveBtn.textContent = 'Set Goal'; }, 1500);
        });
    }
});

// Initial Load
window.addEventListener('DOMContentLoaded', loadDashboardData);

// After data loads, also render pills
const _origFilter = filterData;
filterData = function(range) {
    _origFilter(range);
    renderCategoryPills(allTransactions);
};
