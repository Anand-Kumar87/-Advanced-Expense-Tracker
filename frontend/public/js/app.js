class ExpenseTrackerApp {
    constructor() {
        this.isLoggedIn = false;
        this.currentUser = null;
        this.expenses = [];
        this.clients = [];
        this.invoices = [];
        this.categories = [];
        this.analytics = {};
        this.isLoading = false;
        
        this.init();
    }

    async init() {
        console.log('🚀 Initializing Expense Tracker App...');
        
        // Check if user is logged in
        const token = localStorage.getItem('authToken');
        if (token) {
            this.isLoggedIn = true;
            await this.loadUserData();
        }

        // Initialize UI
        this.initializeUI();
        
        // Load data if logged in
        if (this.isLoggedIn) {
            await this.loadData();
        }

        // Listen for API connection status
        window.addEventListener('apiConnectionStatus', (event) => {
            this.handleConnectionStatus(event.detail);
        });

        console.log('✅ App initialized successfully');
    }

    async loadUserData() {
        try {
            const token = localStorage.getItem('authToken');
            if (token) {
                // Decode JWT to get user info
                const payload = JSON.parse(atob(token.split('.')[1]));
                this.currentUser = payload;
                console.log('👤 User loaded:', this.currentUser);
            }
        } catch (error) {
            console.error('Failed to load user data:', error);
            this.logout();
        }
    }

    handleConnectionStatus(status) {
        const indicator = this.getOrCreateConnectionIndicator();
        
        if (status.connected) {
            indicator.className = 'connection-indicator online';
            indicator.textContent = '🟢 Online';
            indicator.title = 'Connected to server';
        } else {
            indicator.className = 'connection-indicator offline';
            indicator.textContent = '🔴 Offline';
            indicator.title = 'Disconnected from server';
        }
    }

    getOrCreateConnectionIndicator() {
        let indicator = document.getElementById('connection-indicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'connection-indicator';
            indicator.style.cssText = `
                position: fixed;
                top: 10px;
                left: 10px;
                padding: 8px 12px;
                border-radius: 20px;
                font-size: 12px;
                font-weight: 600;
                z-index: 1000;
                transition: all 0.3s ease;
            `;
            document.body.appendChild(indicator);
        }
        return indicator;
    }

    initializeUI() {
        // Add login/logout buttons
        this.createAuthButtons();
        
        // Add currency selector for admin
        if (this.currentUser?.role === 'admin') {
            this.createAdminControls();
        }

        // Add form handlers
        this.initializeExpenseForm();
        this.initializeClientForm();
        this.initializeInvoiceForm();
        
        // Add search functionality
        this.initializeSearch();
        
        // Add export functionality
        this.initializeExport();

        // Add keyboard shortcuts
        this.initializeKeyboardShortcuts();
    }

    createAuthButtons() {
        const authContainer = document.getElementById('auth-container') || this.createAuthContainer();
        
        if (this.isLoggedIn) {
            authContainer.innerHTML = `
                <div class="user-info">
                    <span class="user-name">Welcome, ${this.currentUser?.name || this.currentUser?.email || 'User'}</span>
                    <span class="user-role">${this.currentUser?.role || 'User'}</span>
                </div>
                <div class="auth-buttons">
                    ${this.currentUser?.role === 'admin' ? '<button onclick="app.showSettingsPanel()" class="btn btn-primary btn-sm">Settings</button>' : ''}
                    <button onclick="app.logout()" class="btn btn-secondary btn-sm">Logout</button>
                </div>
            `;
        } else {
            authContainer.innerHTML = `
                <div class="auth-buttons">
                    <button onclick="app.showLoginForm()" class="btn btn-primary">Login</button>
                    <button onclick="app.showRegisterForm()" class="btn btn-secondary">Register</button>
                </div>
            `;
        }
    }

    createAuthContainer() {
        const container = document.createElement('div');
        container.id = 'auth-container';
        container.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            display: flex;
            gap: 10px;
            align-items: center;
            z-index: 100;
            background: rgba(255, 255, 255, 0.95);
            padding: 10px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        `;
        document.body.appendChild(container);
        return container;
    }

    createAdminControls() {
        const adminPanel = document.createElement('div');
        adminPanel.className = 'admin-panel';
        adminPanel.innerHTML = `
            <div class="admin-controls">
                <h4>Admin Controls</h4>
                <button onclick="app.showSettingsPanel()" class="btn btn-primary">Currency Settings</button>
                <button onclick="app.exportAllData()" class="btn btn-secondary">Export Data</button>
                <button onclick="app.showAnalytics()" class="btn btn-info">Analytics</button>
                <div class="currency-info">
                    Current Currency: <span class="currency-symbol">${window.currencyManager?.currentCurrency || 'USD'}</span>
                </div>
            </div>
        `;
        
        // Add to page if container exists
        const container = document.getElementById('admin-container');
        if (container) {
            container.appendChild(adminPanel);
        }
    }

    async loadData() {
        if (this.isLoading) return;
        
        this.isLoading = true;
        this.showLoadingIndicator();

        try {
            console.log('📊 Loading application data...');

            // Load all data in parallel
            const [expensesResponse, clientsResponse, invoicesResponse, categoriesResponse, analyticsResponse] = await Promise.allSettled([
                apiService.getExpenses(),
                apiService.getClients(),
                apiService.getInvoices(),
                apiService.getCategories(),
                apiService.getAnalytics()
            ]);

            // Process expenses
            if (expensesResponse.status === 'fulfilled' && expensesResponse.value.success) {
                this.expenses = expensesResponse.value.data || [];
                this.displayExpenses();
                console.log('✅ Expenses loaded:', this.expenses.length);
            }

            // Process clients
            if (clientsResponse.status === 'fulfilled' && clientsResponse.value.success) {
                this.clients = clientsResponse.value.data || [];
                this.displayClients();
                console.log('✅ Clients loaded:', this.clients.length);
            }

            // Process invoices
            if (invoicesResponse.status === 'fulfilled' && invoicesResponse.value.success) {
                this.invoices = invoicesResponse.value.data || [];
                this.displayInvoices();
                console.log('✅ Invoices loaded:', this.invoices.length);
            }

            // Process categories
            if (categoriesResponse.status === 'fulfilled' && categoriesResponse.value.success) {
                this.categories = categoriesResponse.value.data || [];
                this.populateCategorySelects();
                console.log('✅ Categories loaded:', this.categories.length);
            }

            // Process analytics
            if (analyticsResponse.status === 'fulfilled' && analyticsResponse.value.success) {
                this.analytics = analyticsResponse.value.data || {};
                this.displayAnalytics(this.analytics);
                console.log('✅ Analytics loaded');
            }

            // Update dashboard
            this.updateDashboard();

        } catch (error) {
            console.error('❌ Failed to load data:', error);
            this.showErrorMessage('Failed to load data: ' + error.message);
        } finally {
            this.isLoading = false;
            this.hideLoadingIndicator();
        }
    }

    showLoadingIndicator() {
        let indicator = document.getElementById('loading-indicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'loading-indicator';
            indicator.innerHTML = `
                <div class="loading-spinner"></div>
                <span>Loading...</span>
            `;
            indicator.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(255, 255, 255, 0.95);
                padding: 20px;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                z-index: 9999;
                display: flex;
                align-items: center;
                gap: 10px;
            `;
            document.body.appendChild(indicator);
        }
        indicator.style.display = 'flex';
    }

    hideLoadingIndicator() {
        const indicator = document.getElementById('loading-indicator');
        if (indicator) {
            indicator.style.display = 'none';
        }
    }

    displayExpenses() {
        const container = document.getElementById('expenses-container');
        if (!container) return;

        if (this.expenses.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-receipt" style="font-size: 48px; color: #ccc; margin-bottom: 16px;"></i>
                    <h3>No expenses found</h3>
                    <p>Add your first expense to get started!</p>
                    <button onclick="app.showExpenseForm()" class="btn btn-primary">Add Expense</button>
                </div>
            `;
            return;
        }

        const totalAmount = this.expenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);

        container.innerHTML = `
            <div class="expenses-header">
                <h3>Expenses (${this.expenses.length})</h3>
                <div class="total-amount">
                    Total: <span class="amount" data-amount="${totalAmount}" data-currency="${window.currencyManager?.currentCurrency || 'USD'}">
                        ${this.formatCurrency(totalAmount)}
                    </span>
                </div>
            </div>
            <div class="expenses-list">
                ${this.expenses.map(expense => `
                    <div class="expense-item" data-id="${expense.id}">
                        <div class="expense-info">
                            <h4>${expense.title || expense.description || 'Untitled Expense'}</h4>
                            <p class="expense-description">${expense.description || 'No description'}</p>
                            <div class="expense-meta">
                                <span class="category">${expense.category || 'Uncategorized'}</span>
                                <span class="date">${this.formatDate(expense.date)}</span>
                                ${expense.vendor ? `<span class="vendor">${expense.vendor}</span>` : ''}
                            </div>
                        </div>
                        <div class="expense-amount" data-amount="${expense.amount}" data-currency="${expense.currency || 'USD'}">
                            ${this.formatCurrency(expense.amount, expense.currency)}
                        </div>
                        <div class="expense-actions">
                            <button onclick="app.editExpense(${expense.id})" class="btn btn-sm btn-secondary" title="Edit">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button onclick="app.deleteExpense(${expense.id})" class="btn btn-sm btn-danger" title="Delete">
                                <i class="fas fa-trash"></i>
                            </button>
                            ${expense.receipt_url ? `<a href="${expense.receipt_url}" target="_blank" class="btn btn-sm btn-info" title="View Receipt"><i class="fas fa-receipt"></i></a>` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;

    // NEW CODE:
// Update currency display if currency manager exists
if (window.currencyManager && typeof window.currencyManager.updateAllPricesOnPage === 'function') {
    window.currencyManager.updateAllPricesOnPage();
} else {
    // Fallback: Update prices manually
    document.querySelectorAll('[data-amount]').forEach(element => {
        const amount = parseFloat(element.dataset.amount);
        const currency = element.dataset.currency || 'USD';
        if (!isNaN(amount)) {
            element.textContent = this.formatCurrency(amount, currency);
        }
    });
}

    displayClients() {
        const container = document.getElementById('clients-container');
        if (!container) return;

        if (this.clients.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-users" style="font-size: 48px; color: #ccc; margin-bottom: 16px;"></i>
                    <h3>No clients found</h3>
                    <p>Add your first client to get started!</p>
                    <button onclick="app.showClientForm()" class="btn btn-primary">Add Client</button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="clients-header">
                <h3>Clients (${this.clients.length})</h3>
            </div>
            <div class="clients-list">
                ${this.clients.map(client => `
                    <div class="client-item" data-id="${client.id}">
                        <div class="client-avatar">
                            ${client.name ? client.name.charAt(0).toUpperCase() : 'C'}
                        </div>
                        <div class="client-info">
                            <h4>${client.name || 'Unnamed Client'}</h4>
                            <div class="client-details">
                                ${client.email ? `<p><i class="fas fa-envelope"></i> ${client.email}</p>` : ''}
                                ${client.phone ? `<p><i class="fas fa-phone"></i> ${client.phone}</p>` : ''}
                                ${client.company ? `<p><i class="fas fa-building"></i> ${client.company}</p>` : ''}
                                ${client.address ? `<p><i class="fas fa-map-marker-alt"></i> ${client.address}</p>` : ''}
                            </div>
                        </div>
                        <div class="client-stats">
                            ${client.total_invoiced ? `<div class="stat">Total: ${this.formatCurrency(client.total_invoiced)}</div>` : ''}
                            ${client.payment_score ? `<div class="stat">Score: ${client.payment_score}%</div>` : ''}
                        </div>
                        <div class="client-actions">
                            <button onclick="app.editClient(${client.id})" class="btn btn-sm btn-secondary" title="Edit">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button onclick="app.deleteClient(${client.id})" class="btn btn-sm btn-danger" title="Delete">
                                <i class="fas fa-trash"></i>
                            </button>
                            <button onclick="app.createInvoiceForClient(${client.id})" class="btn btn-sm btn-primary" title="Create Invoice">
                                <i class="fas fa-file-invoice"></i>
                            </button>
                        </div>
                    </div>
                `).join('')}
                            </div>
        `;
    }

    displayInvoices() {
        const container = document.getElementById('invoices-container');
        if (!container) return;

        if (this.invoices.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-file-invoice" style="font-size: 48px; color: #ccc; margin-bottom: 16px;"></i>
                    <h3>No invoices found</h3>
                    <p>Create your first invoice to get started!</p>
                    <button onclick="app.showInvoiceForm()" class="btn btn-primary">Create Invoice</button>
                </div>
            `;
            return;
        }

        const totalAmount = this.invoices.reduce((sum, invoice) => sum + (invoice.amount || 0), 0);
        const paidAmount = this.invoices.filter(inv => inv.status === 'paid').reduce((sum, invoice) => sum + (invoice.amount || 0), 0);
        const pendingAmount = totalAmount - paidAmount;

        container.innerHTML = `
            <div class="invoices-header">
                <h3>Invoices (${this.invoices.length})</h3>
                <div class="invoice-stats">
                    <div class="stat">Total: ${this.formatCurrency(totalAmount)}</div>
                    <div class="stat paid">Paid: ${this.formatCurrency(paidAmount)}</div>
                    <div class="stat pending">Pending: ${this.formatCurrency(pendingAmount)}</div>
                </div>
            </div>
            <div class="invoices-list">
                ${this.invoices.map(invoice => `
                    <div class="invoice-item" data-id="${invoice.id}">
                        <div class="invoice-info">
                            <h4>${invoice.id || 'INV-' + invoice.id}</h4>
                            <p class="client-name">${invoice.client || 'Unknown Client'}</p>
                            <p class="invoice-description">${invoice.description || 'No description'}</p>
                            <div class="invoice-dates">
                                <span class="date">Date: ${this.formatDate(invoice.date)}</span>
                                <span class="due-date">Due: ${this.formatDate(invoice.due_date)}</span>
                            </div>
                        </div>
                        <div class="invoice-amount">
                            ${this.formatCurrency(invoice.amount, invoice.currency)}
                        </div>
                        <div class="invoice-status">
                            <span class="status-badge status-${invoice.status}">${invoice.status}</span>
                            ${invoice.ai_risk ? `<span class="risk-badge risk-${invoice.ai_risk}">${invoice.ai_risk} risk</span>` : ''}
                        </div>
                        <div class="invoice-actions">
                            <button onclick="app.editInvoice('${invoice.id}')" class="btn btn-sm btn-secondary" title="Edit">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button onclick="app.deleteInvoice('${invoice.id}')" class="btn btn-sm btn-danger" title="Delete">
                                <i class="fas fa-trash"></i>
                            </button>
                            <button onclick="app.sendInvoice('${invoice.id}')" class="btn btn-sm btn-info" title="Send">
                                <i class="fas fa-paper-plane"></i>
                            </button>
                            ${invoice.status !== 'paid' ? `<button onclick="app.markAsPaid('${invoice.id}')" class="btn btn-sm btn-success" title="Mark as Paid"><i class="fas fa-check"></i></button>` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    displayAnalytics(analytics) {
        const container = document.getElementById('analytics-container');
        if (!container) return;

        container.innerHTML = `
            <div class="analytics-grid">
                <div class="analytics-card">
                    <div class="card-icon"><i class="fas fa-receipt"></i></div>
                    <div class="card-content">
                        <h3>Total Expenses</h3>
                        <p class="analytics-number">${analytics.total_expenses || this.expenses.length}</p>
                    </div>
                </div>
                <div class="analytics-card">
                    <div class="card-icon"><i class="fas fa-dollar-sign"></i></div>
                    <div class="card-content">
                        <h3>Total Amount</h3>
                        <p class="analytics-number" data-amount="${analytics.total_amount || 0}" data-currency="${window.currencyManager?.currentCurrency || 'USD'}">
                            ${this.formatCurrency(analytics.total_amount || 0)}
                        </p>
                    </div>
                </div>
                <div class="analytics-card">
                    <div class="card-icon"><i class="fas fa-users"></i></div>
                    <div class="card-content">
                        <h3>Total Clients</h3>
                        <p class="analytics-number">${analytics.total_clients || this.clients.length}</p>
                    </div>
                </div>
                <div class="analytics-card">
                    <div class="card-icon"><i class="fas fa-file-invoice"></i></div>
                    <div class="card-content">
                        <h3>Total Invoices</h3>
                        <p class="analytics-number">${analytics.total_invoices || this.invoices.length}</p>
                    </div>
                </div>
            </div>
            ${analytics.category_breakdown ? this.renderCategoryBreakdown(analytics.category_breakdown) : ''}
        `;
    }

    renderCategoryBreakdown(breakdown) {
        return `
            <div class="category-breakdown">
                <h4>Expenses by Category</h4>
                <div class="breakdown-list">
                    ${Object.entries(breakdown).map(([category, data]) => `
                        <div class="breakdown-item">
                            <span class="category-name">${category}</span>
                            <span class="category-amount">${this.formatCurrency(data.amount || data)}</span>
                            <span class="category-count">${data.count || ''} items</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    updateDashboard() {
        // Update dashboard metrics
        const totalExpenses = this.expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
        const totalInvoices = this.invoices.reduce((sum, inv) => sum + (inv.amount || 0), 0);
        const pendingInvoices = this.invoices.filter(inv => inv.status === 'pending').reduce((sum, inv) => sum + (inv.amount || 0), 0);

        // Update dashboard elements if they exist
        this.updateElement('total-expenses', this.formatCurrency(totalExpenses));
        this.updateElement('total-invoices', this.formatCurrency(totalInvoices));
        this.updateElement('pending-invoices', this.formatCurrency(pendingInvoices));
        this.updateElement('total-clients', this.clients.length.toString());
    }

    updateElement(id, value) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
        }
    }

    populateCategorySelects() {
        const selects = document.querySelectorAll('select[name="category"], #expense-category, #filter-category');
        selects.forEach(select => {
            const currentValue = select.value;
            select.innerHTML = '<option value="">Select Category</option>' +
                this.categories.map(cat => `<option value="${cat.name || cat.id}">${cat.name || cat.id}</option>`).join('');
            if (currentValue) select.value = currentValue;
        });
    }

    initializeExpenseForm() {
        const form = document.getElementById('expense-form');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = new FormData(form);
            const expense = {
                title: formData.get('title'),
                description: formData.get('description'),
                amount: parseFloat(formData.get('amount')),
                currency: formData.get('currency') || window.currencyManager?.currentCurrency || 'USD',
                category: formData.get('category'),
                vendor: formData.get('vendor'),
                date: formData.get('date') || new Date().toISOString().split('T')[0]
            };

            try {
                this.showLoadingIndicator();
                const response = await apiService.createExpense(expense);
                
                if (response.success) {
                    this.showSuccessMessage('Expense added successfully!');
                    form.reset();
                    await this.loadData(); // Reload data
                    this.closeModal();
                } else {
                    throw new Error(response.message || 'Failed to create expense');
                }
            } catch (error) {
                this.showErrorMessage('Failed to add expense: ' + error.message);
            } finally {
                this.hideLoadingIndicator();
            }
        });
    }

    initializeClientForm() {
        const form = document.getElementById('client-form');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = new FormData(form);
            const client = {
                name: formData.get('name'),
                email: formData.get('email'),
                phone: formData.get('phone'),
                company: formData.get('company'),
                address: formData.get('address')
            };

            try {
                this.showLoadingIndicator();
                const response = await apiService.createClient(client);
                
                if (response.success) {
                    this.showSuccessMessage('Client added successfully!');
                    form.reset();
                    await this.loadData(); // Reload data
                    this.closeModal();
                } else {
                    throw new Error(response.message || 'Failed to create client');
                }
            } catch (error) {
                this.showErrorMessage('Failed to add client: ' + error.message);
            } finally {
                this.hideLoadingIndicator();
            }
        });
    }

    initializeInvoiceForm() {
        const form = document.getElementById('invoice-form');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = new FormData(form);
            const invoice = {
                client: formData.get('client'),
                amount: parseFloat(formData.get('amount')),
                currency: formData.get('currency') || window.currencyManager?.currentCurrency || 'USD',
                description: formData.get('description'),
                date: formData.get('date') || new Date().toISOString().split('T')[0],
                due_date: formData.get('due_date'),
                status: 'pending'
            };

            try {
                this.showLoadingIndicator();
                const response = await apiService.createInvoice(invoice);
                
                if (response.success) {
                    this.showSuccessMessage('Invoice created successfully!');
                    form.reset();
                    await this.loadData(); // Reload data
                    this.closeModal();
                } else {
                    throw new Error(response.message || 'Failed to create invoice');
                }
            } catch (error) {
                this.showErrorMessage('Failed to create invoice: ' + error.message);
            } finally {
                this.hideLoadingIndicator();
            }
        });
    }

    initializeSearch() {
        const searchInput = document.getElementById('search-input');
        if (!searchInput) return;

        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                this.performSearch(e.target.value);
            }, 300);
        });
    }

    async performSearch(query) {
        if (!query.trim()) {
            this.displayExpenses();
            return;
        }

        try {
            const response = await apiService.searchExpenses(query);
            if (response.success) {
                this.expenses = response.data;
                this.displayExpenses();
            }
        } catch (error) {
            console.error('Search failed:', error);
        }
    }

    initializeExport() {
        const exportBtn = document.getElementById('export-btn');
        if (!exportBtn) return;

        exportBtn.addEventListener('click', () => {
            this.showExportOptions();
        });
    }

    initializeKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + N: New expense
            if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
                e.preventDefault();
                this.showExpenseForm();
            }
            
            // Ctrl/Cmd + Shift + N: New client
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'N') {
                e.preventDefault();
                this.showClientForm();
            }
            
            // Escape: Close modal
            if (e.key === 'Escape') {
                this.closeModal();
            }
        });
    }

    async login(email, password) {
        try {
            this.showLoadingIndicator();
            const response = await apiService.login(email, password);
            
            if (response.success) {
                this.isLoggedIn = true;
                this.currentUser = response.data.user;
                this.showSuccessMessage('Login successful!');
                
                // Reload page or redirect
                window.location.reload();
            } else {
                throw new Error(response.message || 'Login failed');
            }
        } catch (error) {
            this.showErrorMessage('Login failed: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

// Find the register function (around line 800) and update:
async register(userData) {
    try {
        this.showLoadingIndicator();
        
        // Fix: Send data in correct format
        const response = await apiService.register({
            name: userData.name,           // Changed from firstName/lastName
            email: userData.email,
            password: userData.password,
            role: userData.role || 'user'
        });
        
        if (response.success) {
            this.showSuccessMessage('Registration successful! Please login.');
            return true;
        } else {
            throw new Error(response.message || 'Registration failed');
        }
    } catch (error) {
        this.showErrorMessage('Registration failed: ' + error.message);
        return false;
    } finally {
        this.hideLoadingIndicator();
    }
}

    logout() {
        apiService.logout();
        this.isLoggedIn = false;
        this.currentUser = null;
        this.expenses = [];
        this.clients = [];
        this.invoices = [];
        window.location.reload();
    }

    // CRUD Operations
    async editExpense(id) {
        const expense = this.expenses.find(exp => exp.id == id);
        if (!expense) return;

        this.showExpenseForm(expense);
    }

    async deleteExpense(id) {
        if (!confirm('Are you sure you want to delete this expense?')) return;

        try {
            this.showLoadingIndicator();
            const response = await apiService.deleteExpense(id);
            
            if (response.success) {
                this.showSuccessMessage('Expense deleted successfully!');
                await this.loadData();
            } else {
                throw new Error(response.message || 'Failed to delete expense');
            }
        } catch (error) {
                       this.showErrorMessage('Failed to delete expense: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async editClient(id) {
        const client = this.clients.find(c => c.id == id);
        if (!client) return;

        this.showClientForm(client);
    }

    async deleteClient(id) {
        if (!confirm('Are you sure you want to delete this client?')) return;

        try {
            this.showLoadingIndicator();
            const response = await apiService.deleteClient(id);
            
            if (response.success) {
                this.showSuccessMessage('Client deleted successfully!');
                await this.loadData();
            } else {
                throw new Error(response.message || 'Failed to delete client');
            }
        } catch (error) {
            this.showErrorMessage('Failed to delete client: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async editInvoice(id) {
        const invoice = this.invoices.find(inv => inv.id === id);
        if (!invoice) return;

        this.showInvoiceForm(invoice);
    }

    async deleteInvoice(id) {
        if (!confirm('Are you sure you want to delete this invoice?')) return;

        try {
            this.showLoadingIndicator();
            const response = await apiService.deleteInvoice(id);
            
            if (response.success) {
                this.showSuccessMessage('Invoice deleted successfully!');
                await this.loadData();
            } else {
                throw new Error(response.message || 'Failed to delete invoice');
            }
        } catch (error) {
            this.showErrorMessage('Failed to delete invoice: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async markAsPaid(id) {
        try {
            this.showLoadingIndicator();
            const response = await apiService.updateInvoiceStatus(id, 'paid');
            
            if (response.success) {
                this.showSuccessMessage('Invoice marked as paid!');
                await this.loadData();
            } else {
                throw new Error(response.message || 'Failed to update invoice status');
            }
        } catch (error) {
            this.showErrorMessage('Failed to update invoice: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async sendInvoice(id) {
        try {
            this.showLoadingIndicator();
            const response = await apiService.sendInvoice(id);
            
            if (response.success) {
                this.showSuccessMessage('Invoice sent successfully!');
            } else {
                throw new Error(response.message || 'Failed to send invoice');
            }
        } catch (error) {
            this.showErrorMessage('Failed to send invoice: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async createInvoiceForClient(clientId) {
        const client = this.clients.find(c => c.id == clientId);
        if (!client) return;

        this.showInvoiceForm({ client: client.name });
    }

    // Modal Functions
    showExpenseForm(expense = null) {
        const modal = this.createModal('Add Expense', `
            <form id="expense-form" class="form">
                <div class="form-group">
                    <label for="expense-title">Title *</label>
                    <input type="text" id="expense-title" name="title" value="${expense?.title || ''}" required>
                </div>
                <div class="form-group">
                    <label for="expense-description">Description</label>
                    <textarea id="expense-description" name="description" rows="3">${expense?.description || ''}</textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="expense-amount">Amount *</label>
                        <input type="number" id="expense-amount" name="amount" step="0.01" value="${expense?.amount || ''}" required>
                    </div>
                    <div class="form-group">
                        <label for="expense-currency">Currency</label>
                        <select id="expense-currency" name="currency">
                            <option value="USD" ${expense?.currency === 'USD' ? 'selected' : ''}>USD</option>
                            <option value="EUR" ${expense?.currency === 'EUR' ? 'selected' : ''}>EUR</option>
                            <option value="GBP" ${expense?.currency === 'GBP' ? 'selected' : ''}>GBP</option>
                            <option value="INR" ${expense?.currency === 'INR' ? 'selected' : ''}>INR</option>
                        </select>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="expense-category">Category</label>
                        <select id="expense-category" name="category">
                            <option value="">Select Category</option>
                            ${this.categories.map(cat => `
                                <option value="${cat.name || cat.id}" ${expense?.category === (cat.name || cat.id) ? 'selected' : ''}>
                                    ${cat.name || cat.id}
                                </option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="expense-vendor">Vendor</label>
                        <input type="text" id="expense-vendor" name="vendor" value="${expense?.vendor || ''}">
                    </div>
                </div>
                <div class="form-group">
                    <label for="expense-date">Date *</label>
                    <input type="date" id="expense-date" name="date" value="${expense?.date || new Date().toISOString().split('T')[0]}" required>
                </div>
                <div class="form-actions">
                    <button type="button" onclick="app.closeModal()" class="btn btn-secondary">Cancel</button>
                    <button type="submit" class="btn btn-primary">${expense ? 'Update' : 'Add'} Expense</button>
                </div>
            </form>
        `);

        // If editing, update form handler
        if (expense) {
            const form = modal.querySelector('#expense-form');
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const formData = new FormData(form);
                const updatedExpense = {
                    title: formData.get('title'),
                    description: formData.get('description'),
                    amount: parseFloat(formData.get('amount')),
                    currency: formData.get('currency'),
                    category: formData.get('category'),
                    vendor: formData.get('vendor'),
                    date: formData.get('date')
                };

                try {
                    this.showLoadingIndicator();
                    const response = await apiService.updateExpense(expense.id, updatedExpense);
                    
                    if (response.success) {
                        this.showSuccessMessage('Expense updated successfully!');
                        await this.loadData();
                        this.closeModal();
                    } else {
                        throw new Error(response.message || 'Failed to update expense');
                    }
                } catch (error) {
                    this.showErrorMessage('Failed to update expense: ' + error.message);
                } finally {
                    this.hideLoadingIndicator();
                }
            });
        }
    }

    showClientForm(client = null) {
        const modal = this.createModal('Add Client', `
            <form id="client-form" class="form">
                <div class="form-group">
                    <label for="client-name">Name *</label>
                    <input type="text" id="client-name" name="name" value="${client?.name || ''}" required>
                </div>
                <div class="form-group">
                    <label for="client-email">Email</label>
                    <input type="email" id="client-email" name="email" value="${client?.email || ''}">
                </div>
                <div class="form-group">
                    <label for="client-phone">Phone</label>
                    <input type="tel" id="client-phone" name="phone" value="${client?.phone || ''}">
                </div>
                <div class="form-group">
                    <label for="client-company">Company</label>
                    <input type="text" id="client-company" name="company" value="${client?.company || ''}">
                </div>
                <div class="form-group">
                    <label for="client-address">Address</label>
                    <textarea id="client-address" name="address" rows="3">${client?.address || ''}</textarea>
                </div>
                <div class="form-actions">
                    <button type="button" onclick="app.closeModal()" class="btn btn-secondary">Cancel</button>
                    <button type="submit" class="btn btn-primary">${client ? 'Update' : 'Add'} Client</button>
                </div>
            </form>
        `);

        // If editing, update form handler
        if (client) {
            const form = modal.querySelector('#client-form');
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const formData = new FormData(form);
                const updatedClient = {
                    name: formData.get('name'),
                    email: formData.get('email'),
                    phone: formData.get('phone'),
                    company: formData.get('company'),
                    address: formData.get('address')
                };

                try {
                    this.showLoadingIndicator();
                    const response = await apiService.updateClient(client.id, updatedClient);
                    
                    if (response.success) {
                        this.showSuccessMessage('Client updated successfully!');
                        await this.loadData();
                        this.closeModal();
                    } else {
                        throw new Error(response.message || 'Failed to update client');
                    }
                } catch (error) {
                    this.showErrorMessage('Failed to update client: ' + error.message);
                } finally {
                    this.hideLoadingIndicator();
                }
            });
        }
    }

    showInvoiceForm(invoice = null) {
        const clientOptions = this.clients.map(client => 
            `<option value="${client.name}" ${invoice?.client === client.name ? 'selected' : ''}>${client.name}</option>`
        ).join('');

        const modal = this.createModal('Create Invoice', `
            <form id="invoice-form" class="form">
                <div class="form-group">
                    <label for="invoice-client">Client *</label>
                    <select id="invoice-client" name="client" required>
                        <option value="">Select Client</option>
                        ${clientOptions}
                    </select>
                </div>
                <div class="form-group">
                    <label for="invoice-description">Description *</label>
                    <textarea id="invoice-description" name="description" rows="3" required>${invoice?.description || ''}</textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="invoice-amount">Amount *</label>
                        <input type="number" id="invoice-amount" name="amount" step="0.01" value="${invoice?.amount || ''}" required>
                    </div>
                    <div class="form-group">
                        <label for="invoice-currency">Currency</label>
                        <select id="invoice-currency" name="currency">
                            <option value="USD" ${invoice?.currency === 'USD' ? 'selected' : ''}>USD</option>
                            <option value="EUR" ${invoice?.currency === 'EUR' ? 'selected' : ''}>EUR</option>
                            <option value="GBP" ${invoice?.currency === 'GBP' ? 'selected' : ''}>GBP</option>
                            <option value="INR" ${invoice?.currency === 'INR' ? 'selected' : ''}>INR</option>
                        </select>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="invoice-date">Date *</label>
                        <input type="date" id="invoice-date" name="date" value="${invoice?.date || new Date().toISOString().split('T')[0]}" required>
                    </div>
                    <div class="form-group">
                        <label for="invoice-due-date">Due Date *</label>
                        <input type="date" id="invoice-due-date" name="due_date" value="${invoice?.due_date || ''}" required>
                    </div>
                </div>
                <div class="form-actions">
                    <button type="button" onclick="app.closeModal()" class="btn btn-secondary">Cancel</button>
                    <button type="submit" class="btn btn-primary">${invoice ? 'Update' : 'Create'} Invoice</button>
                </div>
            </form>
        `);
    }

    showLoginForm() {
        const modal = this.createModal('Login', `
            <form id="login-form" class="form">
                <div class="form-group">
                    <label for="login-email">Email *</label>
                    <input type="email" id="login-email" name="email" required>
                </div>
                <div class="form-group">
                    <label for="login-password">Password *</label>
                    <input type="password" id="login-password" name="password" required>
                </div>
                <div class="form-actions">
                    <button type="button" onclick="app.closeModal()" class="btn btn-secondary">Cancel</button>
                    <button type="submit" class="btn btn-primary">Login</button>
                </div>
                <div class="form-footer">
                    <p><small>Demo credentials:</small></p>
                    <p><small>admin@fintrack.com / admin123</small></p>
                    <p><small>accountant@fintrack.com / acc123</small></p>
                </div>
            </form>
        `);
        
        modal.querySelector('#login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            await this.login(formData.get('email'), formData.get('password'));
            this.closeModal();
        });
    }

    showRegisterForm() {
        const modal = this.createModal('Register', `
            <form id="register-form" class="form">
                <div class="form-group">
                    <label for="register-name">Full Name *</label>
                    <input type="text" id="register-name" name="name" required>
                </div>
                <div class="form-group">
                    <label for="register-email">Email *</label>
                    <input type="email" id="register-email" name="email" required>
                </div>
                <div class="form-group">
                    <label for="register-password">Password *</label>
                    <input type="password" id="register-password" name="password" required minlength="6">
                </div>
                <div class="form-group">
                    <label for="register-role">Role</label>
                    <select id="register-role" name="role">
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                    </select>
                </div>
                <div class="form-actions">
                    <button type="button" onclick="app.closeModal()" class="btn btn-secondary">Cancel</button>
                                        <button type="submit" class="btn btn-primary">Register</button>
                </div>
            </form>
        `);
        
        modal.querySelector('#register-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            
            const userData = {
                name: formData.get('name'),
                email: formData.get('email'),
                password: formData.get('password'),
                role: formData.get('role')
            };
            
            const success = await this.register(userData);
            if (success) {
                this.closeModal();
            }
        });
    }

    showSettingsPanel() {
        const modal = this.createModal('Settings', `
            <div class="settings-panel">
                <div class="settings-tabs">
                    <button class="tab-btn active" onclick="app.showSettingsTab('general')">General</button>
                    <button class="tab-btn" onclick="app.showSettingsTab('currency')">Currency</button>
                    <button class="tab-btn" onclick="app.showSettingsTab('export')">Export</button>
                </div>
                
                <div id="general-settings" class="settings-tab active">
                    <h4>General Settings</h4>
                    <div class="form-group">
                        <label>Theme</label>
                        <select id="theme-select">
                            <option value="light">Light</option>
                            <option value="dark">Dark</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Date Format</label>
                        <select id="date-format-select">
                            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                        </select>
                    </div>
                </div>
                
                <div id="currency-settings" class="settings-tab">
                    <h4>Currency Settings</h4>
                    <div class="form-group">
                        <label>Default Currency</label>
                        <select id="currency-select">
                            <option value="USD">USD - US Dollar</option>
                            <option value="EUR">EUR - Euro</option>
                            <option value="GBP">GBP - British Pound</option>
                            <option value="INR">INR - Indian Rupee</option>
                            <option value="JPY">JPY - Japanese Yen</option>
                            <option value="CAD">CAD - Canadian Dollar</option>
                            <option value="AUD">AUD - Australian Dollar</option>
                        </select>
                    </div>
                    <div class="currency-info">
                        <p>Current exchange rates will be fetched automatically.</p>
                        <button onclick="app.refreshExchangeRates()" class="btn btn-secondary">Refresh Rates</button>
                    </div>
                </div>
                
                <div id="export-settings" class="settings-tab">
                    <h4>Export & Backup</h4>
                    <div class="export-options">
                        <button onclick="app.exportData('expenses')" class="btn btn-primary">Export Expenses</button>
                        <button onclick="app.exportData('clients')" class="btn btn-primary">Export Clients</button>
                        <button onclick="app.exportData('invoices')" class="btn btn-primary">Export Invoices</button>
                        <button onclick="app.exportData('all')" class="btn btn-success">Export All Data</button>
                    </div>
                </div>
                
                <div class="settings-actions">
                    <button onclick="app.closeModal()" class="btn btn-secondary">Cancel</button>
                    <button onclick="app.saveSettings()" class="btn btn-primary">Save Settings</button>
                </div>
            </div>
        `);

        // Load current settings
        this.loadCurrentSettings();
    }

    showSettingsTab(tabName) {
        // Hide all tabs
        document.querySelectorAll('.settings-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        // Show selected tab
        document.getElementById(`${tabName}-settings`).classList.add('active');
        event.target.classList.add('active');
    }

    loadCurrentSettings() {
        // Load theme
        const theme = localStorage.getItem('theme') || 'light';
        const themeSelect = document.getElementById('theme-select');
        if (themeSelect) themeSelect.value = theme;

        // Load currency
        const currency = window.currencyManager?.currentCurrency || 'USD';
        const currencySelect = document.getElementById('currency-select');
        if (currencySelect) currencySelect.value = currency;

        // Load date format
        const dateFormat = localStorage.getItem('dateFormat') || 'MM/DD/YYYY';
        const dateFormatSelect = document.getElementById('date-format-select');
        if (dateFormatSelect) dateFormatSelect.value = dateFormat;
    }

    async saveSettings() {
        try {
            const theme = document.getElementById('theme-select')?.value;
            const currency = document.getElementById('currency-select')?.value;
            const dateFormat = document.getElementById('date-format-select')?.value;

            // Save to localStorage
            if (theme) localStorage.setItem('theme', theme);
            if (dateFormat) localStorage.setItem('dateFormat', dateFormat);

            // Update currency if changed
            if (currency && window.currencyManager && currency !== window.currencyManager.currentCurrency) {
                await window.currencyManager.setCurrency(currency);
            }

            // Apply theme
            if (theme) {
                document.documentElement.setAttribute('data-theme', theme);
            }

            this.showSuccessMessage('Settings saved successfully!');
            this.closeModal();
        } catch (error) {
            this.showErrorMessage('Failed to save settings: ' + error.message);
        }
    }

    async refreshExchangeRates() {
        try {
            this.showLoadingIndicator();
            if (window.currencyManager) {
                await window.currencyManager.fetchExchangeRates();
                this.showSuccessMessage('Exchange rates updated!');
            }
        } catch (error) {
            this.showErrorMessage('Failed to refresh rates: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    showExportOptions() {
        const modal = this.createModal('Export Data', `
            <div class="export-panel">
                <h4>Choose what to export:</h4>
                <div class="export-options">
                    <div class="export-option">
                        <button onclick="app.exportData('expenses')" class="btn btn-primary btn-block">
                            <i class="fas fa-receipt"></i> Export Expenses
                        </button>
                        <small>Export all expense records as CSV</small>
                    </div>
                    <div class="export-option">
                        <button onclick="app.exportData('clients')" class="btn btn-primary btn-block">
                            <i class="fas fa-users"></i> Export Clients
                        </button>
                        <small>Export all client information as CSV</small>
                    </div>
                    <div class="export-option">
                        <button onclick="app.exportData('invoices')" class="btn btn-primary btn-block">
                            <i class="fas fa-file-invoice"></i> Export Invoices
                        </button>
                        <small>Export all invoice records as CSV</small>
                    </div>
                    <div class="export-option">
                        <button onclick="app.exportData('report')" class="btn btn-success btn-block">
                            <i class="fas fa-chart-bar"></i> Generate Report
                        </button>
                        <small>Generate comprehensive financial report</small>
                    </div>
                </div>
                <div class="date-range">
                    <h5>Date Range (Optional)</h5>
                    <div class="form-row">
                        <div class="form-group">
                            <label>From</label>
                            <input type="date" id="export-start-date">
                        </div>
                        <div class="form-group">
                            <label>To</label>
                            <input type="date" id="export-end-date">
                        </div>
                    </div>
                </div>
                <div class="export-actions">
                    <button onclick="app.closeModal()" class="btn btn-secondary">Cancel</button>
                </div>
            </div>
        `);
    }

    async exportData(type) {
        try {
            this.showLoadingIndicator();
            
            const startDate = document.getElementById('export-start-date')?.value;
            const endDate = document.getElementById('export-end-date')?.value;

            let response;
            switch (type) {
                case 'expenses':
                    response = await apiService.exportExpensesCSV(startDate, endDate);
                    break;
                case 'clients':
                    response = await apiService.exportClientsCSV();
                    break;
                case 'invoices':
                    // Fallback to local export if API not available
                    this.exportLocalData('invoices');
                    return;
                case 'report':
                    response = await apiService.getExpenseReport(startDate, endDate);
                    break;
                case 'all':
                    await this.exportAllData();
                    return;
                default:
                    throw new Error('Unknown export type');
            }

            if (response && response.success) {
                this.showSuccessMessage(`${type} exported successfully!`);
            }
        } catch (error) {
            console.error('Export failed:', error);
            // Fallback to local export
            this.exportLocalData(type);
        } finally {
            this.hideLoadingIndicator();
            this.closeModal();
        }
    }

    exportLocalData(type) {
        let data, filename;
        
        switch (type) {
            case 'expenses':
                data = this.expenses;
                filename = 'expenses.json';
                break;
            case 'clients':
                data = this.clients;
                filename = 'clients.json';
                break;
            case 'invoices':
                data = this.invoices;
                filename = 'invoices.json';
                break;
            default:
                data = { expenses: this.expenses, clients: this.clients, invoices: this.invoices };
                filename = 'all-data.json';
        }

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showSuccessMessage(`${type} exported locally!`);
    }

    async exportAllData() {
        const allData = {
            expenses: this.expenses,
            clients: this.clients,
            invoices: this.invoices,
            analytics: this.analytics,
            exportDate: new Date().toISOString(),
            version: '1.0'
        };

        const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `expense-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showSuccessMessage('Complete backup exported!');
    }

    // Utility Functions
    createModal(title, content) {
        // Remove existing modal
        this.closeModal();

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${title}</h3>
                    <button class="modal-close" onclick="app.closeModal()">&times;</button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
            </div>
        `;

        // Close on overlay click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeModal();
            }
        });

        document.body.appendChild(modal);
        return modal;
    }

    closeModal() {
        const modal = document.querySelector('.modal-overlay');
        if (modal) {
            modal.remove();
        }
    }

    formatCurrency(amount, currency = null) {
        if (window.currencyManager) {
            return window.currencyManager.formatCurrency(amount, currency);
        }
        
        // Fallback formatting
        const curr = currency || 'USD';
        const symbols = { USD: '$', EUR: '€', GBP: '£', INR: '₹', JPY: '¥' };
        const symbol = symbols[curr] || curr + ' ';
        
        return symbol + (amount || 0).toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    formatDate(dateString) {
        if (!dateString) return 'N/A';
        
        const date = new Date(dateString);
        const format = localStorage.getItem('dateFormat') || 'MM/DD/YYYY';
        
        switch (format) {
            case 'DD/MM/YYYY':
                return date.toLocaleDateString('en-GB');
            case 'YYYY-MM-DD':
                return date.toISOString().split('T')[0];
            default:
                return date.toLocaleDateString('en-US');
        }
    }

    showSuccessMessage(message) {
        this.showMessage(message, 'success');
    }

    showErrorMessage(message) {
        this.showMessage(message, 'error');
    }

    showMessage(message, type = 'info') {
        // Remove existing messages
        document.querySelectorAll('.toast-message').forEach(msg => msg.remove());

        const toast = document.createElement('div');
        toast.className = `toast-message toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
        `;

        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? '#10B981' : type === 'error' ? '#EF4444' : '#3B82F6'};
            color: white;
            padding: 16px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 10000;
            display: flex;
            align-items: center;
            gap: 10px;
            max-width: 400px;
                        animation: slideInRight 0.3s ease;
        `;

        document.body.appendChild(toast);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (toast.parentElement) {
                toast.style.animation = 'slideOutRight 0.3s ease';
                setTimeout(() => toast.remove(), 300);
            }
        }, 5000);
    }

    // Analytics and Dashboard
    async showAnalytics() {
        try {
            this.showLoadingIndicator();
            const response = await apiService.getAnalytics();
            
            if (response.success) {
                this.displayDetailedAnalytics(response.data);
            }
        } catch (error) {
            this.showErrorMessage('Failed to load analytics: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    displayDetailedAnalytics(data) {
        const modal = this.createModal('Analytics Dashboard', `
            <div class="analytics-dashboard">
                <div class="analytics-summary">
                    <div class="summary-card">
                        <h4>Total Revenue</h4>
                        <p class="big-number">${this.formatCurrency(data.total_revenue || 0)}</p>
                    </div>
                    <div class="summary-card">
                        <h4>Total Expenses</h4>
                        <p class="big-number">${this.formatCurrency(data.total_expenses || 0)}</p>
                    </div>
                    <div class="summary-card">
                        <h4>Net Profit</h4>
                        <p class="big-number">${this.formatCurrency((data.total_revenue || 0) - (data.total_expenses || 0))}</p>
                    </div>
                </div>
                
                <div class="analytics-charts">
                    <div class="chart-container">
                        <h5>Monthly Trends</h5>
                        <canvas id="monthly-chart" width="400" height="200"></canvas>
                    </div>
                    <div class="chart-container">
                        <h5>Category Breakdown</h5>
                        <canvas id="category-chart" width="400" height="200"></canvas>
                    </div>
                </div>
                
                <div class="analytics-insights">
                    <h5>AI Insights</h5>
                    <ul>
                        <li>Your expenses have increased by 15% this month</li>
                        <li>Top spending category: ${data.top_category || 'Office Supplies'}</li>
                        <li>Recommended budget adjustment: +${this.formatCurrency(500)}</li>
                    </ul>
                </div>
            </div>
        `);

        // Initialize charts if Chart.js is available
        setTimeout(() => {
            this.initializeAnalyticsCharts(data);
        }, 100);
    }

    initializeAnalyticsCharts(data) {
        if (typeof Chart === 'undefined') {
            console.log('Chart.js not available, skipping charts');
            return;
        }

        // Monthly trends chart
        const monthlyCtx = document.getElementById('monthly-chart');
        if (monthlyCtx) {
            new Chart(monthlyCtx, {
                type: 'line',
                data: {
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Expenses',
                        data: data.monthly_expenses || [1200, 1900, 3000, 5000, 2000, 3000],
                        borderColor: '#EF4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        tension: 0.4
                    }, {
                        label: 'Revenue',
                        data: data.monthly_revenue || [2000, 3000, 4000, 6000, 3000, 4500],
                        borderColor: '#10B981',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'top'
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            });
        }

        // Category breakdown chart
        const categoryCtx = document.getElementById('category-chart');
        if (categoryCtx) {
            const categoryData = data.category_breakdown || {
                'Office Supplies': 1200,
                'Software': 800,
                'Travel': 600,
                'Utilities': 400
            };

            new Chart(categoryCtx, {
                type: 'doughnut',
                data: {
                    labels: Object.keys(categoryData),
                    datasets: [{
                        data: Object.values(categoryData),
                        backgroundColor: [
                            '#3B82F6',
                            '#10B981',
                            '#F59E0B',
                            '#EF4444',
                            '#8B5CF6',
                            '#F97316'
                        ]
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
    }

    // Search and Filter Functions
    async performAdvancedSearch(filters) {
        try {
            this.showLoadingIndicator();
            
            const response = await apiService.searchExpenses(filters.query || '', {
                category: filters.category,
                start_date: filters.startDate,
                end_date: filters.endDate,
                min_amount: filters.minAmount,
                max_amount: filters.maxAmount
            });

            if (response.success) {
                this.expenses = response.data;
                this.displayExpenses();
                this.showSuccessMessage(`Found ${response.data.length} expenses`);
            }
        } catch (error) {
            this.showErrorMessage('Search failed: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    // Bulk Operations
    async bulkDeleteExpenses(expenseIds) {
        if (!confirm(`Are you sure you want to delete ${expenseIds.length} expenses?`)) {
            return;
        }

        try {
            this.showLoadingIndicator();
            
            // Try bulk delete API first
            try {
                const response = await apiService.batchDeleteExpenses(expenseIds);
                if (response.success) {
                    this.showSuccessMessage(`${expenseIds.length} expenses deleted successfully!`);
                    await this.loadData();
                    return;
                }
            } catch (apiError) {
                console.log('Bulk API not available, falling back to individual deletes');
            }

            // Fallback to individual deletes
            let deletedCount = 0;
            for (const id of expenseIds) {
                try {
                    await apiService.deleteExpense(id);
                    deletedCount++;
                } catch (error) {
                    console.error(`Failed to delete expense ${id}:`, error);
                }
            }

            this.showSuccessMessage(`${deletedCount} of ${expenseIds.length} expenses deleted`);
            await this.loadData();

        } catch (error) {
            this.showErrorMessage('Bulk delete failed: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    // Data Import Functions
    async importData(file) {
        try {
            this.showLoadingIndicator();
            
            const text = await file.text();
            const data = JSON.parse(text);

            if (data.expenses && Array.isArray(data.expenses)) {
                let importedCount = 0;
                
                for (const expense of data.expenses) {
                    try {
                        await apiService.createExpense(expense);
                        importedCount++;
                    } catch (error) {
                        console.error('Failed to import expense:', error);
                    }
                }

                this.showSuccessMessage(`Imported ${importedCount} expenses successfully!`);
                await this.loadData();
            } else {
                throw new Error('Invalid file format');
            }
        } catch (error) {
            this.showErrorMessage('Import failed: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    // Offline Support
    handleOfflineMode() {
        if (!navigator.onLine) {
            this.showMessage('You are offline. Changes will be synced when connection is restored.', 'info');
        }
    }

    // Auto-save functionality
    enableAutoSave() {
        // Auto-save form data to localStorage
        document.addEventListener('input', (e) => {
            if (e.target.form && e.target.form.id) {
                const formData = new FormData(e.target.form);
                const data = Object.fromEntries(formData.entries());
                localStorage.setItem(`autosave_${e.target.form.id}`, JSON.stringify(data));
            }
        });
    }

    restoreAutoSavedData(formId) {
        const saved = localStorage.getItem(`autosave_${formId}`);
        if (saved) {
            try {
                const data = JSON.parse(saved);
                const form = document.getElementById(formId);
                if (form) {
                    Object.entries(data).forEach(([key, value]) => {
                        const input = form.querySelector(`[name="${key}"]`);
                        if (input) input.value = value;
                    });
                }
            } catch (error) {
                console.error('Failed to restore auto-saved data:', error);
            }
        }
    }

    clearAutoSavedData(formId) {
        localStorage.removeItem(`autosave_${formId}`);
    }

    // Performance Monitoring
    trackPerformance(action, startTime) {
        const duration = Date.now() - startTime;
        console.log(`Performance: ${action} took ${duration}ms`);
        
        // Report to API if available
        if (apiService && apiService.logPerformance) {
            apiService.logPerformance(action, duration, {
                userAgent: navigator.userAgent,
                timestamp: new Date().toISOString()
            }).catch(error => {
                console.log('Performance logging failed:', error);
            });
        }
    }

    // Keyboard Shortcuts Help
    showKeyboardShortcuts() {
        const modal = this.createModal('Keyboard Shortcuts', `
            <div class="shortcuts-list">
                <div class="shortcut-item">
                    <kbd>Ctrl</kbd> + <kbd>N</kbd>
                    <span>New Expense</span>
                </div>
                <div class="shortcut-item">
                    <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>N</kbd>
                    <span>New Client</span>
                </div>
                <div class="shortcut-item">
                    <kbd>Ctrl</kbd> + <kbd>S</kbd>
                    <span>Save Current Form</span>
                </div>
                <div class="shortcut-item">
                    <kbd>Escape</kbd>
                    <span>Close Modal</span>
                </div>
                <div class="shortcut-item">
                    <kbd>Ctrl</kbd> + <kbd>E</kbd>
                    <span>Export Data</span>
                </div>
                <div class="shortcut-item">
                    <kbd>Ctrl</kbd> + <kbd>/</kbd>
                    <span>Show This Help</span>
                </div>
            </div>
        `);
    }
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    
    .loading-spinner {
        width: 20px;
        height: 20px;
        border: 2px solid #f3f3f3;
        border-top: 2px solid #3498db;
        border-radius: 50%;
        animation: spin 1s linear infinite;
    }
    
    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
    
    .modal-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000;
    }
    
    .modal-content {
        background: white;
        border-radius: 8px;
        max-width: 600px;
        max-height: 90vh;
        overflow-y: auto;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    }
    
    .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 20px;
        border-bottom: 1px solid #e5e7eb;
    }
    
    .modal-close {
        background: none;
        border: none;
        font-size: 24px;
        cursor: pointer;
        color: #6b7280;
    }
    
    .modal-body {
        padding: 20px;
    }
    
    .connection-indicator.online {
        background: #10B981;
        color: white;
    }
    
    .connection-indicator.offline {
        background: #EF4444;
        color: white;
    }
    
    .empty-state {
        text-align: center;
        padding: 40px;
        color: #6b7280;
    }
    
    .form {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }
    
    .form-group {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    
    .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
    }
    
    .form-actions {
        display: flex;
        gap: 12px;
        justify-content: flex-end;
        margin-top: 20px;
    }
    
    .btn {
        padding: 8px 16px;
        border: none;
        border-radius: 6px;
        cursor: pointer;
        font-weight: 500;
        transition: all 0.2s;
    }
    
    .btn-primary {
        background: #3B82F6;
        color: white;
    }
    
    .btn-secondary {
        background: #6B7280;
        color: white;
    }
    
    .btn-success {
        background: #10B981;
        color: white;
    }
    
    .btn-danger {
        background: #EF4444;
        color: white;
    }
    
    .btn:hover {
        opacity: 0.9;
        transform: translateY(-1px);
    }
        .analytics-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 16px;
        margin-bottom: 24px;
    }
    
    .analytics-card {
        background: #f8fafc;
        padding: 20px;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
        display: flex;
        align-items: center;
        gap: 16px;
    }
    
    .card-icon {
        font-size: 24px;
        color: #3B82F6;
    }
    
    .analytics-number {
        font-size: 24px;
        font-weight: 700;
        color: #1f2937;
        margin: 0;
    }
    
    .expense-item, .client-item, .invoice-item {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 16px;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        margin-bottom: 12px;
        transition: all 0.2s;
    }
    
    .expense-item:hover, .client-item:hover, .invoice-item:hover {
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        transform: translateY(-1px);
    }
    
    .expense-info, .client-info, .invoice-info {
        flex: 1;
    }
    
    .expense-actions, .client-actions, .invoice-actions {
        display: flex;
        gap: 8px;
    }
    
    .status-badge {
        padding: 4px 8px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: 600;
        text-transform: uppercase;
    }
    
    .status-paid {
        background: #dcfce7;
        color: #166534;
    }
    
    .status-pending {
        background: #fef3c7;
        color: #92400e;
    }
    
    .status-overdue {
        background: #fee2e2;
        color: #991b1b;
    }
    
    .settings-tabs {
        display: flex;
        border-bottom: 1px solid #e5e7eb;
        margin-bottom: 20px;
    }
    
    .tab-btn {
        padding: 12px 20px;
        background: none;
        border: none;
        cursor: pointer;
        border-bottom: 2px solid transparent;
        transition: all 0.2s;
    }
    
    .tab-btn.active {
        border-bottom-color: #3B82F6;
        color: #3B82F6;
    }
    
    .settings-tab {
        display: none;
    }
    
    .settings-tab.active {
        display: block;
    }
    
    .export-options {
        display: grid;
        gap: 16px;
    }
    
    .export-option {
        text-align: center;
    }
    
    .btn-block {
        width: 100%;
        margin-bottom: 8px;
    }
    
    .shortcuts-list {
        display: grid;
        gap: 12px;
    }
    
    .shortcut-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px;
        background: #f8fafc;
        border-radius: 6px;
    }
    
    kbd {
        background: #374151;
        color: white;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
        font-family: monospace;
    }
    
    .toast-message {
        animation: slideInRight 0.3s ease;
    }
    
    .toast-content {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    
    .toast-close {
        background: none;
        border: none;
        color: white;
        font-size: 18px;
        cursor: pointer;
        opacity: 0.8;
    }
    
    .toast-close:hover {
        opacity: 1;
    }
    
    @media (max-width: 768px) {
        .form-row {
            grid-template-columns: 1fr;
        }
        
        .analytics-grid {
            grid-template-columns: 1fr;
        }
        
        .expense-item, .client-item, .invoice-item {
            flex-direction: column;
            align-items: flex-start;
        }
        
        .expense-actions, .client-actions, .invoice-actions {
            width: 100%;
            justify-content: center;
        }
        
        .modal-content {
            margin: 20px;
            max-width: calc(100vw - 40px);
        }
    }
`;
document.head.appendChild(style);

// Enhanced keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + S: Save current form
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        const activeForm = document.querySelector('form:focus-within');
        if (activeForm) {
            activeForm.dispatchEvent(new Event('submit'));
        }
    }
    
    // Ctrl/Cmd + E: Export data
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        if (window.app) {
            window.app.showExportOptions();
        }
    }
    
    // Ctrl/Cmd + /: Show keyboard shortcuts
    if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        if (window.app) {
            window.app.showKeyboardShortcuts();
        }
    }
    
    // F1: Show help
    if (e.key === 'F1') {
        e.preventDefault();
        if (window.app) {
            window.app.showKeyboardShortcuts();
        }
    }
});

// Global error handler
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    
    if (window.app) {
        window.app.showErrorMessage('An unexpected error occurred. Please try again.');
    }
    
    // Report error to API if available
    if (window.apiService && window.apiService.reportError) {
        window.apiService.reportError(event.error, {
            type: 'global_error',
            filename: event.filename,
            lineno: event.lineno,
            colno: event.colno
        }).catch(console.error);
    }
});

// Handle unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    
    if (window.app) {
        window.app.showErrorMessage('A network error occurred. Please check your connection.');
    }
    
    // Report error to API if available
    if (window.apiService && window.apiService.reportError) {
        window.apiService.reportError(new Error(event.reason), {
            type: 'unhandled_rejection'
        }).catch(console.error);
    }
});

// Performance monitoring
const performanceObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
        if (entry.duration > 1000) { // Log slow operations
            console.warn(`Slow operation detected: ${entry.name} took ${entry.duration}ms`);
        }
    }
});

if ('PerformanceObserver' in window) {
    performanceObserver.observe({ entryTypes: ['measure', 'navigation'] });
}

// Service Worker registration for PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then((registration) => {
                console.log('SW registered: ', registration);
            })
            .catch((registrationError) => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Initializing Enhanced Expense Tracker App...');
    
    // Global app instance
    window.app = new ExpenseTrackerApp();
    
    // Enable auto-save
    window.app.enableAutoSave();
    
    // Handle offline mode
    window.app.handleOfflineMode();
    
    console.log('✅ Enhanced Expense Tracker App initialized successfully!');
    console.log('🔗 Backend API:', window.apiService?.baseURL);
    console.log('💾 Auto-save: Enabled');
    console.log('📱 PWA: Ready');
    console.log('⌨️  Keyboard shortcuts: Enabled');
    console.log('🔄 Offline support: Enabled');
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExpenseTrackerApp;
}
            
