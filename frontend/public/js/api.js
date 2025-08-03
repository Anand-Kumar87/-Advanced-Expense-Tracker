class ApiService {
    constructor() {
        this.baseURL = window.location.hostname.includes('onrender.com') 
            ? `${window.location.protocol}//${window.location.hostname}/api`
            : 'http://localhost:5000/api';
        this.token = localStorage.getItem('authToken');
        this.isOnline = true;
        this.requestQueue = [];
        this.retryAttempts = 3;
        this.retryDelay = 1000;
        
        console.log('🔧 API Service initialized with base URL:', this.baseURL);
    }

    setToken(token) {
        this.token = token;
        localStorage.setItem('authToken', token);
        console.log('🔑 Auth token updated');
    }

    removeToken() {
        this.token = null;
        localStorage.removeItem('authToken');
        console.log('🔑 Auth token removed');
    }

    async request(endpoint, options = {}, retryCount = 0) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...(this.token && { 'Authorization': `Bearer ${this.token}` })
            },
            ...options
        };

        console.log(`🔄 API Request [${retryCount + 1}/${this.retryAttempts}]:`, url, config);

        try {
            const response = await fetch(url, config);
            
            console.log('📡 API Response Status:', response.status, response.statusText);
            
            // Handle different response types
            const contentType = response.headers.get('content-type');
            let data;

            if (contentType && contentType.includes('application/json')) {
                const text = await response.text();
                if (text) {
                    try {
                        data = JSON.parse(text);
                    } catch (parseError) {
                        console.error('❌ JSON Parse Error:', parseError);
                        throw new Error('Invalid JSON response from server');
                    }
                } else {
                    throw new Error('Empty response from server');
                }
            } else if (contentType && contentType.includes('text/csv')) {
                // Handle CSV downloads
                const blob = await response.blob();
                const downloadUrl = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.download = this.getFilenameFromResponse(response) || 'export.csv';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(downloadUrl);
                return { success: true, message: 'File downloaded successfully' };
            } else {
                const text = await response.text();
                console.error('❌ Non-JSON Response:', text);
                throw new Error('Server returned non-JSON response');
            }

            console.log('✅ API Response Data:', data);

            if (!response.ok) {
                // Handle specific HTTP errors
                if (response.status === 401) {
                    this.removeToken();
                    throw new Error('Authentication required. Please login again.');
                } else if (response.status === 403) {
                    throw new Error('Access denied. Insufficient permissions.');
                } else if (response.status === 404) {
                    throw new Error('Resource not found.');
                } else if (response.status === 429) {
                    throw new Error('Too many requests. Please try again later.');
                } else if (response.status >= 500) {
                    throw new Error('Server error. Please try again later.');
                }
                
                throw new Error(data.message || `HTTP ${response.status}: ${response.statusText}`);
            }

            this.isOnline = true;
            return data;

        } catch (error) {
                        console.error(`❌ API Request failed [${retryCount + 1}/${this.retryAttempts}]:`, error);
            
            // Handle network errors with retry logic
            if (error.name === 'TypeError' && error.message.includes('fetch')) {
                this.isOnline = false;
                
                if (retryCount < this.retryAttempts - 1) {
                    console.log(`🔄 Retrying request in ${this.retryDelay}ms...`);
                    await this.delay(this.retryDelay);
                    return this.request(endpoint, options, retryCount + 1);
                }
                
                throw new Error('Cannot connect to server. Please check your internet connection and try again.');
            }
            
            // Handle JSON parsing errors
            if (error.message.includes('Unexpected end of JSON input') || error.message.includes('Invalid JSON')) {
                if (retryCount < this.retryAttempts - 1) {
                    await this.delay(this.retryDelay);
                    return this.request(endpoint, options, retryCount + 1);
                }
                throw new Error('Server returned invalid response. Please try again.');
            }
            
            // Handle authentication errors
            if (error.message.includes('token') || error.message.includes('Unauthorized') || error.message.includes('403')) {
                this.removeToken();
                if (window.location.pathname !== '/index.html') {
                    window.location.href = '/index.html';
                }
            }
            
            throw error;
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getFilenameFromResponse(response) {
        const disposition = response.headers.get('Content-Disposition');
        if (disposition && disposition.includes('filename=')) {
            return disposition.split('filename=')[1].replace(/"/g, '');
        }
        return null;
    }

    // Test connection method
    async testConnection() {
        try {
            console.log('🧪 Testing API connection...');
            const response = await fetch(`${this.baseURL}/health`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            console.log('🔍 Health check response:', response.status, response.statusText);
            
            if (response.ok) {
                const data = await response.json();
                console.log('✅ Health check data:', data);
                this.isOnline = true;
                return { success: true, data };
            } else {
                this.isOnline = false;
                return { success: false, error: `HTTP ${response.status}` };
            }
        } catch (error) {
            console.error('❌ Connection test failed:', error);
            this.isOnline = false;
            return { success: false, error: error.message };
        }
    }

    // Authentication methods
    async login(email, password) {
        try {
            console.log('🔐 Attempting login for:', email);
            
            const response = await this.request('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, password })
            });
            
            if (response.success && response.data && response.data.token) {
                this.setToken(response.data.token);
                console.log('✅ Login successful');
                return response;
            } else {
                throw new Error(response.message || 'Login failed - no token received');
            }
        } catch (error) {
            console.error('❌ Login error:', error);
            throw error;
        }
    }

    async register(name, email, password) {
        try {
            console.log('📝 Attempting registration for:', email);
            
            const response = await this.request('/auth/register', {
                method: 'POST',
                body: JSON.stringify({ name, email, password })
            });
            
            console.log('✅ Registration response:', response);
            return response;
        } catch (error) {
            console.error('❌ Registration error:', error);
            throw error;
        }
    }

    logout() {
        console.log('👋 Logging out...');
        this.removeToken();
        window.location.href = '/index.html';
    }

    // Expense methods
    async getExpenses() {
        return this.request('/expenses');
    }

    async createExpense(expense) {
        return this.request('/expenses', {
            method: 'POST',
            body: JSON.stringify(expense)
        });
    }

    async updateExpense(id, expense) {
        return this.request(`/expenses/${id}`, {
            method: 'PUT',
            body: JSON.stringify(expense)
        });
    }

    async deleteExpense(id) {
        return this.request(`/expenses/${id}`, {
            method: 'DELETE'
        });
    }

    // Client methods
    async getClients() {
        return this.request('/clients');
    }

    async createClient(client) {
        return this.request('/clients', {
            method: 'POST',
            body: JSON.stringify(client)
        });
    }

    async updateClient(id, client) {
        return this.request(`/clients/${id}`, {
            method: 'PUT',
            body: JSON.stringify(client)
        });
    }

    async deleteClient(id) {
        return this.request(`/clients/${id}`, {
            method: 'DELETE'
        });
    }

    // Invoice methods
    async getInvoices() {
        return this.request('/invoices');
    }

    async createInvoice(invoice) {
        return this.request('/invoices', {
            method: 'POST',
            body: JSON.stringify(invoice)
        });
    }

    async updateInvoiceStatus(id, status) {
        return this.request(`/invoices/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
        });
    }

    async deleteInvoice(id) {
        return this.request(`/invoices/${id}`, {
            method: 'DELETE'
        });
    }

    // Category methods
    async getCategories() {
        return this.request('/categories');
    }

    async createCategory(category) {
        return this.request('/categories', {
            method: 'POST',
            body: JSON.stringify(category)
        });
    }

    async updateCategory(id, category) {
        return this.request(`/categories/${id}`, {
            method: 'PUT',
            body: JSON.stringify(category)
        });
    }

    async deleteCategory(id) {
        return this.request(`/categories/${id}`, {
            method: 'DELETE'
        });
    }

    // Currency methods
    async getCurrencyRates(baseCurrency = 'USD') {
        return this.request(`/currency/rates/${baseCurrency}`);
    }

    async convertCurrency(amount, fromCurrency, toCurrency) {
        return this.request('/currency/convert', {
            method: 'POST',
            body: JSON.stringify({ amount, fromCurrency, toCurrency })
        });
    }

    async getSupportedCurrencies() {
        return this.request('/currency/supported');
    }

    // Settings methods
    async getSettings() {
        return this.request('/settings');
    }

    async updateSettings(settings) {
        return this.request('/settings', {
            method: 'PUT',
            body: JSON.stringify(settings)
        });
    }

    async getCurrentCurrency() {
        return this.request('/settings/currency');
    }

    // Export methods
    async exportExpensesCSV(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        
        return this.request(`/export/expenses/csv?${params}`);
    }

    async exportClientsCSV() {
        return this.request('/export/clients/csv');
    }

    async getExpenseReport(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        
        return this.request(`/export/report?${params}`);
    }

    // Email methods
    async sendExpenseReport(email, startDate, endDate) {
        return this.request('/email/report', {
            method: 'POST',
            body: JSON.stringify({ email, start_date: startDate, end_date: endDate })
        });
    }

    async sendInvoice(invoiceId) {
        return this.request(`/email/invoice/${invoiceId}`, {
            method: 'POST'
        });
    }

    // Analytics methods
    async getAnalytics() {
        return this.request('/analytics');
    }

    async getDashboardStats() {
        return this.request('/analytics/dashboard');
    }

    async getCategoryBreakdown(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        
        return this.request(`/analytics/categories?${params}`);
    }

    async getMonthlyTrends(months = 12) {
        return this.request(`/analytics/trends?months=${months}`);
    }

    // Health check
    async healthCheck() {
        return this.request('/health');
    }

    // Get connection status
    getConnectionStatus() {
        return this.isOnline;
    }

    // Batch operations
    async batchCreateExpenses(expenses) {
        return this.request('/expenses/batch', {
            method: 'POST',
            body: JSON.stringify({ expenses })
        });
    }

    async batchDeleteExpenses(expenseIds) {
        return this.request('/expenses/batch', {
            method: 'DELETE',
            body: JSON.stringify({ ids: expenseIds })
        });
    }

    // File upload methods
    async uploadReceipt(expenseId, file) {
        const formData = new FormData();
        formData.append('receipt', file);
        
        return this.request(`/expenses/${expenseId}/receipt`, {
            method: 'POST',
            headers: {
                ...(this.token && { 'Authorization': `Bearer ${this.token}` })
            },
            body: formData
        });
    }

    // Search methods
    async searchExpenses(query, filters = {}) {
        const params = new URLSearchParams();
        params.append('q', query);
        
        Object.entries(filters).forEach(([key, value]) => {
            if (value) params.append(key, value);
        });
        
        return this.request(`/expenses/search?${params}`);
    }

    async searchClients(query) {
        return this.request(`/clients/search?q=${encodeURIComponent(query)}`);
    }

    // Utility methods
    async getServerInfo() {
        return this.request('/');
    }

    async getApiDocumentation() {
        return this.request('/');
    }

    // Error reporting
    async reportError(error, context) {
        try {
            return this.request('/errors/report', {
                method: 'POST',
                body: JSON.stringify({
                    error: error.message,
                    stack: error.stack,
                    context,
                    timestamp: new Date().toISOString(),
                    userAgent: navigator.userAgent,
                    url: window.location.href
                })
            });
        } catch (reportError) {
            console.error('Failed to report error:', reportError);
        }
    }
}

// Global API service instance
window.apiService = new ApiService();

// Auto-test connection on load
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(async () => {
        const result = await window.apiService.testConnection();
        console.log('🔌 Initial connection test:', result);
        
        // Dispatch custom event for connection status
        window.dispatchEvent(new CustomEvent('apiConnectionStatus', {
            detail: { connected: result.success, data: result.data }
        }));
    }, 1000);
});

// Handle online/offline events
window.addEventListener('online', () => {
    console.log('🌐 Browser is online');
    window.apiService.testConnection();
});

window.addEventListener('offline', () => {
    console.log('📴 Browser is offline');
    window.apiService.isOnline = false;
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ApiService;
}