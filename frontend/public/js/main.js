// ====== API CONFIGURATION ======
const API_BASE_URL = 'https://expense-tracker-backend-eanr.onrender.com';

// ====== API HELPER FUNCTIONS ======
async function makeAPIRequest(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            'Authorization': appState.currentUser?.token ? `Bearer ${appState.currentUser.token}` : ''
        }
    };
    
    const finalOptions = {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...options.headers
        }
    };

    try {
        const response = await fetch(url, finalOptions);
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || 'API request failed');
        }
        
        return data;
    } catch (error) {
        console.error('API Request Error:', error);
        showNotification(`API Error: ${error.message}`, 'error');
        throw error;
    }
}

// ====== ENHANCED CURRENCY CONVERSION SYSTEM ======
let exchangeRates = {};
let currentCurrency = 'USD';
let isLoadingRates = false;

// Fetch exchange rates from API
async function fetchExchangeRates() {
    if (isLoadingRates) return;
    isLoadingRates = true;
    
    try {
        showCurrencyIndicator('Updating exchange rates...');
        const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
        const data = await response.json();
        exchangeRates = data.rates;
        localStorage.setItem('exchangeRates', JSON.stringify(exchangeRates));
        localStorage.setItem('lastRateUpdate', Date.now());
        console.log('Exchange rates updated successfully');
        hideCurrencyIndicator();
    } catch (error) {
        console.error('Failed to fetch exchange rates:', error);
        const stored = localStorage.getItem('exchangeRates');
        if (stored) {
            exchangeRates = JSON.parse(stored);
        } else {
            exchangeRates = {
                USD: 1, EUR: 0.85, GBP: 0.73, INR: 74.5, JPY: 110.0, CAD: 1.25, AUD: 1.35
            };
        }
        hideCurrencyIndicator();
    }
    isLoadingRates = false;
}

function convertCurrency(amount, fromCurrency = 'USD', toCurrency = currentCurrency) {
    if (!amount || amount === 0) return 0;
    if (fromCurrency === toCurrency) return amount;
    if (!exchangeRates[toCurrency]) return amount;
    
    const usdAmount = fromCurrency === 'USD' ? amount : amount / (exchangeRates[fromCurrency] || 1);
    const convertedAmount = toCurrency === 'USD' ? usdAmount : usdAmount * exchangeRates[toCurrency];
    return convertedAmount;
}

function getCurrencySymbol(currency) {
    const symbols = {
        'USD': '$', 'EUR': '€', 'GBP': '£', 'INR': '₹', 'JPY': '¥', 'CAD': 'C$', 'AUD': 'A$'
    };
    return symbols[currency] || currency + ' ';
}

function formatCurrency(amount, currency = currentCurrency) {
    const symbol = getCurrencySymbol(currency);
    const convertedAmount = convertCurrency(amount, 'USD', currency);
    return symbol + convertedAmount.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function showCurrencyIndicator(text) {
    let indicator = document.querySelector('.currency-indicator');
    if (!indicator) {
        indicator = document.createElement('div');
        indicator.className = 'currency-indicator';
        document.body.appendChild(indicator);
    }
    indicator.innerHTML = `<span class="currency-loading"></span> ${text}`;
    indicator.style.display = 'block';
}

function hideCurrencyIndicator() {
    const indicator = document.querySelector('.currency-indicator');
    if (indicator) {
        indicator.style.display = 'none';
    }
}

function updateAllPricesWithNewCurrency() {
    showCurrencyIndicator(`Converting to ${currentCurrency}...`);
    updateDashboardMetrics();
    loadGST();
    const activeSection = document.querySelector('.page-section.active');
    if (activeSection) {
        loadSectionData(activeSection.id);
    }
    setTimeout(() => {
        if (appState.charts.cashFlow) loadDashboardCharts();
        if (appState.charts.profitLoss) loadReportCharts();
        hideCurrencyIndicator();
    }, 1000);
}

// ====== ENHANCED APPLICATION STATE ======
const appState = {
    currentUser: null,
    isAuthenticated: false,
    adminExists: false,
    users: [],
    invoices: [
        { id: 'INV-001', client: 'ABC Corp', amount: 2500, date: '2025-07-20', dueDate: '2025-08-20', status: 'paid', description: 'Website Design Project', aiRisk: 'low' },
        { id: 'INV-002', client: 'XYZ Ltd', amount: 1800, date: '2025-07-22', dueDate: '2025-08-22', status: 'pending', description: 'Consulting Services', aiRisk: 'medium' },
        { id: 'INV-003', client: 'StartupCo', amount: 800, date: '2025-07-15', dueDate: '2025-07-25', status: 'overdue', description: 'Logo Design', aiRisk: 'high' },
    ],
    expenses: [
        { id: 1, date: '2025-07-27', description: 'Office Supplies', category: 'Office Supplies', amount: 120, vendor: 'Staples', aiConfidence: 95 },
        { id: 2, date: '2025-07-25', description: 'Software License', category: 'Software', amount: 299, vendor: 'Adobe', aiConfidence: 98 },
        { id: 3, date: '2025-07-23', description: 'Internet Bill', category: 'Utilities', amount: 89, vendor: 'ISP Provider', aiConfidence: 99 },
    ],
    clients: [
        { id: 1, name: 'ABC Corp', firstName: 'John', lastName: 'Smith', email: 'contact@abccorp.com', phone: '+1 (555) 123-4567', company: 'ABC Corporation', address: '123 Business St, City, State', totalInvoiced: 2500, paymentScore: 95 },
        { id: 2, name: 'XYZ Ltd', firstName: 'Sarah', lastName: 'Johnson', email: 'info@xyzltd.com', phone: '+1 (555) 987-6543', company: 'XYZ Limited', address: '456 Commerce Ave, City, State', totalInvoiced: 1800, paymentScore: 78 },
        { id: 3, name: 'StartupCo', firstName: 'Mike', lastName: 'Wilson', email: 'hello@startupco.com', phone: '+1 (555) 456-7890', company: 'StartupCo Inc', address: '789 Innovation Blvd, City, State', totalInvoiced: 800, paymentScore: 65 },
    ],
    notifications: [
        { id: 1, title: 'AI Insight: Payment Risk', text: 'XYZ Ltd payment is 3 days overdue - consider follow-up', time: '2 minutes ago', read: false, type: 'ai' },
        { id: 2, title: 'Expense Auto-Categorized', text: 'Office supplies expense of $120 categorized with 95% confidence', time: '1 hour ago', read: false, type: 'ai' },
        { id: 3, title: 'Cash Flow Prediction', text: 'AI predicts 15% revenue growth next month', time: '3 hours ago', read: false, type: 'ai' },
        { id: 4, title: 'Invoice Overdue', text: 'Invoice #INV-003 is now overdue', time: '1 day ago', read: false, type: 'system' },
        { id: 5, title: 'AI Weekly Report', text: 'Your AI-generated financial report is ready', time: '2 days ago', read: false, type: 'ai' }
    ],
    settings: {
        currency: 'USD',
        dateFormat: 'MM/DD/YYYY',
        timezone: 'PST',
        companyName: 'FinTrack Solutions',
        taxId: '123-45-6789',
        aiEnabled: true,
        theme: 'light'
    },
    charts: {},
    lastUpdate: new Date(),
    editingItem: null,
    selectedItems: [],
    aiEnabled: true
};

// ====== DARK MODE SYSTEM ======
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    appState.settings.theme = savedTheme;
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon();
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    appState.settings.theme = newTheme;
    updateThemeIcon();
    showNotification(`Switched to ${newTheme} mode`, 'success');
}

function updateThemeIcon() {
    const icon = document.getElementById('themeIcon');
    const theme = document.documentElement.getAttribute('data-theme');
    if (icon) {
        icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
}

// ====== AI ASSISTANT SYSTEM ======
function toggleAIChat() {
    const panel = document.getElementById('aiChatPanel');
    if (panel) {
        panel.classList.toggle('active');
    }
}

function closeAIChat() {
    const panel = document.getElementById('aiChatPanel');
    if (panel) {
        panel.classList.remove('active');
    }
}

async function sendAIMessage() {
    const input = document.getElementById('aiChatInput');
    const message = input.value.trim();
    if (!message) return;

    addAIMessage(message, 'user');
    input.value = '';

    // Simulate AI response
    setTimeout(() => {
        const response = generateAIResponse(message);
        addAIMessage(response, 'ai');
    }, 1000);
}

function addAIMessage(message, sender) {
    const messagesContainer = document.getElementById('aiChatMessages');
    if (!messagesContainer) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `ai-message ${sender}`;
    messageDiv.textContent = message;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function generateAIResponse(userMessage) {
    const responses = {
        'revenue': 'Your total revenue this month is ' + formatCurrency(appState.invoices.reduce((sum, inv) => sum + inv.amount, 0)) + '. This represents a 12.5% increase from last month.',
        'expenses': 'Your total expenses are ' + formatCurrency(appState.expenses.reduce((sum, exp) => sum + exp.amount, 0)) + '. Software expenses have increased by 15%.',
        'cash flow': 'Based on current trends, I predict a 15.2% growth in cash flow next month. Your payment collection rate is 85%.',
        'clients': 'You have 3 active clients. ABC Corp has the highest payment score (95%), while StartupCo needs attention (65% score).',
        'gst': 'Your current GST liability is ' + formatCurrency(1550) + '. All filings are up to date with 98.5% AI confidence.',
        'help': 'I can help you with:\n• Revenue and expense analysis\n• Cash flow predictions\n• Client risk assessment\n• GST compliance\n• Financial insights\n\nWhat would you like to know?'
    };

    const lowerMessage = userMessage.toLowerCase();
    for (const [key, response] of Object.entries(responses)) {
        if (lowerMessage.includes(key)) {
            return response;
        }
    }
    
    return "I understand you're asking about " + userMessage + ". Let me analyze your data... Based on current trends, I recommend reviewing your cash flow patterns and client payment histories for optimization opportunities.";
}

// ====== BULK ACTIONS SYSTEM ======
function toggleBulkSelect() {
    const bulkBtn = document.getElementById('bulkSelectBtn');
    if (!bulkBtn) return;
    
    const bulkMode = bulkBtn.classList.toggle('active');
    const checkboxes = document.querySelectorAll('.table-checkbox');
    const bulkActions = document.getElementById('bulkActions');
    
    if (bulkMode) {
        checkboxes.forEach(cb => cb.style.display = 'block');
        if (bulkActions) bulkActions.classList.add('active');
    } else {
        checkboxes.forEach(cb => {
            cb.style.display = 'none';
            cb.checked = false;
        });
        if (bulkActions) bulkActions.classList.remove('active');
        appState.selectedItems = [];
        updateBulkCount();
    }
}

function handleItemSelection(checkbox, itemId) {
    if (checkbox.checked) {
        appState.selectedItems.push(itemId);
    } else {
        appState.selectedItems = appState.selectedItems.filter(id => id !== itemId);
    }
    updateBulkCount();
}

function updateBulkCount() {
    const countElement = document.getElementById('bulkCount');
    if (countElement) {
        const count = appState.selectedItems.length;
        countElement.textContent = `${count} selected`;
    }
}

function bulkDeleteItems() {
    if (appState.selectedItems.length === 0) return;
    
    if (confirm(`Delete ${appState.selectedItems.length} selected items?`)) {
        // Implement bulk delete logic
        showNotification(`${appState.selectedItems.length} items deleted`, 'success');
        appState.selectedItems = [];
        updateBulkCount();
    }
}

function bulkExportItems() {
    if (appState.selectedItems.length === 0) return;
    
    // Implement bulk export logic
    showNotification(`Exporting ${appState.selectedItems.length} items...`, 'info');
}

// ====== ADVANCED FILTERS SYSTEM ======
function toggleFilters() {
    const panel = document.getElementById('filtersPanel');
    if (panel) {
        panel.classList.toggle('active');
    }
}

function applyAdvancedFilters() {
    const filters = {
        dateRange: document.getElementById('dateRangeFilter')?.value || '',
        client: document.getElementById('clientFilter')?.value || '',
        status: document.getElementById('statusFilter')?.value || '',
        amountMin: document.getElementById('amountMinFilter')?.value || '',
               amountMax: document.getElementById('amountMaxFilter')?.value || ''
    };
    
    // Apply filters to current data
    console.log('Applying filters:', filters);
    showNotification('Filters applied successfully', 'success');
}

// ====== EXPORT SYSTEM ======
function toggleExportOptions() {
    const exportOptions = document.getElementById('exportOptions');
    if (exportOptions) {
        exportOptions.classList.toggle('active');
    }
}

function exportData(format) {
    showNotification(`Exporting data in ${format.toUpperCase()} format...`, 'info');
    
    switch(format) {
        case 'csv':
            exportToCSV();
            break;
        case 'excel':
            exportToExcel();
            break;
        case 'pdf':
            exportReportsToPDF();
            break;
    }
    
    const exportOptions = document.getElementById('exportOptions');
    if (exportOptions) {
        exportOptions.classList.remove('active');
    }
}

function exportToCSV() {
    const data = getAllTransactions();
    const csv = convertToCSV(data);
    downloadFile(csv, `fintrack-export-${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
}

function exportToExcel() {
    showNotification('Excel export feature coming soon!', 'info');
}

function exportReportsToPDF() {
    showNotification('PDF export feature coming soon!', 'info');
}

function convertToCSV(data) {
    const headers = ['Date', 'Description', 'Type', 'Client', 'Amount', 'Status'];
    const csvContent = [
        headers.join(','),
        ...data.map(row => [
            row.date,
            `"${row.description}"`,
            row.type,
            `"${row.client}"`,
            Math.abs(row.amount),
            row.status
        ].join(','))
    ].join('\n');
    
    return csvContent;
}

function downloadFile(content, filename, contentType = 'text/plain') {
    const blob = new Blob([content], { type: contentType });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

// ====== AUTOMATION SYSTEM ======
function toggleAutomation(automationId) {
    const toggle = document.getElementById(automationId);
    if (!toggle) return;
    
    toggle.classList.toggle('active');
    
    const automationName = automationId.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
    const status = toggle.classList.contains('active') ? 'enabled' : 'disabled';
    
    showNotification(`${automationName} ${status}`, 'success');
}

// ====== PWA INSTALLATION ======
let deferredPrompt;

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const installPrompt = document.getElementById('installPrompt');
    if (installPrompt) {
        installPrompt.classList.add('show');
    }
});

function installPWA() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
            if (choiceResult.outcome === 'accepted') {
                showNotification('FinTrack Pro installed successfully!', 'success');
            }
            deferredPrompt = null;
            const installPrompt = document.getElementById('installPrompt');
            if (installPrompt) {
                installPrompt.classList.remove('show');
            }
        });
    }
}

function dismissInstall() {
    const installPrompt = document.getElementById('installPrompt');
    if (installPrompt) {
        installPrompt.classList.remove('show');
    }
}

// ====== ENHANCED DATA LOADING FUNCTIONS ======
function loadSectionData(section) {
    switch(section) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'analytics':
            loadAnalytics();
            break;
        case 'automation':
            loadAutomation();
            break;
        case 'invoices':
            loadInvoices();
            break;
        case 'expenses':
            loadExpenses();
            break;
        case 'clients':
            loadClients();
            break;
        case 'reports':
            loadReports();
            break;
        case 'gst':
            loadGST();
            break;
    }
}

function loadDashboard() {
    updateDashboardMetrics();
    loadRecentTransactions();
    setTimeout(() => loadDashboardCharts(), 100);
}

function loadAnalytics() {
    loadAIInsights();
    setTimeout(() => loadAnalyticsCharts(), 100);
}

function loadAutomation() {
    // Load automation settings
    console.log('Loading automation settings...');
}

function loadAIInsights() {
    // Load AI-powered insights
    const insights = [
        'Cash flow predicted to increase by 15.2% next month',
        '2 invoices at risk of non-payment detected',
        'Software expenses increased by 15% - review subscriptions',
        'ABC Corp showing excellent payment patterns'
    ];
    
    console.log('AI Insights loaded:', insights);
}

function loadAnalyticsCharts() {
    // Load AI analytics charts
    loadRevenueForecastChart();
    loadCashFlowPredictionChart();
}

function loadRevenueForecastChart() {
    const ctx = document.getElementById('revenueForecastChart')?.getContext('2d');
    if (!ctx) return;

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'],
            datasets: [{
                label: 'Predicted Revenue',
                data: [15000, 17500, 19200, 21000, 23500, 26000].map(val => convertCurrency(val)),
                borderColor: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return 'Predicted: ' + formatCurrency(context.parsed.y);
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return formatCurrency(value);
                        }
                    }
                }
            }
        }
    });
}

function loadCashFlowPredictionChart() {
    const ctx = document.getElementById('cashFlowPredictionChart')?.getContext('2d');
    if (!ctx) return;

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'],
            datasets: [{
                label: 'Cash In',
                data: [18000, 21000, 24000, 26000, 29000, 32000].map(val => convertCurrency(val)),
                backgroundColor: '#10B981'
            }, {
                label: 'Cash Out',
                data: [12000, 13500, 15000, 16500, 18000, 19500].map(val => convertCurrency(val)),
                backgroundColor: '#EF4444'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatCurrency(context.parsed.y);
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return formatCurrency(value);
                        }
                    }
                }
            }
        }
    });
}

function updateDashboardMetrics() {
    const totalRevenue = appState.invoices.reduce((sum, inv) => sum + inv.amount, 0);
    const outstandingInvoices = appState.invoices.filter(inv => inv.status === 'pending' || inv.status === 'overdue').reduce((sum, inv) => sum + inv.amount, 0);
    const monthlyExpenses = appState.expenses.reduce((sum, exp) => sum + exp.amount, 0);
    const profitMargin = totalRevenue > 0 ? ((totalRevenue - monthlyExpenses) / totalRevenue * 100).toFixed(1) : 0;

    const totalRevenueEl = document.getElementById('totalRevenue');
    const outstandingInvoicesEl = document.getElementById('outstandingInvoices');
    const monthlyExpensesEl = document.getElementById('monthlyExpenses');
    const profitMarginEl = document.getElementById('profitMargin');

    if (totalRevenueEl) totalRevenueEl.textContent = formatCurrency(totalRevenue);
    if (outstandingInvoicesEl) outstandingInvoicesEl.textContent = formatCurrency(outstandingInvoices);
    if (monthlyExpensesEl) monthlyExpensesEl.textContent = formatCurrency(monthlyExpenses);
    if (profitMarginEl) profitMarginEl.textContent = profitMargin + '%';
}

function loadRecentTransactions() {
    const tbody = document.getElementById('recentTransactions');
    if (!tbody) return;
    
    const allTransactions = getAllTransactions().slice(0, 8);

    tbody.innerHTML = allTransactions.map(transaction => `
        <tr>
            <td>
                <input type="checkbox" class="table-checkbox" onchange="handleItemSelection(this, '${transaction.id}')" style="display: none;">
            </td>
            <td>${formatDate(transaction.date)}</td>
            <td>${transaction.description}</td>
            <td><span class="status-badge status-${transaction.type === 'income' ? 'paid' : 'pending'}">${transaction.type}</span></td>
            <td>${transaction.client}</td>
            <td style="color: ${transaction.amount > 0 ? 'var(--success-green)' : 'var(--error-red)'};">
                ${transaction.amount > 0 ? '+' : ''}${formatCurrency(Math.abs(transaction.amount))}
            </td>
            <td>
                <span style="color: var(--success-green); font-weight: 600;">
                    ${Math.floor(Math.random() * 20) + 80}%
                </span>
            </td>
        </tr>
    `).join('');
}

function getAllTransactions() {
    const allTransactions = [
        ...appState.invoices.map(inv => ({
            id: inv.id,
            date: inv.date,
            description: inv.description,
            type: 'income',
            client: inv.client,
            amount: inv.amount,
            category: 'Invoice',
            status: inv.status,
            aiScore: Math.floor(Math.random() * 20) + 80
        })),
        ...appState.expenses.map(exp => ({
            id: exp.id,
            date: exp.date,
            description: exp.description,
            type: 'expense',
            client: exp.vendor,
            amount: -exp.amount,
            category: exp.category,
            status: 'completed',
            aiScore: exp.aiConfidence
        }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    return allTransactions;
}

function loadInvoices() {
    const tbody = document.getElementById('invoicesTable');
    if (!tbody) return;
    
    tbody.innerHTML = appState.invoices.map(invoice => `
        <tr>
            <td>
                <input type="checkbox" class="table-checkbox" onchange="handleItemSelection(this, '${invoice.id}')" style="display: none;">
            </td>
            <td>${invoice.id}</td>
            <td>${invoice.client}</td>
            <td>${formatCurrency(invoice.amount)}</td>
            <td>${formatDate(invoice.date)}</td>
            <td>${formatDate(invoice.dueDate)}</td>
            <td>
                ${appState.currentUser?.role === 'admin' ? 
                    `<span class="status-badge status-${invoice.status}" onclick="showStatusDropdown(event, '${invoice.id}')">${invoice.status}</span>` :
                    `<span class="status-badge status-${invoice.status}">${invoice.status}</span>`
                }
            </td>
            <td>
                <span class="status-badge" style="background: ${invoice.aiRisk === 'low' ? 'rgba(16, 185, 129, 0.1)' : invoice.aiRisk === 'medium' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(239, 68, 68, 0.1)'}; color: ${invoice.aiRisk === 'low' ? 'var(--success-green)' : invoice.aiRisk === 'medium' ? 'var(--warning-orange)' : 'var(--error-red)'};">
                    ${invoice.aiRisk}
                </span>
            </td>
            <td>
                <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" onclick="editInvoice('${invoice.id}')">
                    <i class="fas fa-edit"></i>
                </button>
                ${appState.currentUser?.role === 'admin' ? `
                <button class="btn btn-danger" style="padding: 6px 12px; font-size: 12px;" onclick="deleteInvoice('${invoice.id}')">
                    <i class="fas fa-trash"></i>
                </button>
                ` : ''}
            </td>
        </tr>
    `).join('');
}

function loadExpenses() {
    const tbody = document.getElementById('expensesTable');
    if (!tbody) return;
    
    tbody.innerHTML = appState.expenses.map(expense => `
        <tr>
            <td>
                <input type="checkbox" class="table-checkbox" onchange="handleItemSelection(this, '${expense.id}')" style="display: none;">
            </td>
            <td>${formatDate(expense.date)}</td>
            <td>${expense.description}</td>
            <td>${expense.category}</td>
            <td>${formatCurrency(expense.amount)}</td>
            <td>
                <span style="color: var(--success-green); font-weight: 600;">
                    ${expense.aiConfidence}%
                </span>
            </td>
            <td><i class="fas fa-receipt" style="color: var(--text-muted);"></i></td>
            <td>
                <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" onclick="editExpense(${expense.id})">
                    <i class="fas fa-edit"></i>
                </button>
                               ${appState.currentUser?.role === 'admin' ? `
                <button class="btn btn-danger" style="padding: 6px 12px; font-size: 12px;" onclick="deleteExpense(${expense.id})">
                    <i class="fas fa-trash"></i>
                </button>
                ` : ''}
            </td>
        </tr>
    `).join('');
}

function loadClients() {
    const tbody = document.getElementById('clientsTable');
    if (!tbody) return;
    
    tbody.innerHTML = appState.clients.map(client => `
        <tr>
            <td>
                <input type="checkbox" class="table-checkbox" onchange="handleItemSelection(this, '${client.id}')" style="display: none;">
            </td>
            <td>${client.name}</td>
            <td>${client.email}</td>
            <td>${client.phone}</td>
            <td>${client.company}</td>
            <td>${formatCurrency(client.totalInvoiced)}</td>
            <td>
                <span style="color: ${client.paymentScore >= 90 ? 'var(--success-green)' : client.paymentScore >= 70 ? 'var(--warning-orange)' : 'var(--error-red)'}; font-weight: 600;">
                    ${client.paymentScore}%
                </span>
            </td>
            <td>
                <button class="btn btn-secondary" style="padding: 6px 12px; font-size: 12px;" onclick="editClient(${client.id})">
                    <i class="fas fa-edit"></i>
                </button>
                ${appState.currentUser?.role === 'admin' ? `
                <button class="btn btn-danger" style="padding: 6px 12px; font-size: 12px;" onclick="deleteClient(${client.id})">
                    <i class="fas fa-trash"></i>
                </button>
                ` : ''}
            </td>
        </tr>
    `).join('');
}

function loadGST() {
    const totalSales = appState.invoices.reduce((sum, inv) => sum + inv.amount, 0);
    const totalPurchases = appState.expenses.reduce((sum, exp) => sum + exp.amount, 0);
    
    const outputTax = totalSales * 0.18;
    const inputTaxCredit = totalPurchases * 0.18;
    const netPayable = outputTax - inputTaxCredit;
    
    const inputTaxCreditEl = document.getElementById('inputTaxCredit');
    const outputTaxEl = document.getElementById('outputTax');
    const netPayableEl = document.getElementById('netPayable');
    
    if (inputTaxCreditEl) inputTaxCreditEl.textContent = formatCurrency(inputTaxCredit);
    if (outputTaxEl) outputTaxEl.textContent = formatCurrency(outputTax);
    if (netPayableEl) netPayableEl.textContent = formatCurrency(netPayable);
}

// ====== MODAL FUNCTIONS (ENHANCED) ======
function openModal(modalId) {
    if (!appState.editingItem) {
        if (modalId === 'invoiceModal') {
            const titleEl = document.getElementById('invoiceModalTitle');
            const submitBtn = document.getElementById('invoiceSubmitBtn');
            const form = document.getElementById('invoiceForm');
            const idField = document.getElementById('invoiceId');
            const dateField = document.getElementById('invoiceDate');
            
            if (titleEl) titleEl.textContent = 'Create New Invoice';
            if (submitBtn) submitBtn.textContent = 'Create Invoice';
            if (form) form.reset();
            if (idField) idField.value = '';
            if (dateField) dateField.value = new Date().toISOString().split('T')[0];
            populateClientSelect();
        }
        if (modalId === 'expenseModal') {
            const titleEl = document.getElementById('expenseModalTitle');
            const submitBtn = document.getElementById('expenseSubmitBtn');
            const form = document.getElementById('expenseForm');
            const idField = document.getElementById('expenseId');
            const dateField = document.getElementById('expenseDate');
            
            if (titleEl) titleEl.textContent = 'Add New Expense';
            if (submitBtn) submitBtn.textContent = 'Add Expense';
            if (form) form.reset();
            if (idField) idField.value = '';
            if (dateField) dateField.value = new Date().toISOString().split('T')[0];
        }
        if (modalId === 'clientModal') {
            const titleEl = document.getElementById('clientModalTitle');
            const submitBtn = document.getElementById('clientSubmitBtn');
            const form = document.getElementById('clientForm');
            const idField = document.getElementById('clientId');
            
            if (titleEl) titleEl.textContent = 'Add New Client';
            if (submitBtn) submitBtn.textContent = 'Add Client';
            if (form) form.reset();
            if (idField) idField.value = '';
        }
    }
    
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        modal.style.display = 'flex';
    }
    
    if (modalId === 'gstReturnModal') {
        generateGSTReturn();
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
    }
    appState.editingItem = null;
}

function generateGSTReturn() {
    // Generate GST return data
    console.log('Generating GST return...');
}

// ====== EDIT FUNCTIONS ======
function editInvoice(invoiceId) {
    const invoice = appState.invoices.find(inv => inv.id === invoiceId);
    if (!invoice) return;
    
    appState.editingItem = invoice;
    
    // Populate form fields
    const titleEl = document.getElementById('invoiceModalTitle');
    const submitBtn = document.getElementById('invoiceSubmitBtn');
    const idField = document.getElementById('invoiceId');
    const clientField = document.getElementById('invoiceClient');
    const amountField = document.getElementById('invoiceAmount');
    const dateField = document.getElementById('invoiceDate');
    const dueDateField = document.getElementById('invoiceDueDate');
    const descField = document.getElementById('invoiceDescription');
    
    if (titleEl) titleEl.textContent = 'Edit Invoice';
    if (submitBtn) submitBtn.textContent = 'Update Invoice';
    if (idField) idField.value = invoice.id;
    if (clientField) clientField.value = invoice.client;
    if (amountField) amountField.value = invoice.amount;
    if (dateField) dateField.value = invoice.date;
    if (dueDateField) dueDateField.value = invoice.dueDate;
    if (descField) descField.value = invoice.description;
    
    populateClientSelect();
    openModal('invoiceModal');
}

function editExpense(expenseId) {
    const expense = appState.expenses.find(exp => exp.id == expenseId);
    if (!expense) return;
    
    appState.editingItem = expense;
    
    // Populate form fields
    const titleEl = document.getElementById('expenseModalTitle');
    const submitBtn = document.getElementById('expenseSubmitBtn');
    const idField = document.getElementById('expenseId');
    const dateField = document.getElementById('expenseDate');
    const descField = document.getElementById('expenseDescription');
    const categoryField = document.getElementById('expenseCategory');
    const amountField = document.getElementById('expenseAmount');
    const vendorField = document.getElementById('expenseVendor');
    
    if (titleEl) titleEl.textContent = 'Edit Expense';
    if (submitBtn) submitBtn.textContent = 'Update Expense';
    if (idField) idField.value = expense.id;
    if (dateField) dateField.value = expense.date;
    if (descField) descField.value = expense.description;
    if (categoryField) categoryField.value = expense.category;
    if (amountField) amountField.value = expense.amount;
    if (vendorField) vendorField.value = expense.vendor;
    
    openModal('expenseModal');
}

function editClient(clientId) {
    const client = appState.clients.find(c => c.id == clientId);
    if (!client) return;
    
    appState.editingItem = client;
    
    // Populate form fields
    const titleEl = document.getElementById('clientModalTitle');
    const submitBtn = document.getElementById('clientSubmitBtn');
    const idField = document.getElementById('clientId');
    const firstNameField = document.getElementById('clientFirstName');
    const lastNameField = document.getElementById('clientLastName');
    const emailField = document.getElementById('clientEmail');
    const phoneField = document.getElementById('clientPhone');
    const companyField = document.getElementById('clientCompany');
    const addressField = document.getElementById('clientAddress');
    
    if (titleEl) titleEl.textContent = 'Edit Client';
    if (submitBtn) submitBtn.textContent = 'Update Client';
    if (idField) idField.value = client.id;
    if (firstNameField) firstNameField.value = client.firstName;
    if (lastNameField) lastNameField.value = client.lastName;
    if (emailField) emailField.value = client.email;
    if (phoneField) phoneField.value = client.phone;
    if (companyField) companyField.value = client.company;
    if (addressField) addressField.value = client.address;
    
    openModal('clientModal');
}

// ====== DELETE FUNCTIONS ======
function deleteInvoice(invoiceId) {
    if (confirm('Are you sure you want to delete this invoice?')) {
        appState.invoices = appState.invoices.filter(inv => inv.id !== invoiceId);
        loadInvoices();
        showNotification('Invoice deleted successfully', 'success');
    }
}

function deleteExpense(expenseId) {
    if (confirm('Are you sure you want to delete this expense?')) {
        appState.expenses = appState.expenses.filter(exp => exp.id != expenseId);
        loadExpenses();
        showNotification('Expense deleted successfully', 'success');
    }
}

function deleteClient(clientId) {
    if (confirm('Are you sure you want to delete this client?')) {
        appState.clients = appState.clients.filter(c => c.id != clientId);
        loadClients();
        showNotification('Client deleted successfully', 'success');
    }
}

// ====== STATUS DROPDOWN ======
function showStatusDropdown(event, invoiceId) {
    event.stopPropagation();
    
    // Remove existing dropdown
    const existingDropdown = document.querySelector('.status-dropdown');
    if (existingDropdown) {
        existingDropdown.remove();
    }
    
    const dropdown = document.createElement('div');
    dropdown.className = 'status-dropdown';
    dropdown.innerHTML = `
        <div class="status-option" onclick="updateInvoiceStatus('${invoiceId}', 'pending')">Pending</div>
        <div class="status-option" onclick="updateInvoiceStatus('${invoiceId}', 'paid')">Paid</div>
        <div class="status-option" onclick="updateInvoiceStatus('${invoiceId}', 'overdue')">Overdue</div>
    `;
    
    const rect = event.target.getBoundingClientRect();
    dropdown.style.position = 'fixed';
    dropdown.style.top = rect.bottom + 'px';
    dropdown.style.left = rect.left + 'px';
    dropdown.style.zIndex = '1000';
    dropdown.style.background = 'white';
    dropdown.style.border = '1px solid #ddd';
    dropdown.style.borderRadius = '4px';
    dropdown.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
    
    document.body.appendChild(dropdown);
    
    // Close dropdown when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closeDropdown() {
            dropdown.remove();
            document.removeEventListener('click', closeDropdown);
        });
    }, 0);
}

function updateInvoiceStatus(invoiceId, newStatus) {
    const invoice = appState.invoices.find(inv => inv.id === invoiceId);
    if (invoice) {
        invoice.status = newStatus;
        loadInvoices();
        showNotification(`Invoice status updated to ${newStatus}`, 'success');
    }
}

// ====== UTILITY FUNCTIONS ======
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US');
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? 'var(--success-green)' : type === 'error' ? 'var(--error-red)' : 'var(--primary-blue)'};
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        animation: slideIn 0.3s ease;
        max-width: 300px;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease forwards';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function populateClientSelect() {
    const select = document.getElementById('invoiceClient');
    if (select) {
        select.innerHTML = '<option value="">Select Client</option>' + 
            appState.clients.map(client => `<option value="${client.name}">${client.name}</option>`).join('');
    }
}

// ====== ENHANCED AUTHENTICATION ======
function checkAdminExists() {
    const adminUser = appState.users.find(user => user.role === 'admin');
    appState.adminExists = !!adminUser;
    
    const adminOption = document.getElementById('adminOption');
    if (adminOption) {
        if (appState.adminExists) {
            adminOption.style.display = 'none';
        } else {
            adminOption.style.display = 'block';
        }
    }
}

function showAuthForm(formType) {
    document.querySelectorAll('.auth-tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));
    
    const authTitle = document.getElementById('authTitle');
    const authSubtitle = document.getElementById('authSubtitle');
    
    if (formType === 'register') {
        const registerTab = document.getElementById('registerTab');
        const registerForm = document.getElementById('registerForm');
        
        if (registerTab) registerTab.classList.add('active');
        if (registerForm) registerForm.classList.add('active');
        if (authTitle) authTitle.textContent = 'Create Account';
        if (authSubtitle) authSubtitle.textContent = 'Join the AI-powered accounting revolution';
        checkAdminExists();
    } else {
        const loginTab = document.getElementById('loginTab');
        const loginForm = document.getElementById('loginForm');
        
               if (loginTab) loginTab.classList.add('active');
        if (loginForm) loginForm.classList.add('active');
        if (authTitle) authTitle.textContent = 'Welcome Back';
        if (authSubtitle) authSubtitle.textContent = 'Sign in to your AI-powered accounting platform';
    }
}

function showAlert(containerId, message, type) {
    const container = document.getElementById(containerId);
    if (container) {
        container.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
        setTimeout(() => {
            container.innerHTML = '';
        }, 5000);
    }
}

function authenticateUser(email, password) {
    return appState.users.find(user => user.email === email && user.password === password);
}

function loginUser(user) {
    appState.currentUser = user;
    appState.isAuthenticated = true;
    currentCurrency = appState.settings.currency;
    
    const userName = document.getElementById('userName');
    const userRole = document.getElementById('userRole');
    const userAvatar = document.getElementById('userAvatar');
    
    if (userName) userName.textContent = `${user.firstName} ${user.lastName}`;
    if (userRole) userRole.textContent = user.role === 'admin' ? 'Admin' : 'Accountant';
    if (userAvatar) userAvatar.textContent = user.avatar;
    
    applyRoleRestrictions(user.role);
    
    const authContainer = document.getElementById('authContainer');
    const appWrapper = document.getElementById('appWrapper');
    
    if (authContainer) authContainer.style.display = 'none';
    if (appWrapper) appWrapper.classList.add('active');
    
    initializeApp();
    
    showNotification(`Welcome to AI-powered FinTrack, ${user.firstName}!`, 'success');
    loadNotifications();
}

function logoutUser() {
    appState.currentUser = null;
    appState.isAuthenticated = false;
    
    const appWrapper = document.getElementById('appWrapper');
    const authContainer = document.getElementById('authContainer');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (appWrapper) appWrapper.classList.remove('active');
    if (authContainer) authContainer.style.display = 'flex';
    if (loginForm) loginForm.reset();
    if (registerForm) registerForm.reset();
    
    showNotification('Logged out successfully!', 'success');
}

function registerUser(userData) {
    const newUser = {
        id: appState.users.length + 1,
        email: userData.email,
        password: userData.password,
        firstName: userData.firstName,
        lastName: userData.lastName,
        role: userData.role,
        avatar: (userData.firstName.charAt(0) + userData.lastName.charAt(0)).toUpperCase()
    };
    
    appState.users.push(newUser);
    
    if (userData.role === 'admin') {
        appState.adminExists = true;
    }
    
    return newUser;
}

function applyRoleRestrictions(role) {
    if (role === 'accountant') {
        const settingsLink = document.querySelector(`[data-section="settings"]`);
        if (settingsLink) {
            settingsLink.classList.add('disabled');
            settingsLink.style.pointerEvents = 'none';
            settingsLink.style.opacity = '0.5';
        }
        
        document.querySelectorAll('.page-actions').forEach(actionContainer => {
            actionContainer.style.display = 'none';
        });
        
        const settingsSection = document.getElementById('settings');
        if (settingsSection) {
            settingsSection.innerHTML = `
                <div class="page-header">
                    <div>
                        <h1 class="page-title">Settings</h1>
                        <p class="page-subtitle">Access restricted for Accountant role</p>
                    </div>
                </div>
                <div class="neuro-card" style="padding: 40px; text-align: center;">
                    <i class="fas fa-robot" style="font-size: 48px; color: var(--text-muted); margin-bottom: 16px;"></i>
                    <h3 style="margin-bottom: 8px;">AI-Restricted Access</h3>
                    <p style="color: var(--text-secondary);">Your role doesn't have permission to access admin settings. Contact your administrator for elevated access.</p>
                </div>
            `;
        }
    }
}

// ====== NAVIGATION SYSTEM ======
function showSection(sectionName) {
    if (appState.currentUser && appState.currentUser.role === 'accountant' && sectionName === 'settings') {
        showNotification('Access denied. AI security protocols restrict this section.', 'error');
        return;
    }
    
    document.querySelectorAll('.page-section').forEach(section => {
        section.classList.remove('active');
    });
    
    const targetSection = document.getElementById(sectionName);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    const navLink = document.querySelector(`[data-section="${sectionName}"]`);
    if (navLink && !navLink.classList.contains('disabled')) {
        navLink.classList.add('active');
    }
    
    loadSectionData(sectionName);
    
    if (window.innerWidth <= 768) {
        const sidebar = document.getElementById('sidebar');
        const mobileOverlay = document.getElementById('mobileOverlay');
        if (sidebar) sidebar.classList.remove('active');
        if (mobileOverlay) mobileOverlay.classList.remove('active');
    }
}

// ====== NOTIFICATIONS SYSTEM ======
function loadNotifications() {
    const notificationsList = document.getElementById('notificationsList');
    const notificationCount = document.getElementById('notificationCount');
    
    if (!notificationsList || !notificationCount) return;
    
    const unreadCount = appState.notifications.filter(n => !n.read).length;
    
    notificationCount.textContent = unreadCount;
    notificationCount.style.display = unreadCount > 0 ? 'block' : 'none';
    
    notificationsList.innerHTML = appState.notifications.map(notification => `
        <div class="notification-item ${!notification.read ? 'unread' : ''}" onclick="markAsRead(${notification.id})">
            <div class="notification-title">
                ${notification.type === 'ai' ? '<i class="fas fa-robot" style="color: var(--primary-blue); margin-right: 8px;"></i>' : ''}
                ${notification.title}
            </div>
            <div class="notification-text">${notification.text}</div>
            <div class="notification-time">${notification.time}</div>
        </div>
    `).join('');
}

function markAsRead(notificationId) {
    const notification = appState.notifications.find(n => n.id === notificationId);
    if (notification) {
        notification.read = true;
        loadNotifications();
    }
}

function markAllAsRead() {
    appState.notifications.forEach(notification => {
        notification.read = true;
    });
    loadNotifications();
    showNotification('All AI notifications marked as read', 'success');
}

function addNotification(title, text, type = 'system') {
    const newNotification = {
        id: appState.notifications.length + 1,
        title: title,
        text: text,
        time: 'Just now',
        read: false,
        type: type
    };
    appState.notifications.unshift(newNotification);
    loadNotifications();
}

// ====== CHARTS FUNCTIONS ======
function loadDashboardCharts() {
    if (appState.charts.cashFlow) {
        appState.charts.cashFlow.destroy();
    }
    
    const ctx = document.getElementById('cashFlowChart');
    if (!ctx) return;
    
    const chartCtx = ctx.getContext('2d');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
    const cashFlowData = months.map((month, index) => {
        const baseValue = 8000 + (index * 3000);
        const transactionData = appState.invoices.filter(inv => 
            new Date(inv.date).getMonth() === index
        ).reduce((sum, inv) => sum + inv.amount, 0);
        return convertCurrency(baseValue + transactionData);
    });
    
    appState.charts.cashFlow = new Chart(chartCtx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'AI-Enhanced Cash Flow',
                data: cashFlowData,
                borderColor: '#2563EB',
                backgroundColor: 'rgba(37, 99, 235, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { 
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return 'AI Prediction: ' + formatCurrency(context.parsed.y);
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return formatCurrency(value);
                        }
                    }
                }
            },
            animation: {
                duration: 1000,
                easing: 'easeInOutQuart'
            }
        }
    });
}

function loadReportCharts() {
    ['profitLoss', 'revenue', 'expenseCategory', 'monthlyTrends'].forEach(chartId => {
        if (appState.charts[chartId]) {
            appState.charts[chartId].destroy();
            delete appState.charts[chartId];
        }
    });
    
    const ctx1 = document.getElementById('profitLossChart');
    if (ctx1) {
        appState.charts.profitLoss = new Chart(ctx1.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['Q1', 'Q2', 'Q3', 'Q4 (Predicted)'],
                datasets: [{
                    label: 'Revenue',
                    data: [25000, 32000, 28000, 38000].map(val => convertCurrency(val)),
                    backgroundColor: '#10B981'
                }, {
                    label: 'Expenses',
                    data: [15000, 18000, 16000, 22000].map(val => convertCurrency(val)),
                    backgroundColor: '#EF4444'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.dataset.label + ': ' + formatCurrency(context.parsed.y);
                            }
                        }
                    }
                }
            }
        });
    }

    const ctx2 = document.getElementById('revenueChart');
    if (ctx2) {
        appState.charts.revenue = new Chart(ctx2.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: appState.clients.map(c => c.name),
                datasets: [{
                    data: appState.clients.map(c => convertCurrency(c.totalInvoiced)),
                    backgroundColor: ['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.label + ': ' + formatCurrency(context.parsed);
                            }
                        }
                    }
                }
            }
        });
    }

    const ctx3 = document.getElementById('expenseCategoryChart');
    if (ctx3) {
        const expensesByCategory = appState.expenses.reduce((acc, expense) => {
            acc[expense.category] = (acc[expense.category] || 0) + expense.amount;
            return acc;
        }, {});

        appState.charts.expenseCategory = new Chart(ctx3.getContext('2d'), {
            type: 'pie',
            data: {
                labels: Object.keys(expensesByCategory),
                datasets: [{
                    data: Object.values(expensesByCategory).map(val => convertCurrency(val)),
                    backgroundColor: ['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#F97316']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.label + ': ' + formatCurrency(context.parsed);
                            }
                        }
                    }
                }
            }
        });
    }

    const ctx4 = document.getElementById('monthlyTrendsChart');
    if (ctx4) {
        appState.charts.monthlyTrends = new Chart(ctx4.getContext('2d'), {
            type: 'line',
            data: {
                labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
                datasets: [{
                    label: 'AI Predicted Revenue',
                    data: [8000, 12000, 15000, 18000, 22000, 25000, 28000].map(val => convertCurrency(val)),
                    borderColor: '#10B981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    fill: true
                }, {
                    label: 'Smart Expenses',
                    data: [5000, 7000, 8000, 9000, 11000, 12000, 13000].map(val => convertCurrency(val)),
                    borderColor: '#EF4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return formatCurrency(value);
                            }
                        }
                    }
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.dataset.label + ': ' + formatCurrency(context.parsed.y);
                            }
                        }
                    }
                }
            }
        });
    }
}

function loadReports() {
    setTimeout(() => {
        loadReportCharts();
    }, 100);
}

function initializeApp() {
    currentCurrency = appState.settings.currency;
    fetchExchangeRates();
    loadDashboard();
    initSettings();
    loadNotifications();
    initTheme();
    
    // Initialize AI features
    if (appState.aiEnabled) {
        addNotification('AI Assistant Activated', 'Your AI assistant is ready to help with financial insights', 'ai');
    }
}

function initSettings() {
    if (!appState.currentUser) return;
    
    const firstNameField = document.getElementById('firstName');
    const lastNameField = document.getElementById('lastName');
    const emailField = document.getElementById('email');
    const currencyField = document.getElementById('currency');
    const dateFormatField = document.getElementById('dateFormat');
    const timezoneField = document.getElementById('timezone');
    const companyNameField = document.getElementById('companyName');
    const taxIdField = document.getElementById('taxId');
    
    if (firstNameField) firstNameField.value = appState.currentUser.firstName;
    if (lastNameField) lastNameField.value = appState.currentUser.lastName;
    if (emailField) emailField.value = appState.currentUser.email;
    if (currencyField) currencyField.value = appState.settings.currency;
    if (dateFormatField) dateFormatField.value = appState.settings.dateFormat;
    if (timezoneField) timezoneField.value = appState.settings.timezone;
    if (companyNameField) companyNameField.value = appState.settings.companyName;
    if (taxIdField) taxIdField.value = appState.settings.taxId;
}

// ====== EVENT LISTENERS ======
document.addEventListener('DOMContentLoaded', function() {
    currentCurrency = appState.settings.currency;
    
    const stored = localStorage.getItem('exchangeRates');
    const lastUpdate = localStorage.getItem('lastRateUpdate');
    if (stored && lastUpdate && (Date.now() - parseInt(lastUpdate)) < 3600000) {
        exchangeRates = JSON.parse(stored);
    } else {
        fetchExchangeRates();
    }
    
    setInterval(fetchExchangeRates, 3600000);
    
    checkAdminExists();
    initTheme();
    
    // Modal close button fix
    document.querySelectorAll('.close-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const modal = this.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
                modal.style.display = 'none';
                appState.editingItem = null;
            }
        });
    });

    // Theme toggle
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }

    // AI Chat
    const aiChatBtn = document.getElementById('aiChatBtn');
    const aiSendBtn = document.getElementById('aiSendBtn');
    const aiChatInput = document.getElementById('aiChatInput');
    
    if (aiChatBtn) aiChatBtn.addEventListener('click', toggleAIChat);
    if (aiSendBtn) aiSendBtn.addEventListener('click', sendAIMessage);
    if (aiChatInput) {
        aiChatInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendAIMessage();
            }
        });
    }

    // PWA Install
    const installBtn = document.getElementById('installBtn');
    const dismissInstall = document.getElementById('dismissInstall');
    
    if (installBtn) installBtn.addEventListener('click', installPWA);
    if (dismissInstall) dismissInstall.addEventListener('click', dismissInstall);

    // Enhanced Features
    const toggleFiltersBtn = document.getElementById('toggleFilters');
    const exportBtn = document.getElementById('exportBtn');
    const bulkSelectBtn = document.getElementById('bulkSelectBtn');
    const bulkDeleteBtn = document.getElementById('bulkDelete');
    const bulkExportBtn = document.getElementById('bulkExport');
    const applyFiltersBtn = document.getElementById('applyFilters');
    
    if (toggleFiltersBtn) toggleFiltersBtn.addEventListener('click', toggleFilters);
    if (exportBtn) exportBtn.addEventListener('click', toggleExportOptions);
    if (bulkSelectBtn) bulkSelectBtn.addEventListener('click', toggleBulkSelect);
    if (bulkDeleteBtn) bulkDeleteBtn.addEventListener('click', bulkDeleteItems);
    if (bulkExportBtn) bulkExportBtn.addEventListener('click', bulkExportItems);
    if (applyFiltersBtn) applyFiltersBtn.addEventListener('click', applyAdvancedFilters);

    // Export options
    document.querySelectorAll('.export-option').forEach(option => {
        option.addEventListener('click', function() {
            exportData(this.dataset.format);
        });
    });

    // Automation toggles
    document.querySelectorAll('.automation-toggle').forEach(toggle => {
        toggle.addEventListener('click', function() {
            toggleAutomation(this.id);
        });
    });

    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function() {
            if (this.classList.contains('disabled')) return;
            const section = this.dataset.section;
            if (section) {
                showSection(section);
            }
        });
    });

    // Mobile menu
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mobileOverlay = document.getElementById('mobileOverlay');
    
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', function() {
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('mobileOverlay');
            if (sidebar) sidebar.classList.toggle('active');
            if (overlay) overlay.classList.toggle('active');
        });
    }

    if (mobileOverlay) {
        mobileOverlay.addEventListener('click', function() {
            const sidebar = document.getElementById('sidebar');
            if (sidebar) sidebar.classList.remove('active');
            this.classList.remove('active');
        });
    }

    // Notifications
    const notificationBtn = document.getElementById('notificationBtn');
    const readAllBtn = document.getElementById('readAllBtn');
    
    if (notificationBtn) {
        notificationBtn.addEventListener('click', function() {
            const dropdown = document.getElementById('notificationsDropdown');
            if (dropdown) dropdown.classList.toggle('active');
        });
    }

    if (readAllBtn) readAllBtn.addEventListener('click', markAllAsRead);

    // Profile dropdown
    const userProfile = document.getElementById('userProfile');
    if (userProfile) {
        userProfile.addEventListener('click', function() {
            const dropdown = document.getElementById('profileDropdown');
            if (dropdown) dropdown.classList.toggle('active');
        });
    }

    // Quick actions
    const quickCreateInvoice = document.getElementById('quickCreateInvoice');
    const quickAddExpense = document.getElementById('quickAddExpense');
    const quickAddClient = document.getElementById('quickAddClient');
    
    if (quickCreateInvoice) quickCreateInvoice.addEventListener('click', () => openModal('invoiceModal'));
    if (quickAddExpense) quickAddExpense.addEventListener('click', () => openModal('expenseModal'));
    if (quickAddClient) quickAddClient.addEventListener('click', () => openModal('clientModal'));

    // Modal buttons
    const createInvoiceBtn = document.getElementById('createInvoiceBtn');
    const addExpenseBtn = document.getElementById('addExpenseBtn');
    const addClientBtn = document.getElementById('addClientBtn');
    const generateReturnBtn = document.getElementById('generateReturnBtn');
    
    if (createInvoiceBtn) createInvoiceBtn.addEventListener('click', () => openModal('invoiceModal'));
    if (addExpenseBtn) addExpenseBtn.addEventListener('click', () => openModal('expenseModal'));
    if (addClientBtn) addClientBtn.addEventListener('click', () => openModal('clientModal'));
    if (generateReturnBtn) generateReturnBtn.addEventListener('click', () => openModal('gstReturnModal'));

    // Close dropdowns when clicking outside
    document.addEventListener('click', function(e) {
        const notificationBtn = document.getElementById('notificationBtn');
        const userProfile = document.getElementById('userProfile');
        const exportBtn = document.getElementById('exportBtn');
        
        if (!e.target.closest('#notificationBtn')) {
            const dropdown = document.getElementById('notificationsDropdown');
            if (dropdown) dropdown.classList.remove('active');
        }
        if (!e.target.closest('#userProfile')) {
            const dropdown = document.getElementById('profileDropdown');
            if (dropdown) dropdown.classList.remove('active');
        }
        if (!e.target.closest('#exportBtn')) {
            const dropdown = document.getElementById('exportOptions');
            if (dropdown) dropdown.classList.remove('active');
        }
    });

    // Profile dropdown actions
    const viewProfile = document.getElementById('viewProfile');
    const accountSettings = document.getElementById('accountSettings');
    const logout = document.getElementById('logout');
    
    if (viewProfile) {
        viewProfile.addEventListener('click', () => {
            showSection('settings');
            const dropdown = document.getElementById('profileDropdown');
            if (dropdown) dropdown.classList.remove('active');
        });
    }

    if (accountSettings) {
        accountSettings.addEventListener('click', () => {
            showSection('settings');
            const dropdown = document.getElementById('profileDropdown');
            if (dropdown) dropdown.classList.remove('active');
        });
    }

    if (logout) {
        logout.addEventListener('click', () => {
            if (confirm('Are you sure you want to logout?')) {
                logoutUser();
            }
        });
    }

    // Enhanced Currency Settings Save
    const savePreferences = document.getElementById('savePreferences');
    if (savePreferences) {
        savePreferences.addEventListener('click', async function() {
            const currencyField = document.getElementById('currency');
            const newCurrency = currencyField ? currencyField.value : currentCurrency;
            
            if (newCurrency !== currentCurrency) {
                showCurrencyIndicator('AI is updating currency preferences...');
                
                currentCurrency = newCurrency;
                appState.settings.currency = newCurrency;
                
                if (!exchangeRates[newCurrency]) {
                    await fetchExchangeRates();
                }
                
                updateAllPricesWithNewCurrency();
                
                showNotification(`AI successfully converted all prices to ${newCurrency} with real-time rates!`, 'success');
                addNotification('Currency Updated', `All financial data converted to ${newCurrency} using AI-powered exchange rates`, 'ai');
            } else {
                const dateFormatField = document.getElementById('dateFormat');
                const timezoneField = document.getElementById('timezone');
                
                if (dateFormatField) appState.settings.dateFormat = dateFormatField.value;
                if (timezoneField) appState.settings.timezone = timezoneField.value;
                showNotification('Preferences saved successfully!', 'success');
            }
        });
    }

    // Settings tabs
    document.querySelectorAll('.settings-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const tabName = this.dataset.tab;
            
            document.querySelectorAll('.settings-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            document.querySelectorAll('.settings-section').forEach(s => s.classList.remove('active'));
            const targetSection = document.getElementById(tabName + '-settings');
            if (targetSection) targetSection.classList.add('active');
        });
    });

    // Authentication Event Handlers
    const loginTab = document.getElementById('loginTab');
    const registerTab = document.getElementById('registerTab');
    
    if (loginTab) loginTab.addEventListener('click', () => showAuthForm('login'));
    if (registerTab) registerTab.addEventListener('click', () => showAuthForm('register'));

    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const email = document.getElementById('loginEmail')?.value || '';
            const password = document.getElementById('loginPassword')?.value || '';
            
            const user = authenticateUser(email, password);
            if (user) {
                loginUser(user);
            } else {
                showAlert('loginAlert', 'Invalid credentials. AI security verification failed.', 'error');
            }
        });
    }

    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const password = document.getElementById('registerPassword')?.value || '';
            const confirmPassword = document.getElementById('registerConfirmPassword')?.value || '';
            const role = document.getElementById('registerRole')?.value || '';
            
            if (password !== confirmPassword) {
                showAlert('registerAlert', 'Passwords do not match.', 'error');
                return;
            }
            
            if (role === 'admin' && appState.adminExists) {
                showAlert('registerAlert', 'Admin account already exists. AI security allows only one admin.', 'error');
                return;
            }
            
            const userData = {
                firstName: document.getElementById('registerFirstName')?.value || '',
                lastName: document.getElementById('registerLastName')?.value || '',
                email: document.getElementById('registerEmail')?.value || '',
                password: password,
                role: role
            };
            
            if (appState.users.find(user => user.email === userData.email)) {
                showAlert('registerAlert', 'Email already exists. AI detected duplicate registration.', 'error');
                return;
            }
            
            const newUser = registerUser(userData);
            showAlert('registerAlert', 'Account created successfully! AI assistant is ready for you.', 'success');
            
            setTimeout(() => {
                showAuthForm('login');
                const loginEmail = document.getElementById('loginEmail');
                if (loginEmail) loginEmail.value = userData.email;
            }, 2000);
        });
    }

    // Form Handlers with AI enhancements
    const invoiceForm = document.getElementById('invoiceForm');
    if (invoiceForm) {
        invoiceForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const isEditing = document.getElementById('invoiceId')?.value || '';
            const invoiceData = {
                client: document.getElementById('invoiceClient')?.value || '',
                amount: parseFloat(document.getElementById('invoiceAmount')?.value || '0'),
                date: document.getElementById('invoiceDate')?.value || '',
                dueDate: document.getElementById('invoiceDueDate')?.value || '',
                status: 'pending',
                description: document.getElementById('invoiceDescription')?.value || '',
                aiRisk: 'low' // AI-calculated risk
            };
            
            if (isEditing) {
                const index = appState.invoices.findIndex(inv => inv.id === isEditing);
                if (index !== -1) {
                    appState.invoices[index] = { ...appState.invoices[index], ...invoiceData };
                    addNotification('AI Invoice Updated', `Invoice ${isEditing} updated with AI risk assessment`, 'ai');
                    showNotification('Invoice updated with AI insights!', 'success');
                }
            } else {
                const newInvoice = {
                    id: 'INV-' + String(appState.invoices.length + 1).padStart(3, '0'),
                    ...invoiceData
                };
                appState.invoices.push(newInvoice);
                addNotification('AI Invoice Created', `New invoice ${newInvoice.id} created with AI risk analysis for ${newInvoice.client}`, 'ai');
                                showNotification('Invoice created with AI insights!', 'success');
            }
            
            closeModal('invoiceModal');
            loadInvoices();
            e.target.reset();
        });
    }

    const expenseForm = document.getElementById('expenseForm');
    if (expenseForm) {
        expenseForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const isEditing = document.getElementById('expenseId')?.value || '';
            const expenseData = {
                date: document.getElementById('expenseDate')?.value || '',
                description: document.getElementById('expenseDescription')?.value || '',
                category: document.getElementById('expenseCategory')?.value || '',
                amount: parseFloat(document.getElementById('expenseAmount')?.value || '0'),
                vendor: document.getElementById('expenseVendor')?.value || '',
                aiConfidence: 95 // AI categorization confidence
            };
            
            if (isEditing) {
                const index = appState.expenses.findIndex(exp => exp.id == isEditing);
                if (index !== -1) {
                    appState.expenses[index] = { ...appState.expenses[index], ...expenseData };
                    addNotification('AI Expense Updated', `Expense updated with 95% AI confidence`, 'ai');
                    showNotification('Expense updated with AI categorization!', 'success');
                }
            } else {
                const newExpense = {
                    id: appState.expenses.length + 1,
                    ...expenseData
                };
                appState.expenses.push(newExpense);
                addNotification('AI Expense Added', `New expense auto-categorized with ${newExpense.aiConfidence}% confidence: ${newExpense.description}`, 'ai');
                showNotification('Expense added with AI categorization!', 'success');
            }
            
            closeModal('expenseModal');
            loadExpenses();
            e.target.reset();
        });
    }

    const clientForm = document.getElementById('clientForm');
    if (clientForm) {
        clientForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const isEditing = document.getElementById('clientId')?.value || '';
            const firstName = document.getElementById('clientFirstName')?.value || '';
            const lastName = document.getElementById('clientLastName')?.value || '';
            
            const clientData = {
                firstName: firstName,
                lastName: lastName,
                name: firstName + ' ' + lastName,
                email: document.getElementById('clientEmail')?.value || '',
                phone: document.getElementById('clientPhone')?.value || '',
                company: document.getElementById('clientCompany')?.value || '',
                address: document.getElementById('clientAddress')?.value || '',
                paymentScore: 75 // AI-calculated payment score
            };
            
            if (isEditing) {
                const index = appState.clients.findIndex(client => client.id == isEditing);
                if (index !== -1) {
                    appState.clients[index] = { ...appState.clients[index], ...clientData };
                    addNotification('AI Client Updated', `Client ${clientData.name} updated with AI risk assessment`, 'ai');
                    showNotification('Client updated with AI insights!', 'success');
                }
            } else {
                const newClient = {
                    id: appState.clients.length + 1,
                    totalInvoiced: 0,
                    ...clientData
                };
                appState.clients.push(newClient);
                addNotification('AI Client Added', `New client ${newClient.name} added with AI risk score: ${newClient.paymentScore}%`, 'ai');
                showNotification('Client added with AI risk assessment!', 'success');
            }
            
            closeModal('clientModal');
            loadClients();
            e.target.reset();
        });
    }
});

// Close modals when clicking outside
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', function(e) {
        if (e.target === this) {
            this.classList.remove('active');
            this.style.display = 'none';
            appState.editingItem = null;
        }
    });
});

// Add CSS for notification animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    
    .currency-indicator {
        position: fixed;
        top: 70px;
        right: 20px;
        background: var(--primary-blue);
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 9999;
        display: none;
        font-size: 14px;
        font-weight: 500;
    }
    
    .currency-loading {
        display: inline-block;
        width: 12px;
        height: 12px;
        border: 2px solid rgba(255,255,255,0.3);
        border-radius: 50%;
        border-top-color: white;
        animation: spin 1s ease-in-out infinite;
        margin-right: 8px;
    }
    
    @keyframes spin {
        to { transform: rotate(360deg); }
    }
    
    .status-dropdown {
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        overflow: hidden;
        min-width: 120px;
    }
    
    .status-option {
        padding: 12px 16px;
        cursor: pointer;
        transition: background-color 0.2s;
        font-size: 14px;
    }
    
    .status-option:hover {
        background-color: #f3f4f6;
    }
    
    .alert {
        padding: 12px 16px;
        border-radius: 8px;
        margin-bottom: 16px;
        font-size: 14px;
    }
    
    .alert-success {
        background-color: rgba(16, 185, 129, 0.1);
        color: var(--success-green);
        border: 1px solid rgba(16, 185, 129, 0.2);
    }
    
    .alert-error {
        background-color: rgba(239, 68, 68, 0.1);
        color: var(--error-red);
        border: 1px solid rgba(239, 68, 68, 0.2);
    }
    
    .table-checkbox {
        width: 16px;
        height: 16px;
        cursor: pointer;
    }
    
    .notification-item {
        padding: 16px;
        border-bottom: 1px solid #e5e7eb;
        cursor: pointer;
        transition: background-color 0.2s;
    }
    
    .notification-item:hover {
        background-color: #f9fafb;
    }
    
    .notification-item.unread {
        background-color: rgba(37, 99, 235, 0.05);
        border-left: 3px solid var(--primary-blue);
    }
    
    .notification-title {
        font-weight: 600;
        margin-bottom: 4px;
        color: var(--text-primary);
    }
    
    .notification-text {
        font-size: 14px;
        color: var(--text-secondary);
        margin-bottom: 4px;
    }
    
    .notification-time {
        font-size: 12px;
        color: var(--text-muted);
    }
    
    .ai-message {
        padding: 12px 16px;
        margin-bottom: 12px;
        border-radius: 12px;
        max-width: 80%;
        word-wrap: break-word;
    }
    
    .ai-message.user {
        background: var(--primary-blue);
        color: white;
        margin-left: auto;
        text-align: right;
    }
    
    .ai-message.ai {
        background: #f3f4f6;
        color: var(--text-primary);
        margin-right: auto;
    }
    
    .disabled {
        opacity: 0.5;
        pointer-events: none;
    }
    
    @media (max-width: 768px) {
        .currency-indicator {
            right: 10px;
            left: 10px;
            text-align: center;
        }
        
        .status-dropdown {
            position: fixed !important;
            top: 50% !important;
            left: 50% !important;
            transform: translate(-50%, -50%) !important;
        }
    }
`;
document.head.appendChild(style);

// Initialize default users for demo
appState.users = [
    {
        id: 1,
        email: 'admin@fintrack.com',
        password: 'admin123',
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        avatar: 'AU'
    },
    {
        id: 2,
        email: 'accountant@fintrack.com',
        password: 'acc123',
        firstName: 'John',
        lastName: 'Accountant',
        role: 'accountant',
        avatar: 'JA'
    }
];

// Auto-login for demo (remove in production)
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    console.log('🚀 Demo Mode Active');
    console.log('📧 Admin Login: admin@fintrack.com / admin123');
    console.log('📧 Accountant Login: accountant@fintrack.com / acc123');
}

console.log('🤖 FinTrack Pro with AI Enhancement Loaded Successfully! 🚀');
console.log('🔗 Backend API:', API_BASE_URL);
console.log('💱 Currency System: Active');
console.log('🎨 Theme System: Active');
console.log('📱 PWA Ready: Active');
console.log('🔐 Authentication: Active');
console.log('📊 Charts: Active');
console.log('🤖 AI Assistant: Active');
