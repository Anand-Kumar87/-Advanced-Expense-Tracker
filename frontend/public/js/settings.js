class SettingsManager {
    constructor() {
        this.settings = { currency: 'USD' };
        this.isAdmin = false;
        console.log('✅ Settings Manager loaded');
    }

    async checkAdminStatus() {
        try {
            // Check from current user object first
            if (window.currentUser && window.currentUser.role === 'admin') {
                this.isAdmin = true;
                console.log('✅ Admin status confirmed from currentUser');
                return true;
            }
            
            // Fallback: check from token
            const token = localStorage.getItem('authToken');
            if (token) {
                const payload = JSON.parse(atob(token.split('.')[1]));
                this.isAdmin = payload.role === 'admin';
                console.log('✅ Admin status from token:', this.isAdmin);
                return this.isAdmin;
            }
            
            console.log('❌ No admin access found');
            return false;
        } catch (error) {
            console.error('Failed to check admin status:', error);
            return false;
        }
    }

    async loadCurrentSettings() {
        try {
            const response = await apiService.getCurrentCurrency();
            if (response.success) {
                this.settings.currency = response.data.currency;
                console.log('✅ Current currency loaded:', this.settings.currency);
                return this.settings.currency;
            }
        } catch (error) {
            console.error('Failed to load current settings:', error);
            this.settings.currency = 'USD'; // fallback
        }
        return this.settings.currency;
    }

    async showSettingsPanel() {
        // Re-check admin status every time
        await this.checkAdminStatus();
        
        if (!this.isAdmin) {
            this.showNotification('Admin access required. Please login as admin.', 'error');
            return;
        }

        // Load current settings
        await this.loadCurrentSettings();

        console.log('🔧 Opening admin settings panel...');

        // Remove existing panel if any
        const existingPanel = document.getElementById('settings-panel');
        if (existingPanel) {
            existingPanel.remove();
        }

        const modal = document.createElement('div');
        modal.id = 'settings-panel';
        modal.innerHTML = `
            <div class="modal-overlay" onclick="this.parentElement.remove()">
                <div class="modal-content" onclick="event.stopPropagation()" style="max-width: 500px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding-bottom: 15px; border-bottom: 1px solid #eee;">
                        <h3 style="margin: 0; color: #4CAF50;">⚙️ Admin Settings</h3>
                        <button onclick="this.closest('.modal-overlay').parentElement.remove()" style="background: none; border: none; font-size: 24px; cursor: pointer; color: #666;">&times;</button>
                    </div>
                    <div>
                        <div style="margin-bottom: 20px;">
                            <label style="display: block; margin-bottom: 8px; font-weight: 500; color: #333;">Default Currency:</label>
                            <select id="admin-currency-select" onchange="settingsManager.updateCurrency(this.value)" style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 4px; font-size: 14px;">
                                <option value="USD" ${this.settings.currency === 'USD' ? 'selected' : ''}>USD - US Dollar</option>
                                <option value="EUR" ${this.settings.currency === 'EUR' ? 'selected' : ''}>EUR - Euro</option>
                                <option value="GBP" ${this.settings.currency === 'GBP' ? 'selected' : ''}>GBP - British Pound</option>
                                <option value="INR" ${this.settings.currency === 'INR' ? 'selected' : ''}>INR - Indian Rupee</option>
                                <option value="JPY" ${this.settings.currency === 'JPY' ? 'selected' : ''}>JPY - Japanese Yen</option>
                                <option value="CAD" ${this.settings.currency === 'CAD' ? 'selected' : ''}>CAD - Canadian Dollar</option>
                                <option value="AUD" ${this.settings.currency === 'AUD' ? 'selected' : ''}>AUD - Australian Dollar</option>
                            </select>
                        </div>
                        <div style="margin-bottom: 20px;">
                            <label style="display: block; margin-bottom: 8px; font-weight: 500; color: #333;">Exchange Rate Status:</label>
                            <div id="exchange-rate-status" style="padding: 10px; background: #f0f8ff; border: 1px solid #4CAF50; border-radius: 4px; font-size: 14px;">
                                Current: ${this.settings.currency}<br>
                                <small>Loading exchange rates...</small>
                            </div>
                        </div>
                        <div style="margin-bottom: 20px;">
                            <label style="display: block; margin-bottom: 8px; font-weight: 500; color: #333;">Admin Actions:</label>
                            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                                <button onclick="settingsManager.refreshRates()" class="btn btn-primary" style="flex: 1; padding: 8px 12px; background: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px;">
                                    🔄 Refresh Rates
                                </button>
                                <button onclick="settingsManager.testCurrency()" class="btn btn-secondary" style="flex: 1; padding: 8px 12px; background: #2196F3; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px;">
                                    💱 Test Currency
                                </button>
                                <button onclick="settingsManager.updateDashboard()" class="btn btn-secondary" style="flex: 1; padding: 8px 12px; background: #FF9800; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px;">
                                    📊 Update Dashboard
                                </button>
                            </div>
                        </div>
                        <div style="background: #f9f9f9; padding: 15px; border-radius: 4px; font-size: 12px; color: #666;">
                            <strong>Admin Info:</strong><br>
                            User: ${window.currentUser ? window.currentUser.email : 'Unknown'}<br>
                            Role: ${window.currentUser ? window.currentUser.role : 'Unknown'}<br>
                            Current Currency: ${this.settings.currency}<br>
                            Login Status: ${window.isLoggedIn ? 'Active' : 'Inactive'}
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Load exchange rates after panel is shown
        this.updateExchangeRateStatus();
        
        console.log('✅ Admin settings panel opened with currency:', this.settings.currency);
    }

    async updateCurrency(newCurrency) {
        try {
            console.log('💱 Updating currency to:', newCurrency);
            
            // Update settings on backend
            const response = await apiService.updateSettings({
                currency: newCurrency,
                timezone: 'UTC',
                date_format: 'YYYY-MM-DD'
            });
            
            if (response.success) {
                // Update local settings
                this.settings.currency = newCurrency;
                
                // Update currency manager if available
                if (window.currencyManager) {
                    window.currencyManager.currentCurrency = newCurrency;
                    await window.currencyManager.updateExchangeRates();
                }
                
                // Update the status display
                this.updateExchangeRateStatus();
                
                // Update dashboard with new currency
                await this.updateDashboard();
                
                this.showNotification(`Currency updated to ${newCurrency} successfully!`, 'success');
                console.log('✅ Currency updated successfully to:', newCurrency);
            } else {
                throw new Error(response.message || 'Failed to update currency');
            }
        } catch (error) {
            console.error('Failed to update currency:', error);
            this.showNotification('Failed to update currency: ' + error.message, 'error');
            
            // Revert the dropdown to previous value
            const dropdown = document.getElementById('admin-currency-select');
            if (dropdown) {
                dropdown.value = this.settings.currency;
            }
        }
    }

    async updateExchangeRateStatus() {
        const statusElement = document.getElementById('exchange-rate-status');
        if (statusElement) {
            try {
                statusElement.innerHTML = '🔄 Loading exchange rates...';
                
                const response = await apiService.getCurrencyRates(this.settings.currency);
                if (response.success) {
                    const rates = response.data.rates;
                    const sampleRates = Object.keys(rates).slice(0, 3).map(curr => 
                        `${curr}: ${rates[curr].toFixed(4)}`
                    ).join(', ');
                    
                    statusElement.innerHTML = `
                        ✅ Exchange rates loaded<br>
                        <small>Base: ${this.settings.currency}</small><br>
                        <small>Sample rates: ${sampleRates}</small><br>
                        <small>Updated: ${new Date().toLocaleTimeString()}</small>
                    `;
                } else {
                    statusElement.innerHTML = `
                        ❌ Failed to load exchange rates<br>
                        <small>Using ${this.settings.currency} as base currency</small>
                    `;
                }
            } catch (error) {
                statusElement.innerHTML = `
                    ❌ Exchange rate service unavailable<br>
                    <small>Current: ${this.settings.currency}</small>
                `;
            }
        }
    }

    async refreshRates() {
        this.showNotification('Refreshing exchange rates...', 'info');
        await this.updateExchangeRateStatus();
        await this.updateDashboard();
        this.showNotification('Exchange rates refreshed!', 'success');
    }

    async updateDashboard() {
        try {
            console.log('📊 Updating dashboard with new currency...');
            
            // Reload all data to get fresh analytics with new currency
            if (window.loadAllData) {
                await window.loadAllData();
            }
            
            // Update currency display in forms
            this.updateCurrencyInForms();
            
            console.log('✅ Dashboard updated with currency:', this.settings.currency);
        } catch (error) {
            console.error('Failed to update dashboard:', error);
        }
    }

    updateCurrencyInForms() {
        // Update expense form currency dropdown
        const expenseCurrencySelect = document.getElementById('expense-currency');
        if (expenseCurrencySelect) {
            expenseCurrencySelect.value = this.settings.currency;
        }
        
        // Update any currency displays
        const currencySymbols = document.querySelectorAll('.currency-symbol');
        currencySymbols.forEach(symbol => {
            symbol.textContent = this.settings.currency;
        });
    }

    async testCurrency() {
        const testAmount = 100;
        
        if (window.currencyManager) {
            const formatted = currencyManager.formatCurrency(testAmount, this.settings.currency);
            this.showNotification(`Currency test: ${formatted}`, 'info');
        } else {
            this.showNotification(`Currency test: ${this.settings.currency} ${testAmount.toFixed(2)}`, 'info');
        }
        
        // Test conversion
        try {
            const response = await apiService.convertCurrency(testAmount, 'USD', this.settings.currency);
            if (response.success) {
                const converted = response.data.convertedAmount;
                this.showNotification(`Conversion test: $${testAmount} = ${this.settings.currency} ${converted.toFixed(2)}`, 'success');
            }
        } catch (error) {
            console.error('Currency conversion test failed:', error);
        }
    }

    showNotification(message, type = 'info') {
        // Remove existing notifications
        const existingNotifications = document.querySelectorAll('.notification');
        existingNotifications.forEach(notif => notif.remove());
        
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <span>${message}</span>
            <button onclick="this.parentElement.remove()" style="background:none;border:none;color:inherit;font-size:18px;cursor:pointer;margin-left:10px;">&times;</button>
        `;
        
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 16px;
            border-radius: 4px;
            color: white;
            z-index: 1002;
            display: flex;
            align-items: center;
            gap: 10px;
            font-family: Arial, sans-serif;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : type === 'info' ? '#2196F3' : '#FF9800'};
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 4000);
    }
}

window.settingsManager = new SettingsManager();