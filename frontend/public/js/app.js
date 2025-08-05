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
        this.eventListeners = []; // Track event listeners for cleanup
        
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
        this.addEventListenerWithCleanup(window, 'apiConnectionStatus', (event) => {
            this.handleConnectionStatus(event.detail);
        });

        console.log('✅ App initialized successfully');
    }

    // Helper method to track event listeners for cleanup
    addEventListenerWithCleanup(element, event, handler) {
        element.addEventListener(event, handler);
        this.eventListeners.push({ element, event, handler });
    }

    // Cleanup method
    cleanup() {
        this.eventListeners.forEach(({ element, event, handler }) => {
            element.removeEventListener(event, handler);
        });
        this.eventListeners = [];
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
        
        if (status && status.connected) {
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
        
        if (this.isLoggedIn && this.currentUser) {
            authContainer.innerHTML = `
                <div class="user-info">
                    <span class="user-name">Welcome, ${this.currentUser.name || this.currentUser.email || 'User'}</span>
                    <span class="user-role">${this.currentUser.role || 'User'}</span>
                </div>
                <div class="auth-buttons">
                    ${this.currentUser.role === 'admin' ? '<button onclick="app.showSettingsPanel()" class="btn btn-primary btn-sm">Settings</button>' : ''}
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

            // Check if apiService exists
            if (!window.apiService) {
                throw new Error('API service not available');
            }

            // Load all data in parallel
            const [expensesResponse, clientsResponse, invoicesResponse, categoriesResponse, analyticsResponse] = await Promise.allSettled([
                window.apiService.getExpenses(),
                window.apiService.getClients(),
                window.apiService.getInvoices(),
                window.apiService.getCategories(),
                window.apiService.getAnalytics()
            ]);

            // Process expenses
            if (expensesResponse.status === 'fulfilled' && expensesResponse.value?.success) {
                this.expenses = expensesResponse.value.data || [];
                this.displayExpenses();
                console.log('✅ Expenses loaded:', this.expenses.length);
            } else {
                console.warn('Failed to load expenses:', expensesResponse.reason);
                this.expenses = [];
                this.displayExpenses();
            }

            // Process clients
            if (clientsResponse.status === 'fulfilled' && clientsResponse.value?.success) {
                this.clients = clientsResponse.value.data || [];
                this.displayClients();
                console.log('✅ Clients loaded:', this.clients.length);
            } else {
                console.warn('Failed to load clients:', clientsResponse.reason);
                this.clients = [];
                this.displayClients();
            }

            // Process invoices
            if (invoicesResponse.status === 'fulfilled' && invoicesResponse.value?.success) {
                this.invoices = invoicesResponse.value.data || [];
                this.displayInvoices();
                console.log('✅ Invoices loaded:', this.invoices.length);
            } else {
                console.warn('Failed to load invoices:', invoicesResponse.reason);
                this.invoices = [];
                this.displayInvoices();
            }

            // Process categories
            if (categoriesResponse.status === 'fulfilled' && categoriesResponse.value?.success) {
                this.categories = categoriesResponse.value.data || [];
                this.populateCategorySelects();
                console.log('✅ Categories loaded:', this.categories.length);
            } else {
                console.warn('Failed to load categories:', categoriesResponse.reason);
                this.categories = [];
                this.populateCategorySelects();
            }

            // Process analytics
            if (analyticsResponse.status === 'fulfilled' && analyticsResponse.value?.success) {
                this.analytics = analyticsResponse.value.data || {};
                this.displayAnalytics(this.analytics);
                console.log('✅ Analytics loaded');
            } else {
                console.warn('Failed to load analytics:', analyticsResponse.reason);
                this.analytics = {};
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

    // FIXED: displayExpenses method with proper closing braces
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

        const totalAmount = this.expenses.reduce((sum, expense) => {
            return sum + (parseFloat(expense.amount) || 0);
        }, 0);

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
                            <h4>${this.escapeHtml(expense.title || expense.description || 'Untitled Expense')}</h4>
                            <p class="expense-description">${this.escapeHtml(expense.description || 'No description')}</p>
                            <div class="expense-meta">
                                <span class="category">${this.escapeHtml(expense.category || 'Uncategorized')}</span>
                                <span class="date">${this.formatDate(expense.date)}</span>
                                ${expense.vendor ? `<span class="vendor">${this.escapeHtml(expense.vendor)}</span>` : ''}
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

        // Update currency display if currency manager exists
        setTimeout(() => {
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
        }, 100);
    }

    // NEW: HTML escaping function for security
    escapeHtml(unsafe) {
        if (typeof unsafe !== 'string') return unsafe;
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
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
                            ${client.name ? this.escapeHtml(client.name.charAt(0).toUpperCase()) : 'C'}
                        </div>
                        <div class="client-info">
                            <h4>${this.escapeHtml(client.name || 'Unnamed Client')}</h4>
                            <div class="client-details">
                                ${client.email ? `<p><i class="fas fa-envelope"></i> ${this.escapeHtml(client.email)}</p>` : ''}
                                ${client.phone ? `<p><i class="fas fa-phone"></i> ${this.escapeHtml(client.phone)}</p>` : ''}
                                ${client.company ? `<p><i class="fas fa-building"></i> ${this.escapeHtml(client.company)}</p>` : ''}
                                ${client.address ? `<p><i class="fas fa-map-marker-alt"></i> ${this.escapeHtml(client.address)}</p>` : ''}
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

        const totalAmount = this.invoices.reduce((sum, invoice) => sum + (parseFloat(invoice.amount) || 0), 0);
        const paidAmount = this.invoices.filter(inv => inv.status === 'paid').reduce((sum, invoice) => sum + (parseFloat(invoice.amount) || 0), 0);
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
                            <h4>${this.escapeHtml(invoice.id || 'INV-' + invoice.id)}</h4>
                            <p class="client-name">${this.escapeHtml(invoice.client || 'Unknown Client')}</p>
                            <p class="invoice-description">${this.escapeHtml(invoice.description || 'No description')}</p>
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

        // Safe access to analytics data
        const safeAnalytics = analytics || {};

        container.innerHTML = `
            <div class="analytics-grid">
                <div class="analytics-card">
                    <div class="card-icon"><i class="fas fa-receipt"></i></div>
                    <div class="card-content">
                        <h3>Total Expenses</h3>
                        <p class="analytics-number">${safeAnalytics.total_expenses || this.expenses.length}</p>
                    </div>
                </div>
                <div class="analytics-card">
                    <div class="card-icon"><i class="fas fa-dollar-sign"></i></div>
                    <div class="card-content">
                        <h3>Total Amount</h3>
                        <p class="analytics-number" data-amount="${safeAnalytics.total_amount || 0}" data-currency="${window.currencyManager?.currentCurrency || 'USD'}">
                            ${this.formatCurrency(safeAnalytics.total_amount || 0)}
                        </p>
                    </div>
                </div>
                <div class="analytics-card">
                    <div class="card-icon"><i class="fas fa-users"></i></div>
                    <div class="card-content">
                        <h3>Total Clients</h3>
                        <p class="analytics-number">${safeAnalytics.total_clients || this.clients.length}</p>
                    </div>
                </div>
                <div class="analytics-card">
                    <div class="card-icon"><i class="fas fa-file-invoice"></i></div>
                    <div class="card-content">
                        <h3>Total Invoices</h3>
                        <p class="analytics-number">${safeAnalytics.total_invoices || this.invoices.length}</p>
                    </div>
                </div>
            </div>
            ${safeAnalytics.category_breakdown ? this.renderCategoryBreakdown(safeAnalytics.category_breakdown) : ''}
        `;
    }

    renderCategoryBreakdown(breakdown) {
        if (!breakdown || typeof breakdown !== 'object') return '';
        
        return `
            <div class="category-breakdown">
                <h4>Expenses by Category</h4>
                <div class="breakdown-list">
                    ${Object.entries(breakdown).map(([category, data]) => `
                        <div class="breakdown-item">
                            <span class="category-name">${this.escapeHtml(category)}</span>
                            <span class="category-amount">${this.formatCurrency(data.amount || data)}</span>
                            <span class="category-count">${data.count || ''} items</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    updateDashboard() {
        // Update dashboard metrics with safe calculations
        const totalExpenses = this.expenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
        const totalInvoices = this.invoices.reduce((sum, inv) => sum + (parseFloat(inv.amount) || 0), 0);
        const pendingInvoices = this.invoices
            .filter(inv => inv.status === 'pending')
            .reduce((sum, inv) => sum + (parseFloat(inv.amount) || 0), 0);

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
                this.categories.map(cat => {
                    const name = this.escapeHtml(cat.name || cat.id || '');
                    const value = cat.name || cat.id || '';
                    return `<option value="${value}">${name}</option>`;
                }).join('');
            if (currentValue) select.value = currentValue;
        });
    }

    initializeExpenseForm() {
        const form = document.getElementById('expense-form');
        if (!form) return;

        const handler = async (e) => {
            e.preventDefault();
            
            if (!window.apiService) {
                this.showErrorMessage('API service not available');
                return;
            }
            
            const formData = new FormData(form);
            const amount = parseFloat(formData.get('amount'));
            
            if (isNaN(amount) || amount <= 0) {
                this.showErrorMessage('Please enter a valid amount');
                return;
            }
            
            const expense = {
                title: formData.get('title'),
                description: formData.get('description'),
                amount: amount,
                currency: formData.get('currency') || window.currencyManager?.currentCurrency || 'USD',
                category: formData.get('category'),
                vendor: formData.get('vendor'),
                date: formData.get('date') || new Date().toISOString().split('T')[0]
            };

            try {
                this.showLoadingIndicator();
                const response = await window.apiService.createExpense(expense);
                
                if (response && response.success) {
                    this.showSuccessMessage('Expense added successfully!');
                    form.reset();
                    this.clearAutoSavedData('expense-form');
                    await this.loadData(); // Reload data
                    this.closeModal();
                } else {
                    throw new Error(response?.message || 'Failed to create expense');
                }
            } catch (error) {
                this.showErrorMessage('Failed to add expense: ' + error.message);
            } finally {
                this.hideLoadingIndicator();
            }
        };

        // Remove existing listener if any
        form.removeEventListener('submit', handler);
        form.addEventListener('submit', handler);
        this.eventListeners.push({ element: form, event: 'submit', handler });
    }

    initializeClientForm() {
        const form = document.getElementById('client-form');
        if (!form) return;

        const handler = async (e) => {
            e.preventDefault();
            
            if (!window.apiService) {
                this.showErrorMessage('API service not available');
                return;
            }
            
            const formData = new FormData(form);
            const client = {
                name: formData.get('name'),
                email: formData.get('email'),
                phone: formData.get('phone'),
                company: formData.get('company'),
                address: formData.get('address')
            };

            // Basic validation
            if (!client.name || client.name.trim() === '') {
                this.showErrorMessage('Client name is required');
                return;
            }

            try {
                this.showLoadingIndicator();
                const response = await window.apiService.createClient(client);
                
                if (response && response.success) {
                    this.showSuccessMessage('Client added successfully!');
                    form.reset();
                    this.clearAutoSavedData('client-form');
                    await this.loadData(); // Reload data
                    this.closeModal();
                } else {
                    throw new Error(response?.message || 'Failed to create client');
                }
            } catch (error) {
                this.showErrorMessage('Failed to add client: ' + error.message);
            } finally {
                this.hideLoadingIndicator();
            }
        };

        // Remove existing listener if any
        form.removeEventListener('submit', handler);
        form.addEventListener('submit', handler);
        this.eventListeners.push({ element: form, event: 'submit', handler });
    }

    initializeInvoiceForm() {
        const form = document.getElementById('invoice-form');
        if (!form) return;

        const handler = async (e) => {
            e.preventDefault();
            
            if (!window.apiService) {
                this.showErrorMessage('API service not available');
                return;
            }
            
            const formData = new FormData(form);
            const amount = parseFloat(formData.get('amount'));
            
            if (isNaN(amount) || amount <= 0) {
                this.showErrorMessage('Please enter a valid amount');
                return;
            }
            
            const invoice = {
                client: formData.get('client'),
                amount: amount,
                currency: formData.get('currency') || window.currencyManager?.currentCurrency || 'USD',
                description: formData.get('description'),
                date: formData.get('date') || new Date().toISOString().split('T')[0],
                due_date: formData.get('due_date'),
                status: 'pending'
            };

            // Basic validation
            if (!invoice.client) {
                this.showErrorMessage('Please select a client');
                return;
            }

            try {
                this.showLoadingIndicator();
                const response = await window.apiService.createInvoice(invoice);
                
                if (response && response.success) {
                    this.showSuccessMessage('Invoice created successfully!');
                    form.reset();
                    this.clearAutoSavedData('invoice-form');
                    await this.loadData(); // Reload data
                    this.closeModal();
                } else {
                    throw new Error(response?.message || 'Failed to create invoice');
                }
            } catch (error) {
                this.showErrorMessage('Failed to create invoice: ' + error.message);
            } finally {
                this.hideLoadingIndicator();
            }
        };

        // Remove existing listener if any
        form.removeEventListener('submit', handler);
        form.addEventListener('submit', handler);
        this.eventListeners.push({ element: form, event: 'submit', handler });
    }

    initializeSearch() {
        const searchInput = document.getElementById('search-input');
        if (!searchInput) return;

        let searchTimeout;
        const handler = (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                this.performSearch(e.target.value);
            }, 300);
        };

        searchInput.removeEventListener('input', handler);
        searchInput.addEventListener('input', handler);
        this.eventListeners.push({ element: searchInput, event: 'input', handler });
    }

    async performSearch(query) {
        if (!query || query.trim() === '') {
            this.displayExpenses();
            return;
        }

        try {
            if (window.apiService && window.apiService.searchExpenses) {
                const response = await window.apiService.searchExpenses(query);
                if (response && response.success) {
                    this.expenses = response.data || [];
                    this.displayExpenses();
                    return;
                }
            }
            
            // Fallback to local search
            const filteredExpenses = this.expenses.filter(expense => {
                const searchText = query.toLowerCase();
                return (
                    (expense.title && expense.title.toLowerCase().includes(searchText)) ||
                    (expense.description && expense.description.toLowerCase().includes(searchText)) ||
                    (expense.category && expense.category.toLowerCase().includes(searchText)) ||
                    (expense.vendor && expense.vendor.toLowerCase().includes(searchText))
                );
            });
            
            this.expenses = filteredExpenses;
            this.displayExpenses();
            
        } catch (error) {
            console.error('Search failed:', error);
            this.showErrorMessage('Search failed: ' + error.message);
        }
    }

    initializeExport() {
        const exportBtn = document.getElementById('export-btn');
        if (!exportBtn) return;

        const handler = () => {
            this.showExportOptions();
        };

        exportBtn.removeEventListener('click', handler);
        exportBtn.addEventListener('click', handler);
        this.eventListeners.push({ element: exportBtn, event: 'click', handler });
    }

    initializeKeyboardShortcuts() {
        const handler = (e) => {
            // Ctrl/Cmd + N: New expense
            if ((e.ctrlKey || e.metaKey) && e.key === 'n' && !e.shiftKey) {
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
        };

        document.removeEventListener('keydown', handler);
        document.addEventListener('keydown', handler);
        this.eventListeners.push({ element: document, event: 'keydown', handler });
    }

    async login(email, password) {
        if (!email || !password) {
            this.showErrorMessage('Email and password are required');
            return false;
        }

        if (!window.apiService) {
            this.showErrorMessage('API service not available');
            return false;
        }

        try {
            this.showLoadingIndicator();
            const response = await window.apiService.login(email, password);
            
            if (response && response.success) {
                this.isLoggedIn = true;
                this.currentUser = response.data?.user || { email };
                localStorage.setItem('authToken', response.data?.token || 'mock-token');
                this.showSuccessMessage('Login successful!');
                
                // Reload page or redirect
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
                
                return true;
            } else {
                throw new Error(response?.message || 'Login failed');
            }
        } catch (error) {
            this.showErrorMessage('Login failed: ' + error.message);
            return false;
        } finally {
            this.hideLoadingIndicator();
        }
    }

    // FIXED: Register function with proper error handling
    async register(userData) {
        if (!userData || !userData.name || !userData.email || !userData.password) {
            this.showErrorMessage('All fields are required');
            return false;
        }

        if (!window.apiService) {
            this.showErrorMessage('API service not available');
            return false;
        }

        try {
            this.showLoadingIndicator();
            
            const response = await window.apiService.register({
                name: userData.name,
                email: userData.email,
                password: userData.password,
                role: userData.role || 'user'
            });
            
            if (response && response.success) {
                this.showSuccessMessage('Registration successful! Please login.');
                return true;
            } else {
                throw new Error(response?.message || 'Registration failed');
            }
        } catch (error) {
            this.showErrorMessage('Registration failed: ' + error.message);
            return false;
        } finally {
            this.hideLoadingIndicator();
        }
    }

    logout() {
        try {
            if (window.apiService && window.apiService.logout) {
                window.apiService.logout();
            }
            
            localStorage.removeItem('authToken');
            this.isLoggedIn = false;
            this.currentUser = null;
            this.expenses = [];
            this.clients = [];
            this.invoices = [];
            this.categories = [];
            this.analytics = {};
            
            // Clear auto-saved data
            Object.keys(localStorage).forEach(key => {
                if (key.startsWith('autosave_')) {
                    localStorage.removeItem(key);
                }
            });
            
            this.showSuccessMessage('Logged out successfully');
            
            setTimeout(() => {
                window.location.reload();
            }, 1000);
            
        } catch (error) {
            console.error('Logout error:', error);
            window.location.reload();
        }
    }

    // CRUD Operations with better error handling
    async editExpense(id) {
        const expense = this.expenses.find(exp => exp.id == id);
        if (!expense) {
            this.showErrorMessage('Expense not found');
            return;
        }

        this.showExpenseForm(expense);
    }

    async deleteExpense(id) {
        if (!confirm('Are you sure you want to delete this expense?')) return;

        if (!window.apiService) {
            this.showErrorMessage('API service not available');
            return;
        }

        try {
            this.showLoadingIndicator();
            const response = await window.apiService.deleteExpense(id);
            
            if (response && response.success) {
                this.showSuccessMessage('Expense deleted successfully!');
                await this.loadData();
            } else {
                throw new Error(response?.message || 'Failed to delete expense');
            }
        } catch (error) {
            this.showErrorMessage('Failed to delete expense: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async editClient(id) {
        const client = this.clients.find(c => c.id == id);
        if (!client) {
            this.showErrorMessage('Client not found');
            return;
        }

        this.showClientForm(client);
    }

    async deleteClient(id) {
        if (!confirm('Are you sure you want to delete this client?')) return;

        if (!window.apiService) {
            this.showErrorMessage('API service not available');
            return;
        }

        try {
            this.showLoadingIndicator();
            const response = await window.apiService.deleteClient(id);
            
            if (response && response.success) {
                this.showSuccessMessage('Client deleted successfully!');
                await this.loadData();
            } else {
                throw new Error(response?.message || 'Failed to delete client');
            }
        } catch (error) {
            this.showErrorMessage('Failed to delete client: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async editInvoice(id) {
        const invoice = this.invoices.find(inv => inv.id === id);
        if (!invoice) {
            this.showErrorMessage('Invoice not found');
            return;
        }

        this.showInvoiceForm(invoice);
    }

    async deleteInvoice(id) {
        if (!confirm('Are you sure you want to delete this invoice?')) return;

        if (!window.apiService) {
            this.showErrorMessage('API service not available');
            return;
        }

        try {
            this.showLoadingIndicator();
            const response = await window.apiService.deleteInvoice(id);
            
            if (response && response.success) {
                this.showSuccessMessage('Invoice deleted successfully!');
                await this.loadData();
            } else {
                throw new Error(response?.message || 'Failed to delete invoice');
            }
        } catch (error) {
            this.showErrorMessage('Failed to delete invoice: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async markAsPaid(id) {
        if (!window.apiService) {
            this.showErrorMessage('API service not available');
            return;
        }

        try {
            this.showLoadingIndicator();
            const response = await window.apiService.updateInvoiceStatus(id, 'paid');
            
            if (response && response.success) {
                this.showSuccessMessage('Invoice marked as paid!');
                await this.loadData();
            } else {
                throw new Error(response?.message || 'Failed to update invoice status');
            }
        } catch (error) {
            this.showErrorMessage('Failed to update invoice: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async sendInvoice(id) {
        if (!window.apiService) {
            this.showErrorMessage('API service not available');
            return;
        }

        try {
            this.showLoadingIndicator();
            const response = await window.apiService.sendInvoice(id);
            
            if (response && response.success) {
                this.showSuccessMessage('Invoice sent successfully!');
            } else {
                throw new Error(response?.message || 'Failed to send invoice');
            }
        } catch (error) {
            this.showErrorMessage('Failed to send invoice: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    async createInvoiceForClient(clientId) {
        const client = this.clients.find(c => c.id == clientId);
        if (!client) {
            this.showErrorMessage('Client not found');
            return;
        }

        this.showInvoiceForm({ client: client.name });
    }

    // Modal Functions with better cleanup
    showExpenseForm(expense = null) {
        const modal = this.createModal(expense ? 'Edit Expense' : 'Add Expense', `
            <form id="expense-form" class="form">
                <div class="form-group">
                    <label for="expense-title">Title *</label>
                    <input type="text" id="expense-title" name="title" value="${this.escapeHtml(expense?.title || '')}" required>
                </div>
                <div class="form-group">
                    <label for="expense-description">Description</label>
                    <textarea id="expense-description" name="description" rows="3">${this.escapeHtml(expense?.description || '')}</textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="expense-amount">Amount *</label>
                        <input type="number" id="expense-amount" name="amount" step="0.01" min="0" value="${expense?.amount || ''}" required>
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
                                <option value="${this.escapeHtml(cat.name || cat.id)}" ${expense?.category === (cat.name || cat.id) ? 'selected' : ''}>
                                    ${this.escapeHtml(cat.name || cat.id)}
                                </option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="expense-vendor">Vendor</label>
                        <input type="text" id="expense-vendor" name="vendor" value="${this.escapeHtml(expense?.vendor || '')}">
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

        // Restore auto-saved data
        setTimeout(() => {
            this.restoreAutoSavedData('expense-form');
        }, 100);

        // If editing, update form handler
        if (expense) {
            const form = modal.querySelector('#expense-form');
            const handler = async (e) => {
                e.preventDefault();
                
                if (!window.apiService) {
                    this.showErrorMessage('API service not available');
                    return;
                }
                
                const formData = new FormData(form);
                const amount = parseFloat(formData.get('amount'));
                
                if (isNaN(amount) || amount <= 0) {
                    this.showErrorMessage('Please enter a valid amount');
                    return;
                }
                
                const updatedExpense = {
                    title: formData.get('title'),
                    description: formData.get('description'),
                    amount: amount,
                    currency: formData.get('currency'),
                    category: formData.get('category'),
                    vendor: formData.get('vendor'),
                    date: formData.get('date')
                };

                try {
                    this.showLoadingIndicator();
                    const response = await window.apiService.updateExpense(expense.id, updatedExpense);
                    
                    if (response && response.success) {
                        this.showSuccessMessage('Expense updated successfully!');
                        this.clearAutoSavedData('expense-form');
                        await this.loadData();
                        this.closeModal();
                    } else {
                        throw new Error(response?.message || 'Failed to update expense');
                    }
                } catch (error) {
                    this.showErrorMessage('Failed to update expense: ' + error.message);
                } finally {
                    this.hideLoadingIndicator();
                }
            };

            form.addEventListener('submit', handler);
        } else {
            // Initialize form for new expense
            this.initializeExpenseForm();
        }
    }

    showClientForm(client = null) {
        const modal = this.createModal(client ? 'Edit Client' : 'Add Client', `
            <form id="client-form" class="form">
                <div class="form-group">
                    <label for="client-name">Name *</label>
                    <input type="text" id="client-name" name="name" value="${this.escapeHtml(client?.name || '')}" required>
                </div>
                <div class="form-group">
                    <label for="client-email">Email</label>
                    <input type="email" id="client-email" name="email" value="${this.escapeHtml(client?.email || '')}">
                </div>
                <div class="form-group">
                    <label for="client-phone">Phone</label>
                    <input type="tel" id="client-phone" name="phone" value="${this.escapeHtml(client?.phone || '')}">
                </div>
                <div class="form-group">
                    <label for="client-company">Company</label>
                    <input type="text" id="client-company" name="company" value="${this.escapeHtml(client?.company || '')}">
                </div>
                <div class="form-group">
                    <label for="client-address">Address</label>
                    <textarea id="client-address" name="address" rows="3">${this.escapeHtml(client?.address || '')}</textarea>
                </div>
                <div class="form-actions">
                    <button type="button" onclick="app.closeModal()" class="btn btn-secondary">Cancel</button>
                    <button type="submit" class="btn btn-primary">${client ? 'Update' : 'Add'} Client</button>
                </div>
            </form>
        `);

        // Restore auto-saved data
        setTimeout(() => {
            this.restoreAutoSavedData('client-form');
        }, 100);

        // If editing, update form handler
        if (client) {
            const form = modal.querySelector('#client-form');
            const handler = async (e) => {
                e.preventDefault();
                
                if (!window.apiService) {
                    this.showErrorMessage('API service not available');
                    return;
                }
                
                const formData = new FormData(form);
                const updatedClient = {
                    name: formData.get('name'),
                    email: formData.get('email'),
                    phone: formData.get('phone'),
                    company: formData.get('company'),
                    address: formData.get('address')
                };

                // Basic validation
                if (!updatedClient.name || updatedClient.name.trim() === '') {
                    this.showErrorMessage('Client name is required');
                    return;
                }

                try {
                    this.showLoadingIndicator();
                    const response = await window.apiService.updateClient(client.id, updatedClient);
                    
                    if (response && response.success) {
                        this.showSuccessMessage('Client updated successfully!');
                        this.clearAutoSavedData('client-form');
                        await this.loadData();
                        this.closeModal();
                    } else {
                        throw new Error(response?.message || 'Failed to update client');
                    }
                } catch (error) {
                    this.showErrorMessage('Failed to update client: ' + error.message);
                } finally {
                    this.hideLoadingIndicator();
                }
            };

            form.addEventListener('submit', handler);
        } else {
            // Initialize form for new client
            this.initializeClientForm();
        }
    }

    showInvoiceForm(invoice = null) {
        const clientOptions = this.clients.map(client => 
            `<option value="${this.escapeHtml(client.name)}" ${invoice?.client === client.name ? 'selected' : ''}>${this.escapeHtml(client.name)}</option>`
        ).join('');

        const modal = this.createModal(invoice ? 'Edit Invoice' : 'Create Invoice', `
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
                    <textarea id="invoice-description" name="description" rows="3" required>${this.escapeHtml(invoice?.description || '')}</textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="invoice-amount">Amount *</label>
                        <input type="number" id="invoice-amount" name="amount" step="0.01" min="0" value="${invoice?.amount || ''}" required>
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

        // Restore auto-saved data
        setTimeout(() => {
            this.restoreAutoSavedData('invoice-form');
        }, 100);

        // Initialize form
        this.initializeInvoiceForm();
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
        
        const form = modal.querySelector('#login-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const success = await this.login(formData.get('email'), formData.get('password'));
            if (success) {
                this.closeModal();
            }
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
        
        const form = modal.querySelector('#register-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            
            const userData = {
                name: formData.get('name'),
                email: formData.get('email'),
                password: formData.get('password'),
                role: formData.get('role') || 'user'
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
        setTimeout(() => {
            this.loadCurrentSettings();
        }, 100);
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
        const targetTab = document.getElementById(`${tabName}-settings`);
        if (targetTab) {
            targetTab.classList.add('active');
        }
        
        if (event && event.target) {
            event.target.classList.add('active');
        }
    }

    loadCurrentSettings() {
        try {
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
        } catch (error) {
            console.error('Failed to load settings:', error);
        }
    }

    async saveSettings() {
        try {
            const themeSelect = document.getElementById('theme-select');
            const currencySelect = document.getElementById('currency-select');
            const dateFormatSelect = document.getElementById('date-format-select');

            const theme = themeSelect?.value;
            const currency = currencySelect?.value;
            const dateFormat = dateFormatSelect?.value;

            // Save to localStorage
            if (theme) localStorage.setItem('theme', theme);
            if (dateFormat) localStorage.setItem('dateFormat', dateFormat);

            // Update currency if changed
            if (currency && window.currencyManager && currency !== window.currencyManager.currentCurrency) {
                if (typeof window.currencyManager.setCurrency === 'function') {
                    await window.currencyManager.setCurrency(currency);
                }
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
            if (window.currencyManager && typeof window.currencyManager.fetchExchangeRates === 'function') {
                await window.currencyManager.fetchExchangeRates();
                this.showSuccessMessage('Exchange rates updated!');
            } else {
                this.showErrorMessage('Currency manager not available');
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
                        <small>Export all expense records as JSON</small>
                    </div>
                    <div class="export-option">
                        <button onclick="app.exportData('clients')" class="btn btn-primary btn-block">
                            <i class="fas fa-users"></i> Export Clients
                        </button>
                        <small>Export all client information as JSON</small>
                    </div>
                    <div class="export-option">
                        <button onclick="app.exportData('invoices')" class="btn btn-primary btn-block">
                            <i class="fas fa-file-invoice"></i> Export Invoices
                        </button>
                        <small>Export all invoice records as JSON</small>
                    </div>
                    <div class="export-option">
                        <button onclick="app.exportData('all')" class="btn btn-success btn-block">
                            <i class="fas fa-download"></i> Export All Data
                        </button>
                        <small>Generate complete backup file</small>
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
            
            const startDateElement = document.getElementById('export-start-date');
            const endDateElement = document.getElementById('export-end-date');
            const startDate = startDateElement?.value;
            const endDate = endDateElement?.value;

            // Try API first, fallback to local export
            if (window.apiService) {
                try {
                    let response;
                    switch (type) {
                        case 'expenses':
                            if (window.apiService.exportExpensesCSV) {
                                response = await window.apiService.exportExpensesCSV(startDate, endDate);
                            }
                            break;
                        case 'clients':
                            if (window.apiService.exportClientsCSV) {
                                response = await window.apiService.exportClientsCSV();
                            }
                            break;
                        case 'invoices':
                            if (window.apiService.exportInvoicesCSV) {
                                response = await window.apiService.exportInvoicesCSV(startDate, endDate);
                            }
                            break;
                        case 'all':
                            await this.exportAllData();
                            return;
                    }

                    if (response && response.success) {
                        this.showSuccessMessage(`${type} exported successfully!`);
                        this.closeModal();
                        return;
                    }
                } catch (apiError) {
                    console.log('API export failed, falling back to local export:', apiError);
                }
            }

            // Fallback to local export
            this.exportLocalData(type, startDate, endDate);
            
        } catch (error) {
            console.error('Export failed:', error);
            this.showErrorMessage('Export failed: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    exportLocalData(type, startDate = null, endDate = null) {
        try {
            let data, filename;
            
            // Filter by date if provided
            const filterByDate = (items, dateField = 'date') => {
                if (!startDate && !endDate) return items;
                
                return items.filter(item => {
                    const itemDate = new Date(item[dateField]);
                    const start = startDate ? new Date(startDate) : null;
                    const end = endDate ? new Date(endDate) : null;
                    
                    if (start && itemDate < start) return false;
                    if (end && itemDate > end) return false;
                    return true;
                });
            };
            
            switch (type) {
                case 'expenses':
                    data = filterByDate(this.expenses);
                    filename = `expenses-${new Date().toISOString().split('T')[0]}.json`;
                    break;
                case 'clients':
                    data = this.clients;
                    filename = `clients-${new Date().toISOString().split('T')[0]}.json`;
                    break;
                case 'invoices':
                    data = filterByDate(this.invoices);
                    filename = `invoices-${new Date().toISOString().split('T')[0]}.json`;
                    break;
                default:
                    data = { 
                        expenses: filterByDate(this.expenses), 
                        clients: this.clients, 
                        invoices: filterByDate(this.invoices),
                        exportInfo: {
                            date: new Date().toISOString(),
                            startDate,
                            endDate,
                            version: '1.0'
                        }
                    };
                    filename = `all-data-${new Date().toISOString().split('T')[0]}.json`;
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

            this.showSuccessMessage(`${type} exported successfully!`);
            this.closeModal();
            
        } catch (error) {
            this.showErrorMessage('Local export failed: ' + error.message);
        }
    }

    async exportAllData() {
        const allData = {
            expenses: this.expenses,
            clients: this.clients,
            invoices: this.invoices,
            categories: this.categories,
            analytics: this.analytics,
            settings: {
                theme: localStorage.getItem('theme'),
                dateFormat: localStorage.getItem('dateFormat'),
                currency: window.currencyManager?.currentCurrency
            },
            exportInfo: {
                date: new Date().toISOString(),
                version: '1.0',
                user: this.currentUser?.email || 'unknown'
            }
        };

        try {
            const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `expense-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            this.showSuccessMessage('Complete backup exported successfully!');
            this.closeModal();
        } catch (error) {
            this.showErrorMessage('Backup export failed: ' + error.message);
        }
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
                    <h3>${this.escapeHtml(title)}</h3>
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

        // Close on Escape key
        const keyHandler = (e) => {
            if (e.key === 'Escape') {
                this.closeModal();
                document.removeEventListener('keydown', keyHandler);
            }
        };
        document.addEventListener('keydown', keyHandler);

        document.body.appendChild(modal);
        
        // Focus first input
        setTimeout(() => {
            const firstInput = modal.querySelector('input, select, textarea');
            if (firstInput) {
                firstInput.focus();
            }
        }, 100);
        
        return modal;
    }

    closeModal() {
        const modal = document.querySelector('.modal-overlay');
        if (modal) {
            modal.classList.add('modal-closing');
            setTimeout(() => {
                if (modal.parentElement) {
                    modal.remove();
                }
            }, 200);
        }
    }

    formatCurrency(amount, currency = null) {
        // Ensure amount is a number
        const numAmount = parseFloat(amount) || 0;
        
        if (window.currencyManager && typeof window.currencyManager.formatCurrency === 'function') {
            return window.currencyManager.formatCurrency(numAmount, currency);
        }
        
        // Fallback formatting
        const curr = currency || window.currencyManager?.currentCurrency || 'USD';
        const symbols = { 
            USD: '$', 
            EUR: '€', 
            GBP: '£', 
            INR: '₹', 
            JPY: '¥',
            CAD: 'C$',
            AUD: 'A$'
        };
        const symbol = symbols[curr] || curr + ' ';
        
        return symbol + numAmount.toLocaleString(undefined, {
            minimumFractionDigits: curr === 'JPY' ? 0 : 2,
            maximumFractionDigits: curr === 'JPY' ? 0 : 2
        });
    }

    formatDate(dateString) {
        if (!dateString) return 'N/A';
        
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return 'Invalid Date';
            
            const format = localStorage.getItem('dateFormat') || 'MM/DD/YYYY';
            
            switch (format) {
                case 'DD/MM/YYYY':
                    return date.toLocaleDateString('en-GB');
                case 'YYYY-MM-DD':
                    return date.toISOString().split('T')[0];
                default:
                    return date.toLocaleDateString('en-US');
            }
        } catch (error) {
            console.error('Date formatting error:', error);
            return 'Invalid Date';
        }
    }

    showSuccessMessage(message) {
        this.showMessage(message, 'success');
    }

    showErrorMessage(message) {
        this.showMessage(message, 'error');
    }

    showMessage(message, type = 'info') {
        // Remove existing messages of same type
        document.querySelectorAll(`.toast-message.toast-${type}`).forEach(msg => msg.remove());

        const toast = document.createElement('div');
        toast.className = `toast-message toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
                <span>${this.escapeHtml(message)}</span>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
        `;

        const colors = {
            success: '#10B981',
            error: '#EF4444',
            info: '#3B82F6',
            warning: '#F59E0B'
        };

        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${colors[type] || colors.info};
            color: white;
            padding: 16px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            max-width: 400px;
            animation: slideInRight 0.3s ease;
            margin-bottom: 10px;
        `;

        document.body.appendChild(toast);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (toast.parentElement) {
                toast.style.animation = 'slideOutRight 0.3s ease';
                setTimeout(() => {
                    if (toast.parentElement) {
                        toast.remove();
                    }
                }, 300);
            }
        }, 5000);
    }

    // Analytics and Dashboard
    async showAnalytics() {
        try {
            this.showLoadingIndicator();
            
            let analyticsData = {};
            
            if (window.apiService && window.apiService.getAnalytics) {
                try {
                    const response = await window.apiService.getAnalytics();
                    if (response && response.success) {
                        analyticsData = response.data;
                    }
                } catch (apiError) {
                    console.log('API analytics failed, using local data:', apiError);
                }
            }
            
            // Fallback to local analytics
            if (!analyticsData || Object.keys(analyticsData).length === 0) {
                analyticsData = this.generateLocalAnalytics();
            }
            
            this.displayDetailedAnalytics(analyticsData);
            
        } catch (error) {
            this.showErrorMessage('Failed to load analytics: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    generateLocalAnalytics() {
        const totalExpenses = this.expenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
        const totalRevenue = this.invoices.filter(inv => inv.status === 'paid').reduce((sum, inv) => sum + (parseFloat(inv.amount) || 0), 0);
        
        // Category breakdown
        const categoryBreakdown = {};
        this.expenses.forEach(expense => {
            const category = expense.category || 'Uncategorized';
            if (!categoryBreakdown[category]) {
                categoryBreakdown[category] = { amount: 0, count: 0 };
            }
            categoryBreakdown[category].amount += parseFloat(expense.amount) || 0;
            categoryBreakdown[category].count += 1;
        });

        // Monthly trends (last 6 months)
        const now = new Date();
        const monthlyData = [];
        for (let i = 5; i >= 0; i--) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const monthExpenses = this.expenses
                .filter(exp => {
                    const expDate = new Date(exp.date);
                    return expDate.getMonth() === date.getMonth() && expDate.getFullYear() === date.getFullYear();
                })
                .reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);
                
            monthlyData.push(monthExpenses);
        }

        return {
            total_expenses: totalExpenses,
            total_revenue: totalRevenue,
            total_clients: this.clients.length,
            total_invoices: this.invoices.length,
            category_breakdown: categoryBreakdown,
            monthly_expenses: monthlyData,
            monthly_revenue: monthlyData.map(expense => expense * 1.2), // Mock revenue
            net_profit: totalRevenue - totalExpenses,
            top_category: Object.keys(categoryBreakdown).reduce((a, b) => 
                categoryBreakdown[a].amount > categoryBreakdown[b].amount ? a : b, 'None')
        };
    }

    displayDetailedAnalytics(data) {
        const safeData = data || {};
        
        const modal = this.createModal('Analytics Dashboard', `
            <div class="analytics-dashboard">
                <div class="analytics-summary">
                    <div class="summary-card ${safeData.total_revenue > safeData.total_expenses ? 'positive' : 'negative'}">
                        <h4>Total Revenue</h4>
                        <p class="big-number">${this.formatCurrency(safeData.total_revenue || 0)}</p>
                        <small>From paid invoices</small>
                    </div>
                    <div class="summary-card">
                        <h4>Total Expenses</h4>
                        <p class="big-number">${this.formatCurrency(safeData.total_expenses || 0)}</p>
                        <small>All recorded expenses</small>
                    </div>
                    <div class="summary-card ${safeData.net_profit >= 0 ? 'positive' : 'negative'}">
                        <h4>Net Profit</h4>
                        <p class="big-number">${this.formatCurrency(safeData.net_profit || ((safeData.total_revenue || 0) - (safeData.total_expenses || 0)))}</p>
                        <small>Revenue - Expenses</small>
                    </div>
                    <div class="summary-card">
                        <h4>Avg Monthly</h4>
                        <p class="big-number">${this.formatCurrency((safeData.total_expenses || 0) / 12)}</p>
                        <small>Average monthly expense</small>
                    </div>
                </div>
                
                <div class="analytics-charts">
                    <div class="chart-container">
                        <h5>Monthly Trends</h5>
                        <div id="chart-placeholder" style="text-align: center; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                            <p>Chart visualization would appear here</p>
                            <small>Monthly expenses: ${(safeData.monthly_expenses || []).join(', ')}</small>
                        </div>
                    </div>
                </div>
                
                ${safeData.category_breakdown ? this.renderCategoryBreakdown(safeData.category_breakdown) : ''}
                
                <div class="analytics-insights">
                    <h5>AI Insights</h5>
                    <ul>
                        <li>Your expenses total ${this.formatCurrency(safeData.total_expenses || 0)} this period</li>
                        <li>Top spending category: ${safeData.top_category || 'None'}</li>
                        <li>You have ${this.clients.length} active clients</li>
                        <li>Average expense: ${this.formatCurrency((safeData.total_expenses || 0) / Math.max(this.expenses.length, 1))}</li>
                        ${safeData.net_profit >= 0 ? 
                            '<li style="color: green;">✅ You\'re profitable this period!</li>' : 
                            '<li style="color: red;">⚠️ Expenses exceed revenue this period</li>'
                        }
                    </ul>
                </div>
                
                <div class="analytics-actions">
                    <button onclick="app.exportData('all')" class="btn btn-primary">Export Report</button>
                    <button onclick="app.closeModal()" class="btn btn-secondary">Close</button>
                </div>
            </div>
        `);
    }

    // Enhanced Auto-save with throttling
    enableAutoSave() {
        let saveTimeout;
        const throttleDelay = 2000; // 2 seconds

        const handler = (e) => {
            if (e.target.form && e.target.form.id) {
                clearTimeout(saveTimeout);
                saveTimeout = setTimeout(() => {
                    try {
                        const formData = new FormData(e.target.form);
                        const data = Object.fromEntries(formData.entries());
                        const key = `autosave_${e.target.form.id}`;
                        localStorage.setItem(key, JSON.stringify({
                            data,
                            timestamp: Date.now()
                        }));
                    } catch (error) {
                        console.error('Auto-save failed:', error);
                    }
                }, throttleDelay);
            }
        };

        document.removeEventListener('input', handler);
        document.addEventListener('input', handler);
        this.eventListeners.push({ element: document, event: 'input', handler });
    }

    restoreAutoSavedData(formId) {
        try {
            const saved = localStorage.getItem(`autosave_${formId}`);
            if (saved) {
                const { data, timestamp } = JSON.parse(saved);
                
                // Only restore if saved within last hour
                if (Date.now() - timestamp < 3600000) {
                    const form = document.getElementById(formId);
                    if (form) {
                        Object.entries(data).forEach(([key, value]) => {
                            const input = form.querySelector(`[name="${key}"]`);
                            if (input && value) {
                                input.value = value;
                            }
                        });
                        
                        // Show notification
                        this.showMessage('Auto-saved data restored', 'info');
                    }
                } else {
                    // Clean up old data
                    this.clearAutoSavedData(formId);
                }
            }
        } catch (error) {
            console.error('Failed to restore auto-saved data:', error);
            this.clearAutoSavedData(formId);
        }
    }

    clearAutoSavedData(formId) {
        try {
            localStorage.removeItem(`autosave_${formId}`);
        } catch (error) {
            console.error('Failed to clear auto-saved data:', error);
        }
    }

    // Enhanced search with filters
    async performAdvancedSearch(filters) {
        try {
            this.showLoadingIndicator();
            
            let filteredData = [...this.expenses];
            
            // Apply filters
            if (filters.query) {
                const query = filters.query.toLowerCase();
                filteredData = filteredData.filter(expense => 
                    (expense.title && expense.title.toLowerCase().includes(query)) ||
                    (expense.description && expense.description.toLowerCase().includes(query)) ||
                    (expense.category && expense.category.toLowerCase().includes(query)) ||
                    (expense.vendor && expense.vendor.toLowerCase().includes(query))
                );
            }
            
            if (filters.category) {
                filteredData = filteredData.filter(expense => expense.category === filters.category);
            }
            
            if (filters.startDate) {
                filteredData = filteredData.filter(expense => 
                    new Date(expense.date) >= new Date(filters.startDate)
                );
            }
            
            if (filters.endDate) {
                filteredData = filteredData.filter(expense => 
                    new Date(expense.date) <= new Date(filters.endDate)
                );
            }
            
            if (filters.minAmount) {
                filteredData = filteredData.filter(expense => 
                    parseFloat(expense.amount) >= parseFloat(filters.minAmount)
                );
            }
            
            if (filters.maxAmount) {
                filteredData = filteredData.filter(expense => 
                    parseFloat(expense.amount) <= parseFloat(filters.maxAmount)
                );
            }

            this.expenses = filteredData;
            this.displayExpenses();
            this.showSuccessMessage(`Found ${filteredData.length} expenses`);
            
        } catch (error) {
            this.showErrorMessage('Search failed: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    // Enhanced offline support
    handleOfflineMode() {
        const updateOnlineStatus = () => {
            if (navigator.onLine) {
                this.showMessage('Connection restored. Syncing data...', 'success');
                // Attempt to sync any offline changes
                this.syncOfflineChanges();
            } else {
                this.showMessage('You are offline. Changes will be saved locally.', 'warning');
            }
        };

        window.addEventListener('online', updateOnlineStatus);
        window.addEventListener('offline', updateOnlineStatus);
        
        this.eventListeners.push(
            { element: window, event: 'online', handler: updateOnlineStatus },
            { element: window, event: 'offline', handler: updateOnlineStatus }
        );

        // Initial status check
        updateOnlineStatus();
    }

    async syncOfflineChanges() {
        try {
            // Check for any offline changes stored in localStorage
            const offlineChanges = localStorage.getItem('offlineChanges');
            if (offlineChanges) {
                const changes = JSON.parse(offlineChanges);
                
                // Process changes...
                for (const change of changes) {
                    try {
                        if (window.apiService) {
                            switch (change.type) {
                                case 'create_expense':
                                    await window.apiService.createExpense(change.data);
                                    break;
                                case 'update_expense':
                                    await window.apiService.updateExpense(change.id, change.data);
                                    break;
                                case 'delete_expense':
                                    await window.apiService.deleteExpense(change.id);
                                    break;
                                // Add other sync operations...
                            }
                        }
                    } catch (error) {
                        console.error('Failed to sync change:', change, error);
                    }
                }
                
                // Clear offline changes after successful sync
                localStorage.removeItem('offlineChanges');
                this.showSuccessMessage('Offline changes synced successfully!');
                
                // Reload data
                await this.loadData();
            }
        } catch (error) {
            console.error('Sync failed:', error);
            this.showErrorMessage('Failed to sync offline changes');
        }
    }

    // Performance tracking
    trackPerformance(action, startTime) {
        const duration = Date.now() - startTime;
        console.log(`Performance: ${action} took ${duration}ms`);
        
        // Store performance data
        const perfData = JSON.parse(localStorage.getItem('performanceData') || '[]');
        perfData.push({
            action,
            duration,
            timestamp: Date.now(),
            userAgent: navigator.userAgent
        });
        
        // Keep only last 100 entries
        if (perfData.length > 100) {
            perfData.splice(0, perfData.length - 100);
        }
        
        localStorage.setItem('performanceData', JSON.stringify(perfData));
        
        // Report to API if available and duration is concerning
        if (duration > 2000 && window.apiService && window.apiService.logPerformance) {
            window.apiService.logPerformance(action, duration, {
                userAgent: navigator.userAgent,
                timestamp: new Date().toISOString()
            }).catch(error => {
                console.log('Performance logging failed:', error);
            });
        }
    }

    // Keyboard shortcuts help
    showKeyboardShortcuts() {
        const modal = this.createModal('Keyboard Shortcuts', `
            <div class="shortcuts-list">
                <div class="shortcut-item">
                    <div><kbd>Ctrl</kbd> + <kbd>N</kbd></div>
                    <span>New Expense</span>
                </div>
                <div class="shortcut-item">
                    <div><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>N</kbd></div>
                    <span>New Client</span>
                </div>
                <div class="shortcut-item">
                    <div><kbd>Ctrl</kbd> + <kbd>I</kbd></div>
                    <span>New Invoice</span>
                </div>
                <div class="shortcut-item">
                    <div><kbd>Ctrl</kbd> + <kbd>S</kbd></div>
                    <span>Save Current Form</span>
                </div>
                <div class="shortcut-item">
                    <div><kbd>Escape</kbd></div>
                    <span>Close Modal</span>
                </div>
                <div class="shortcut-item">
                    <div><kbd>Ctrl</kbd> + <kbd>E</kbd></div>
                    <span>Export Data</span>
                </div>
                <div class="shortcut-item">
                    <div><kbd>Ctrl</kbd> + <kbd>/</kbd></div>
                    <span>Show This Help</span>
                </div>
                <div class="shortcut-item">
                    <div><kbd>F1</kbd></div>
                    <span>Show Help</span>
                </div>
            </div>
            <div style="margin-top: 20px; text-align: center;">
                <button onclick="app.closeModal()" class="btn btn-primary">Got it!</button>
            </div>
        `);
    }

    // Bulk operations
    async bulkDeleteExpenses(expenseIds) {
        if (!Array.isArray(expenseIds) || expenseIds.length === 0) {
            this.showErrorMessage('No expenses selected for deletion');
            return;
        }

        if (!confirm(`Are you sure you want to delete ${expenseIds.length} expenses? This action cannot be undone.`)) {
            return;
        }

        try {
            this.showLoadingIndicator();
            
            // Try bulk delete API first
            if (window.apiService && window.apiService.batchDeleteExpenses) {
                try {
                    const response = await window.apiService.batchDeleteExpenses(expenseIds);
                    if (response && response.success) {
                        this.showSuccessMessage(`${expenseIds.length} expenses deleted successfully!`);
                        await this.loadData();
                        return;
                    }
                } catch (apiError) {
                    console.log('Bulk API not available, falling back to individual deletes:', apiError);
                }
            }

            // Fallback to individual deletes
            let deletedCount = 0;
            const errors = [];
            
            for (const id of expenseIds) {
                try {
                    if (window.apiService && window.apiService.deleteExpense) {
                        const response = await window.apiService.deleteExpense(id);
                        if (response && response.success) {
                            deletedCount++;
                        } else {
                            errors.push(`Failed to delete expense ${id}: ${response?.message || 'Unknown error'}`);
                        }
                    } else {
                        // Local deletion
                        this.expenses = this.expenses.filter(exp => exp.id != id);
                        deletedCount++;
                    }
                } catch (error) {
                    console.error(`Failed to delete expense ${id}:`, error);
                    errors.push(`Failed to delete expense ${id}: ${error.message}`);
                }
            }

            if (deletedCount > 0) {
                this.showSuccessMessage(`${deletedCount} of ${expenseIds.length} expenses deleted`);
                await this.loadData();
            }
            
            if (errors.length > 0) {
                console.error('Bulk delete errors:', errors);
                this.showErrorMessage(`Some deletions failed. Check console for details.`);
            }

        } catch (error) {
            this.showErrorMessage('Bulk delete failed: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    // Data import functionality
    async importData(file) {
        if (!file) {
            this.showErrorMessage('No file selected');
            return;
        }

        const allowedTypes = ['application/json', 'text/json'];
        if (!allowedTypes.includes(file.type)) {
            this.showErrorMessage('Please select a valid JSON file');
            return;
        }

        try {
            this.showLoadingIndicator();
            
            const text = await file.text();
            const data = JSON.parse(text);

            let importedCount = 0;
            const errors = [];

            // Import expenses
            if (data.expenses && Array.isArray(data.expenses)) {
                for (const expense of data.expenses) {
                    try {
                        if (window.apiService && window.apiService.createExpense) {
                            const response = await window.apiService.createExpense(expense);
                            if (response && response.success) {
                                importedCount++;
                            } else {
                                errors.push(`Failed to import expense: ${response?.message || 'Unknown error'}`);
                            }
                        } else {
                            // Local import
                            this.expenses.push({ ...expense, id: Date.now() + Math.random() });
                            importedCount++;
                        }
                    } catch (error) {
                        console.error('Failed to import expense:', error);
                        errors.push(`Failed to import expense: ${error.message}`);
                    }
                }
            }

            // Import clients
            if (data.clients && Array.isArray(data.clients)) {
                for (const client of data.clients) {
                    try {
                        if (window.apiService && window.apiService.createClient) {
                            const response = await window.apiService.createClient(client);
                            if (response && response.success) {
                                importedCount++;
                            }
                        } else {
                            // Local import
                            this.clients.push({ ...client, id: Date.now() + Math.random() });
                            importedCount++;
                        }
                    } catch (error) {
                        console.error('Failed to import client:', error);
                        errors.push(`Failed to import client: ${error.message}`);
                    }
                }
            }

            if (importedCount > 0) {
                this.showSuccessMessage(`Imported ${importedCount} items successfully!`);
                await this.loadData();
            }
            
            if (errors.length > 0) {
                console.error('Import errors:', errors);
                this.showErrorMessage(`Some imports failed. Check console for details.`);
            }
            
            if (importedCount === 0) {
                this.showErrorMessage('No valid data found in the file');
            }

        } catch (error) {
            this.showErrorMessage('Import failed: ' + error.message);
        } finally {
            this.hideLoadingIndicator();
        }
    }

    // Enhanced error handling
    handleGlobalError(error, context = 'Unknown') {
        console.error(`Error in ${context}:`, error);
        
        // Don't show multiple error messages for the same error
        const errorKey = `${context}_${error.message}`;
        const lastError = sessionStorage.getItem('lastError');
        const lastErrorTime = sessionStorage.getItem('lastErrorTime');
        const now = Date.now();
        
        if (lastError === errorKey && now - parseInt(lastErrorTime || '0') < 5000) {
            return; // Skip duplicate error within 5 seconds
        }
        
        sessionStorage.setItem('lastError', errorKey);
        sessionStorage.setItem('lastErrorTime', now.toString());
        
        // Show user-friendly error message
        let userMessage = 'An unexpected error occurred.';
        
        if (error.message?.includes('network') || error.message?.includes('fetch')) {
            userMessage = 'Network error. Please check your connection.';
        } else if (error.message?.includes('unauthorized') || error.message?.includes('401')) {
            userMessage = 'Session expired. Please login again.';
            setTimeout(() => this.logout(), 2000);
        } else if (error.message?.includes('forbidden') || error.message?.includes('403')) {
            userMessage = 'You do not have permission to perform this action.';
        } else if (error.message?.includes('not found') || error.message?.includes('404')) {
            userMessage = 'Requested resource not found.';
        }
        
        this.showErrorMessage(userMessage);
        
        // Report error to API if available
        if (window.apiService && window.apiService.reportError) {
            window.apiService.reportError(error, {
                context,
                timestamp: new Date().toISOString(),
                userAgent: navigator.userAgent,
                url: window.location.href
            }).catch(console.error);
        }
    }

    // Cleanup method to prevent memory leaks
    destroy() {
        // Remove all event listeners
        this.cleanup();
        
        // Clear intervals/timeouts
        if (this.autoSaveInterval) {
            clearInterval(this.autoSaveInterval);
        }
        
        // Clear references
        this.expenses = [];
        this.clients = [];
        this.invoices = [];
        this.categories = [];
        this.analytics = {};
        this.currentUser = null;
        
        console.log('ExpenseTrackerApp destroyed');
    }
}

// Enhanced CSS with better mobile support and animations
const enhancedStyle = document.createElement('style');
enhancedStyle.textContent = `
    /* Enhanced animations and transitions */
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    
    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
    }
    
    @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.5; }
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
    
    /* Modal enhancements */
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
        animation: fadeIn 0.3s ease;
    }
    
    .modal-overlay.modal-closing {
        animation: fadeIn 0.2s ease reverse;
    }
    
    .modal-content {
        background: white;
        border-radius: 12px;
        max-width: 600px;
        width: 90vw;
        max-height: 90vh;
        overflow-y: auto;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
        animation: fadeIn 0.3s ease;
    }
    
    .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 24px;
        border-bottom: 1px solid #e5e7eb;
        background: #f8f9fa;
        border-radius: 12px 12px 0 0;
    }
    
    .modal-header h3 {
        margin: 0;
        color: #1f2937;
        font-weight: 600;
    }
    
    .modal-close {
        background: none;
        border: none;
        font-size: 24px;
        cursor: pointer;
        color: #6b7280;
        padding: 4px;
        border-radius: 4px;
        transition: all 0.2s;
    }
    
    .modal-close:hover {
        background: #e5e7eb;
        color: #374151;
    }
    
    .modal-body {
        padding: 24px;
    }
    
    /* Connection indicator */
    .connection-indicator {
        transition: all 0.3s ease;
        font-weight: 500;
        border: none;
        cursor: default;
    }
    
    .connection-indicator.online {
        background: linear-gradient(135deg, #10B981, #059669);
        color: white;
        box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
    }
    
    .connection-indicator.offline {
        background: linear-gradient(135deg, #EF4444, #DC2626);
        color: white;
        box-shadow: 0 2px 8px rgba(239, 68, 68, 0.3);
        animation: pulse 2s infinite;
    }
    
    /* Form enhancements */
    .form {
        display: flex;
        flex-direction: column;
        gap: 20px;
    }
    
    .form-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    
    .form-group label {
        font-weight: 500;
        color: #374151;
        font-size: 14px;
    }
    
    .form-group input,
    .form-group select,
    .form-group textarea {
        padding: 12px 16px;
        border: 1px solid #d1d5db;
        border-radius: 8px;
        font-size: 14px;
        transition: all 0.2s;
        background: white;
    }
    
    .form-group input:focus,
    .form-group select:focus,
    .form-group textarea:focus {
        outline: none;
        border-color: #3B82F6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }
    
    .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
    }
    
    .form-actions {
        display: flex;
        gap: 12px;
        justify-content: flex-end;
        margin-top: 24px;
        padding-top: 20px;
        border-top: 1px solid #e5e7eb;
    }
    
    /* Button enhancements */
    .btn {
        padding: 12px 24px;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 500;
        font-size: 14px;
        transition: all 0.2s;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-width: 100px;
    }
    
    .btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }
    
    .btn-sm {
        padding: 8px 16px;
        font-size: 12px;
        min-width: auto;
    }
    
    .btn-block {
        width: 100%;
    }
    
    .btn-primary {
        background: linear-gradient(135deg, #3B82F6, #2563EB);
        color: white;
        box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
    }
    
    .btn-secondary {
        background: linear-gradient(135deg, #6B7280, #4B5563);
        color: white;
        box-shadow: 0 2px 8px rgba(107, 114, 128, 0.3);
    }
    
    .btn-success {
        background: linear-gradient(135deg, #10B981, #059669);
        color: white;
        box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
    }
    
    .btn-danger {
        background: linear-gradient(135deg, #EF4444, #DC2626);
        color: white;
        box-shadow: 0 2px 8px rgba(239, 68, 68, 0.3);
    }
    
    .btn-info {
        background: linear-gradient(135deg, #06B6D4, #0891B2);
        color: white;
        box-shadow: 0 2px 8px rgba(6, 182, 212, 0.3);
    }
    
    .btn:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
    }
    
    .btn:active:not(:disabled) {
        transform: translateY(0);
    }
    
    /* Card and list enhancements */
    .empty-state {
        text-align: center;
        padding: 60px 20px;
        color: #6b7280;
        background: #f8f9fa;
        border-radius: 12px;
        border: 2px dashed #d1d5db;
    }
    
    .empty-state i {
        margin-bottom: 20px;
        opacity: 0.7;
    }
    
    .empty-state h3 {
        margin: 0 0 8px 0;
        color: #374151;
    }
    
    .empty-state p {
        margin: 0 0 24px 0;
        color: #6b7280;
    }
    
    .analytics-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 20px;
        margin-bottom: 32px;
    }
    
    .analytics-card {
        background: linear-gradient(135deg, #ffffff, #f8f9fa);
        padding: 24px;
        border-radius: 12px;
        border: 1px solid #e2e8f0;
        display: flex;
        align-items: center;
        gap: 20px;
        transition: all 0.3s;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
    }
    
    .analytics-card:hover {
        transform: translateY(-4px);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
    }
    
    .card-icon {
        font-size: 28px;
        color: #3B82F6;
        background: rgba(59, 130, 246, 0.1);
        padding: 16px;
        border-radius: 12px;
    }
    
    .card-content h3 {
        margin: 0 0 8px 0;
        font-size: 14px;
        color: #6b7280;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    
    .analytics-number {
        font-size: 28px;
        font-weight: 700;
        color: #1f2937;
        margin: 0;
    }
    
    .summary-card {
        position: relative;
        overflow: hidden;
    }
    
    .summary-card.positive::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 4px;
        background: linear-gradient(90deg, #10B981, #059669);
    }
    
    .summary-card.negative::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 4px;
        background: linear-gradient(90deg, #EF4444, #DC2626);
    }
    
    .summary-card small {
        color: #6b7280;
        font-size: 12px;
    }
    
    /* List item enhancements */
    .expense-item, .client-item, .invoice-item {
        display: flex;
        align-items: center;
        gap: 20px;
        padding: 20px;
        border: 1px solid #e5e7eb;
        border-radius: 12px;
        margin-bottom: 16px;
        transition: all 0.3s;
        background: white;
        position: relative;
    }
    
    .expense-item:hover, .client-item:hover, .invoice-item:hover {
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
        transform: translateY(-2px);
        border-color: #3B82F6;
    }
    
    .expense-info, .client-info, .invoice-info {
        flex: 1;
        min-width: 0;
    }
    
    .expense-info h4, .client-info h4, .invoice-info h4 {
        margin: 0 0 8px 0;
        color: #1f2937;
        font-weight: 600;
        font-size: 16px;
    }
    
    .expense-description, .client-details p, .invoice-description {
        margin: 0 0 12px 0;
        color: #6b7280;
        font-size: 14px;
        line-height: 1.5;
    }
    
    .expense-meta {
        display: flex;
        gap: 16px;
        flex-wrap: wrap;
        font-size: 12px;
    }
    
    .expense-meta span {
        background: #f3f4f6;
        padding: 4px 8px;
        border-radius: 6px;
        color: #374151;
        font-weight: 500;
    }
    
    .expense-amount, .invoice-amount {
        font-size: 18px;
        font-weight: 700;
        color: #1f2937;
        text-align: right;
    }
    
    .expense-actions, .client-actions, .invoice-actions {
        display: flex;
        gap: 8px;
        align-items: center;
    }
    
    /* Status badges */
    .status-badge {
        padding: 6px 12px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    
    .status-paid {
        background: linear-gradient(135deg, #dcfce7, #bbf7d0);
        color: #166534;
        border: 1px solid #10b981;
    }
    
    .status-pending {
        background: linear-gradient(135deg, #fef3c7, #fde68a);
        color: #92400e;
        border: 1px solid #f59e0b;
    }
    
    .status-overdue {
        background: linear-gradient(135deg, #fee2e2, #fecaca);
        color: #991b1b;
        border: 1px solid #ef4444;
    }
    
    /* Settings panel */
    .settings-tabs {
        display: flex;
        border-bottom: 2px solid #e5e7eb;
        margin-bottom: 24px;
        background: #f8f9fa;
        border-radius: 8px 8px 0 0;
        overflow: hidden;
    }
    
    .tab-btn {
        padding: 16px 24px;
        background: none;
        border: none;
        cursor: pointer;
        border-bottom: 3px solid transparent;
        transition: all 0.2s;
        font-weight: 500;
        color: #6b7280;
        flex: 1;
    }
    
    .tab-btn:hover {
        background: #e5e7eb;
        color: #374151;
    }
    
    .tab-btn.active {
        border-bottom-color: #3B82F6;
        color: #3B82F6;
        background: white;
    }
    
    .settings-tab {
        display: none;
        padding: 24px;
        background: white;
        border-radius: 0 0 8px 8px;
    }
    
    .settings-tab.active {
        display: block;
        animation: fadeIn 0.3s ease;
    }
    
    .export-options {
        display: grid;
        gap: 20px;
    }
    
    .export-option {
        text-align: center;
        padding: 20px;
        border: 2px dashed #d1d5db;
        border-radius: 8px;
        transition: all 0.3s;
    }
    
    .export-option:hover {
        border-color: #3B82F6;
        background: #f8fafc;
    }
    
    .export-option small {
        display: block;
        margin-top: 8px;
        color: #6b7280;
    }
    
    /* Shortcuts */
    .shortcuts-list {
        display: grid;
        gap: 16px;
    }
    
    .shortcut-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        background: #f8fafc;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
    }
    
    .shortcut-item:hover {
        background: #f1f5f9;
    }
    
    kbd {
        background: linear-gradient(135deg, #374151, #1f2937);
        color: white;
        padding: 6px 10px;
        border-radius: 6px;
        font-size: 12px;
        font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace;
        font-weight: 500;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        margin: 0 2px;
    }
    
    /* Toast messages */
    .toast-message {
        animation: slideInRight 0.3s ease;
        border-radius: 8px;
        backdrop-filter: blur(10px);
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
    }
    
    .toast-content {
        display: flex;
        align-items: center;
        gap: 12px;
        flex: 1;
    }
    
    .toast-close {
        background: none;
        border: none;
        color: white;
        font-size: 20px;
        cursor: pointer;
        opacity: 0.8;
        padding: 4px;
        border-radius: 4px;
        transition: all 0.2s;
    }
    
    .toast-close:hover {
        opacity: 1;
        background: rgba(255, 255, 255, 0.2);
    }
    
    /* Responsive design */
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
            gap: 16px;
        }
        
        .expense-actions, .client-actions, .invoice-actions {
            width: 100%;
            justify-content: center;
        }
        
        .modal-content {
            margin: 10px;
            max-width: calc(100vw - 20px);
            max-height: calc(100vh - 20px);
        }
        
        .modal-header, .modal-body {
            padding: 16px;
        }
        
        .form-actions {
            flex-direction: column-reverse;
        }
        
        .btn {
            width: 100%;
            justify-content: center;
        }
        
        .settings-tabs {
            flex-direction: column;
        }
        
        .tab-btn {
            border-bottom: none;
            border-left: 3px solid transparent;
        }
        
        .tab-btn.active {
            border-left-color: #3B82F6;
            border-bottom: none;
        }
    }
    
    @media (max-width: 480px) {
        .modal-content {
            width: 95vw;
            margin: 5px;
        }
        
        .analytics-card {
            flex-direction: column;
            text-align: center;
        }
        
        .expense-meta {
            flex-direction: column;
            gap: 8px;
        }
        
        .btn-sm {
            padding: 6px 12px;
            font-size: 11px;
        }
    }
    
    /* Dark mode support */
    @media (prefers-color-scheme: dark) {
        [data-theme="auto"] .modal-content,
        [data-theme="dark"] .modal-content {
            background: #1f2937;
            color: white;
        }
        
        [data-theme="auto"] .modal-header,
        [data-theme="dark"] .modal-header {
            background: #111827;
            border-color: #374151;
        }
        
        [data-theme="auto"] .form-group input,
        [data-theme="auto"] .form-group select,
        [data-theme="auto"] .form-group textarea,
        [data-theme="dark"] .form-group input,
        [data-theme="dark"] .form-group select,
        [data-theme="dark"] .form-group textarea {
            background: #374151;
            border-color: #4b5563;
            color: white;
        }
        
        [data-theme="auto"] .analytics-card,
        [data-theme="dark"] .analytics-card {
            background: #374151;
            border-color: #4b5563;
        }
    }
    
    /* Print styles */
    @media print {
        .modal-overlay,
        .toast-message,
        .connection-indicator,
        .btn,
        .expense-actions,
        .client-actions,
        .invoice-actions {
            display: none !important;
        }
        
        .expense-item, .client-item, .invoice-item {
            break-inside: avoid;
            margin-bottom: 8px;
            box-shadow: none;
            border: 1px solid #ddd;
        }
    }
    
    /* Focus management for accessibility */
    .btn:focus,
    .form-group input:focus,
    .form-group select:focus,
    .form-group textarea:focus {
        outline: 2px solid #3B82F6;
        outline-offset: 2px;
    }
    
    /* Loading states */
    .btn.loading {
        position: relative;
        color: transparent;
    }
    
    .btn.loading::after {
        content: '';
        position: absolute;
        width: 16px;
        height: 16px;
        top: 50%;
        left: 50%;
        margin-left: -8px;
        margin-top: -8px;
        border: 2px solid #ffffff;
        border-radius: 50%;
        border-top-color: transparent;
        animation: spin 1s ease-in-out infinite;
    }
`;

// Replace the existing style
if (document.head.querySelector('style')) {
    document.head.removeChild(document.head.querySelector('style'));
}
document.head.appendChild(enhancedStyle);

// Enhanced keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Don't trigger shortcuts when typing in inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
    }
    
    // Ctrl/Cmd + S: Save current form
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        const activeForm = document.querySelector('form:focus-within');
        if (activeForm) {
            activeForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }
    }
    
    // Ctrl/Cmd + I: New invoice
    if ((e.ctrlKey || e.metaKey) && e.key === 'i') {
        e.preventDefault();
        if (window.app && window.app.showInvoiceForm) {
            window.app.showInvoiceForm();
        }
    }
    
    // Ctrl/Cmd + E: Export data
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        if (window.app && window.app.showExportOptions) {
            window.app.showExportOptions();
        }
    }
    
    // Ctrl/Cmd + /: Show keyboard shortcuts
    if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        if (window.app && window.app.showKeyboardShortcuts) {
            window.app.showKeyboardShortcuts();
        }
    }
    
    // F1: Show help
    if (e.key === 'F1') {
        e.preventDefault();
        if (window.app && window.app.showKeyboardShortcuts) {
            window.app.showKeyboardShortcuts();
        }
    }
});

// Enhanced error handlers
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    
    if (window.app && window.app.handleGlobalError) {
        window.app.handleGlobalError(event.error, 'Global Error');
    }
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    
    if (window.app && window.app.handleGlobalError) {
        window.app.handleGlobalError(new Error(event.reason), 'Promise Rejection');
    }
});

// Enhanced performance monitoring
if ('PerformanceObserver' in window) {
    try {
        const perfObserver = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
                if (entry.duration > 1000) {
                    console.warn(`Slow operation detected: ${entry.name} took ${entry.duration}ms`);
                    
                    // Report to app if available
                    if (window.app && window.app.trackPerformance) {
                        window.app.trackPerformance(entry.name, entry.startTime);
                    }
                }
            }
        });
        
        perfObserver.observe({ entryTypes: ['measure', 'navigation', 'paint'] });
    } catch (error) {
        console.log('Performance observer not supported:', error);
    }
}

// Service Worker registration for PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then((registration) => {
                console.log('SW registered: ', registration);
                
                // Listen for updates
                registration.addEventListener('updatefound', () => {
                    const newWorker = registration.installing;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            // New version available
                            if (window.app && window.app.showMessage) {
                                window.app.showMessage('New version available! Refresh to update.', 'info');
                            }
                        }
                    });
                });
            })
            .catch((registrationError) => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Initializing Enhanced Expense Tracker App...');
    
    try {
        // Global app instance
        window.app = new ExpenseTrackerApp();
        
        // Add cleanup on page unload
        window.addEventListener('beforeunload', () => {
            if (window.app && window.app.destroy) {
                window.app.destroy();
            }
        });
        
        console.log('✅ Enhanced Expense Tracker App initialized successfully!');
        console.log('🔗 Backend API:', window.apiService?.baseURL || 'Not configured');
        console.log('💾 Auto-save: Enabled');
        console.log('📱 PWA: Ready');
        console.log('⌨️  Keyboard shortcuts: Enabled');
        console.log('🔄 Offline support: Enabled');
        console.log('🎨 Enhanced UI: Enabled');
        console.log('🛡️  Error handling: Enhanced');
        
    } catch (error) {
        console.error('Failed to initialize app:', error);
        
        // Fallback error display
        document.body.innerHTML = `
            <div style="padding: 40px; text-align: center; font-family: sans-serif;">
                <h2 style="color: #ef4444;">Failed to Initialize App</h2>
                <p style="color: #6b7280;">Please refresh the page or check the console for more details.</p>
                <button onclick="window.location.reload()" style="padding: 12px 24px; background: #3b82f6; color: white; border: none; border-radius: 6px; cursor: pointer;">
                    Refresh Page
                </button>
            </div>
        `;
    }
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExpenseTrackerApp;
}
