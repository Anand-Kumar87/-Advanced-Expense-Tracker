class ExpenseTrackerApp {
    constructor() {
        this.isLoggedIn = false;
        this.currentUser = null;
        this.expenses = [];
        this.clients = [];
        
        this.init();
    }

    async init() {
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
    }

    async loadUserData() {
        try {
            const token = localStorage.getItem('authToken');
            if (token) {
                // Decode JWT to get user info
                const payload = JSON.parse(atob(token.split('.')[1]));
                this.currentUser = payload;
            }
        } catch (error) {
            console.error('Failed to load user data:', error);
            this.logout();
        }
    }

    initializeUI() {
        // Add login/logout buttons
        this.createAuthButtons();
        
        // Add currency selector for admin
        if (this.currentUser?.role === 'admin') {
            this.createAdminControls();
        }

        // Add expense form handlers
        this.initializeExpenseForm();
        
        // Add client form handlers
        this.initializeClientForm();
    }

    createAuthButtons() {
        const authContainer = document.getElementById('auth-container') || this.createAuthContainer();
        
        if (this.isLoggedIn) {
            authContainer.innerHTML = `
                <span>Welcome, ${this.currentUser?.email || 'User'}</span>
                <button onclick="app.logout()" class="btn btn-secondary">Logout</button>
                ${this.currentUser?.role === 'admin' ? '<button onclick="settingsManager.showSettingsPanel()" class="btn btn-primary">Settings</button>' : ''}
            `;
        } else {
            authContainer.innerHTML = `
                <button onclick="app.showLoginForm()" class="btn btn-primary">Login</button>
                <button onclick="app.showRegisterForm()" class="btn btn-secondary">Register</button>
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
                <button onclick="settingsManager.showSettingsPanel()" class="btn btn-primary">Currency Settings</button>
                <div class="currency-info">
                    Current Currency: <span class="currency-symbol">${currencyManager.currentCurrency}</span>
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
        try {
            // Load expenses
            const expensesResponse = await apiService.getExpenses();
            if (expensesResponse.success) {
                this.expenses = expensesResponse.data;
                this.displayExpenses();
            }

            // Load clients
            const clientsResponse = await apiService.getClients();
            if (clientsResponse.success) {
                this.clients = clientsResponse.data;
                this.displayClients();
            }

            // Load analytics
            const analyticsResponse = await apiService.getAnalytics();
            if (analyticsResponse.success) {
                this.displayAnalytics(analyticsResponse.data);
            }

        } catch (error) {
            console.error('Failed to load data:', error);
        }
    }

    displayExpenses() {
        const container = document.getElementById('expenses-container');
        if (!container) return;

        if (this.expenses.length === 0) {
            container.innerHTML = '<p>No expenses found. Add your first expense!</p>';
            return;
        }

        container.innerHTML = `
            <div class="expenses-list">
                ${this.expenses.map(expense => `
                    <div class="expense-item" data-id="${expense.id}">
                        <div class="expense-info">
                            <h4>${expense.title}</h4>
                            <p>${expense.description || 'No description'}</p>
                            <small>Category: ${expense.category || 'Uncategorized'}</small>
                            <small>Date: ${new Date(expense.date).toLocaleDateString()}</small>
                        </div>
                        <div class="expense-amount" data-amount="${expense.amount}" data-currency="${expense.currency}">
                            ${currencyManager.formatCurrency(expense.amount, expense.currency)}
                        </div>
                        <div class="expense-actions">
                            <button onclick="app.editExpense(${expense.id})" class="btn btn-sm">Edit</button>
                            <button onclick="app.deleteExpense(${expense.id})" class="btn btn-sm btn-danger">Delete</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;

        // Update currency display
        currencyManager.updateAllPricesOnPage();
    }

    displayClients() {
        const container = document.getElementById('clients-container');
        if (!container) return;

        if (this.clients.length === 0) {
            container.innerHTML = '<p>No clients found. Add your first client!</p>';
            return;
        }

        container.innerHTML = `
            <div class="clients-list">
                ${this.clients.map(client => `
                    <div class="client-item" data-id="${client.id}">
                        <div class="client-info">
                            <h4>${client.name}</h4>
                            <p>Email: ${client.email || 'Not provided'}</p>
                            <p>Phone: ${client.phone || 'Not provided'}</p>
                            <p>Address: ${client.address || 'Not provided'}</p>
                        </div>
                        <div class="client-actions">
                            <button onclick="app.editClient(${client.id})" class="btn btn-sm">Edit</button>
                            <button onclick="app.deleteClient(${client.id})" class="btn btn-sm btn-danger">Delete</button>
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
                    <h3>Total Expenses</h3>
                    <p class="analytics-number">${analytics.total_expenses}</p>
                </div>
                <div class="analytics-card">
                    <h3>Total Amount</h3>
                    <p class="analytics-number" data-amount="${analytics.total_amount}" data-currency="${currencyManager.currentCurrency}">
                        ${currencyManager.formatCurrency(analytics.total_amount)}
                    </p>
                </div>
                <div class="analytics-card">
                    <h3>Total Clients</h3>
                    <p class="analytics-number">${analytics.total_clients}</p>
                </div>
            </div>
        `;
    }

    initializeExpenseForm() {
        const form = document.getElementById('expense-form');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = new FormData(form);
            const expense = {
                title: formData.get('title'),
                amount: parseFloat(formData.get('amount')),
                currency: formData.get('currency') || currencyManager.currentCurrency,
                category: formData.get('category'),
                description: formData.get('description'),
                date: formData.get('date')
            };

            try {
                const response = await apiService.createExpense(expense);
                if (response.success) {
                    settingsManager.showSuccessMessage('Expense added successfully!');
                    form.reset();
                    await this.loadData(); // Reload data
                }
            } catch (error) {
                settingsManager.showErrorMessage('Failed to add expense');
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
                address: formData.get('address')
            };

            try {
                const response = await apiService.createClient(client);
                if (response.success) {
                    settingsManager.showSuccessMessage('Client added successfully!');
                    form.reset();
                    await this.loadData(); // Reload data
                }
            } catch (error) {
                settingsManager.showErrorMessage('Failed to add client');
            }
        });
    }

    async login(email, password) {
        try {
            const response = await apiService.login(email, password);
            if (response.success) {
                this.isLoggedIn = true;
                this.currentUser = response.data.user;
                settingsManager.showSuccessMessage('Login successful!');
                
                // Reload page or redirect
                window.location.reload();
            }
        } catch (error) {
            settingsManager.showErrorMessage('Login failed: ' + error.message);
        }
    }

    logout() {
        apiService.logout();
        this.isLoggedIn = false;
        this.currentUser = null;
        window.location.reload();
    }

    showLoginForm() {
        // Create simple login modal
        const modal = document.createElement('div');
        modal.innerHTML = `
            <div class="modal-overlay" onclick="this.parentElement.remove()">
                <div class="modal-content" onclick="event.stopPropagation()">
                    <h3>Login</h3>
                    <form id="login-form">
                        <input type="email" name="email" placeholder="Email" required>
                        <input type="password" name="password" placeholder="Password" required>
                        <button type="submit">Login</button>
                        <button type="button" onclick="this.closest('.modal-overlay').parentElement.remove()">Cancel</button>
                    </form>
                    <p><small>Demo: admin@example.com / admin123</small></p>
                </div>
            </div>
        `;
        
        modal.querySelector('#login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            await this.login(formData.get('email'), formData.get('password'));
            modal.remove();
        });
        
        document.body.appendChild(modal);
    }

    showRegisterForm() {
        // Similar to login form but for registration
        const modal = document.createElement('div');
        modal.innerHTML = `
            <div class="modal-overlay" onclick="this.parentElement.remove()">
                <div class="modal-content" onclick="event.stopPropagation()">
                    <h3>Register</h3>
                    <form id="register-form">
                        <input type="text" name="name" placeholder="Full Name" required>
                        <input type="email" name="email" placeholder="Email" required>
                        <input type="password" name="password" placeholder="Password" required>
                        <button type="submit">Register</button>
                        <button type="button" onclick="this.closest('.modal-overlay').parentElement.remove()">Cancel</button>
                    </form>
                </div>
            </div>
        `;
        
        modal.querySelector('#register-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            
            try {
                const response = await apiService.register(
                    formData.get('name'),
                    formData.get('email'),
                    formData.get('password')
                );
                
                if (response.success) {
                    settingsManager.showSuccessMessage('Registration successful! Please login.');
                    modal.remove();
                }
            } catch (error) {
                settingsManager.showErrorMessage('Registration failed: ' + error.message);
            }
        });
        
        document.body.appendChild(modal);
    }
}

// Global app instance
window.app = new ExpenseTrackerApp();
