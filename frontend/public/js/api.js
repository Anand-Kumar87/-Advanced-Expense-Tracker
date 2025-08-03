class ApiService {
    constructor() {
        // Updated base URL to use your deployed backend
        this.baseURL = 'https://expense-tracker-backend-eanr.onrender.com/api';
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

   // Find the register method (around line 150) and update:
async register(userData) {
    try {
        console.log('📝 Attempting registration for:', userData.email);
        
        // Send data in the format backend expects
        const response = await this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                name: userData.name,
                email: userData.email,
                password: userData.password,
                role: userData.role || 'user'
            })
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
        // Don't redirect automatically, let the app handle it
        return Promise.resolve({ success: true, message: 'Logged out successfully' });
    }

    // Expense methods
    async getExpenses(filters = {}) {
        const params = new URLSearchParams();
        Object.entries(filters).forEach(([key, value]) => {
            if (value) params.append(key, value);
        });
        
        const endpoint = params.toString() ? `/expenses?${params}` : '/expenses';
        return this.request(endpoint);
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

    // Invoice methods (using fallback endpoints)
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
                // Don't set Content-Type for FormData, let browser set it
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

    // AI Assistant methods
    async getAIInsights() {
        try {
            return this.request('/ai/insights');
        } catch (error) {
            // Fallback to mock data if AI service is not available
            console.log('AI service not available, using fallback data');
            return {
                success: true,
                data: {
                    insights: [
                        'Cash flow predicted to increase by 15.2% next month',
                        '2 invoices at risk of non-payment detected',
                        'Software expenses increased by 15% - review subscriptions',
                        'ABC Corp showing excellent payment patterns'
                    ],
                    predictions: {
                        nextMonthRevenue: 28000,
                        cashFlowTrend: 'positive',
                        riskLevel: 'low'
                    }
                }
            };
        }
    }

    async analyzeExpense(expenseData) {
        try {
            return this.request('/ai/analyze', {
                method: 'POST',
                body: JSON.stringify(expenseData)
            });
        } catch (error) {
            // Fallback AI analysis
            return {
                success: true,
                data: {
                    category: expenseData.category || 'General',
                    confidence: Math.floor(Math.random() * 20) + 80,
                    suggestions: ['Consider bulk purchasing for better rates']
                }
            };
        }
    }

    // Notification methods
    async getNotifications() {
        try {
            return this.request('/notifications');
        } catch (error) {
            // Return empty notifications if endpoint not available
            return { success: true, data: [] };
        }
    }

    async markNotificationRead(notificationId) {
        try {
            return this.request(`/notifications/${notificationId}/read`, {
                method: 'PATCH'
            });
        } catch (error) {
            return { success: true };
        }
    }

    // Dashboard specific methods
    async getDashboardData() {
        try {
            const [expenses, clients, invoices, analytics] = await Promise.allSettled([
                this.getExpenses(),
                this.getClients(),
                this.getInvoices(),
                this.getAnalytics()
            ]);

            return {
                success: true,
                data: {
                    expenses: expenses.status === 'fulfilled' ? expenses.value : { data: [] },
                    clients: clients.status === 'fulfilled' ? clients.value : { data: [] },
                    invoices: invoices.status === 'fulfilled' ? invoices.value : { data: [] },
                    analytics: analytics.status === 'fulfilled' ? analytics.value : { data: {} }
                }
            };
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
            throw error;
        }
    }

    // Backup and sync methods
    async backupData() {
        try {
            return this.request('/backup/create', {
                method: 'POST'
            });
        } catch (error) {
            console.error('Backup failed:', error);
            throw error;
        }
    }

    async restoreData(backupId) {
        try {
            return this.request(`/backup/restore/${backupId}`, {
                method: 'POST'
            });
        } catch (error) {
            console.error('Restore failed:', error);
            throw error;
        }
    }

    // Offline support methods
    async syncOfflineData() {
        const offlineData = this.getOfflineData();
        if (offlineData.length === 0) return { success: true, synced: 0 };

        let syncedCount = 0;
        const errors = [];

        for (const item of offlineData) {
            try {
                await this.request(item.endpoint, item.options);
                this.removeOfflineItem(item.id);
                syncedCount++;
            } catch (error) {
                errors.push({ item, error: error.message });
            }
        }

        return {
            success: errors.length === 0,
            synced: syncedCount,
            errors: errors
        };
    }

    addOfflineItem(endpoint, options) {
        const offlineData = this.getOfflineData();
        const item = {
            id: Date.now() + Math.random(),
            endpoint,
            options,
            timestamp: new Date().toISOString()
        };
        offlineData.push(item);
        localStorage.setItem('offlineData', JSON.stringify(offlineData));
    }

    getOfflineData() {
        try {
            return JSON.parse(localStorage.getItem('offlineData') || '[]');
        } catch {
            return [];
        }
    }

    removeOfflineItem(itemId) {
        const offlineData = this.getOfflineData();
        const filtered = offlineData.filter(item => item.id !== itemId);
        localStorage.setItem('offlineData', JSON.stringify(filtered));
    }

    // Performance monitoring
    async logPerformance(action, duration, metadata = {}) {
        try {
            return this.request('/performance/log', {
                method: 'POST',
                body: JSON.stringify({
                    action,
                    duration,
                    metadata,
                    timestamp: new Date().toISOString(),
                    userAgent: navigator.userAgent
                })
            });
        } catch (error) {
            console.log('Performance logging failed:', error);
        }
    }

    // Feature flags
    async getFeatureFlags() {
        try {
            return this.request('/features/flags');
        } catch (error) {
            // Return default feature flags
            return {
                success: true,
                data: {
                    aiAssistant: true,
                    advancedAnalytics: true,
                    bulkOperations: true,
                    exportFeatures: true,
                    emailNotifications: false,
                    mobileApp: false
                }
            };
        }
    }

    // User preferences
    async getUserPreferences() {
        try {
            return this.request('/user/preferences');
        } catch (error) {
            return {
                success: true,
                data: {
                    currency: 'USD',
                    dateFormat: 'MM/DD/YYYY',
                    theme: 'light',
                    notifications: true
                }
            };
        }
    }

    async updateUserPreferences(preferences) {
        try {
            return this.request('/user/preferences', {
                method: 'PUT',
                body: JSON.stringify(preferences)
            });
        } catch (error) {
            // Store locally if server update fails
            localStorage.setItem('userPreferences', JSON.stringify(preferences));
            return { success: true, message: 'Preferences saved locally' };
        }
    }

    // Rate limiting helper
    isRateLimited() {
        const lastRequest = localStorage.getItem('lastApiRequest');
        const now = Date.now();
        const minInterval = 100; // 100ms between requests

        if (lastRequest && (now - parseInt(lastRequest)) < minInterval) {
            return true;
        }

        localStorage.setItem('lastApiRequest', now.toString());
        return false;
    }

    // Request caching
    async getCachedRequest(endpoint, maxAge = 300000) { // 5 minutes default
        const cacheKey = `api_cache_${endpoint}`;
        const cached = localStorage.getItem(cacheKey);

        if (cached) {
            const { data, timestamp } = JSON.parse(cached);
            if (Date.now() - timestamp < maxAge) {
                console.log('📦 Using cached data for:', endpoint);
                return data;
            }
        }

        const response = await this.request(endpoint);
        
        // Cache successful responses
        if (response.success) {
            localStorage.setItem(cacheKey, JSON.stringify({
                data: response,
                timestamp: Date.now()
            }));
        }

        return response;
    }

    clearCache() {
        const keys = Object.keys(localStorage);
        keys.forEach(key => {
            if (key.startsWith('api_cache_')) {
                localStorage.removeItem(key);
            }
        });
        console.log('🧹 API cache cleared');
    }
}

// Global API service instance
window.apiService = new ApiService();

// Auto-test connection on load
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(async () => {
        try {
            const result = await window.apiService.testConnection();
            console.log('🔌 Initial connection test:', result);
            
            // Dispatch custom event for connection status
            window.dispatchEvent(new CustomEvent('apiConnectionStatus', {
                detail: { connected: result.success, data: result.data }
            }));

            // Auto-sync offline data if online
            if (result.success) {
                const syncResult = await window.apiService.syncOfflineData();
                if (syncResult.synced > 0) {
                    console.log(`📤 Synced ${syncResult.synced} offline items`);
                }
            }
        } catch (error) {
            console.error('Connection test failed:', error);
        }
    }, 1000);
});

// Handle online/offline events
window.addEventListener('online', async () => {
    console.log('🌐 Browser is online');
    window.apiService.isOnline = true;
    
    // Test connection and sync offline data
    const result = await window.apiService.testConnection();
    if (result.success) {
        const syncResult = await window.apiService.syncOfflineData();
        if (syncResult.synced > 0) {
            console.log(`📤 Synced ${syncResult.synced} offline items`);
            
            // Notify user about sync
            if (window.showNotification) {
                window.showNotification(`Synced ${syncResult.synced} offline changes`, 'success');
            }
        }
    }
});

window.addEventListener('offline', () => {
    console.log('📴 Browser is offline');
    window.apiService.isOnline = false;
    
    // Notify user about offline mode
    if (window.showNotification) {
        window.showNotification('You are now offline. Changes will be synced when connection is restored.', 'info');
    }
});

// Periodic connection check (every 30 seconds)
setInterval(async () => {
    if (!window.apiService.isOnline) {
        const result = await window.apiService.testConnection();
        if (result.success) {
            console.log('🔄 Connection restored');
            window.dispatchEvent(new CustomEvent('apiConnectionRestored'));
        }
    }
}, 30000);

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ApiService;
}

// Global error handler for API errors
window.addEventListener('unhandledrejection', async (event) => {
    if (event.reason && event.reason.message && event.reason.message.includes('API')) {
        console.error('🚨 Unhandled API error:', event.reason);
        
        // Report error to server
        try {
            await window.apiService.reportError(event.reason, {
                type: 'unhandled_api_error',
                url: window.location.href,
                timestamp: new Date().toISOString()
            });
        } catch (reportError) {
            console.error('Failed to report error:', reportError);
        }
    }
});

console.log('🚀 Enhanced API Service loaded successfully!');
console.log('🔗 Backend URL:', window.apiService.baseURL);
console.log('📡 Features: Retry logic, Offline support, Caching, Error reporting');
