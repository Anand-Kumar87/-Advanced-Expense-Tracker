class CurrencyManager {
    constructor() {
        this.currentCurrency = 'USD';
        this.exchangeRates = {};
        this.lastUpdate = null;
        console.log('✅ Currency Manager loaded');
    }

    async loadCurrentCurrency() {
        try {
            const response = await apiService.getCurrentCurrency();
            if (response.success) {
                this.currentCurrency = response.data.currency;
                console.log('✅ Current currency loaded:', this.currentCurrency);
                await this.updateExchangeRates();
            }
        } catch (error) {
            console.error('Failed to load current currency:', error);
        }
    }

    async updateExchangeRates() {
        try {
            const response = await apiService.getCurrencyRates(this.currentCurrency);
            if (response.success) {
                this.exchangeRates = response.data.rates;
                this.lastUpdate = new Date();
                console.log('✅ Exchange rates updated for:', this.currentCurrency);
                
                // Update all currency displays on page
                this.updateAllCurrencyDisplays();
            }
        } catch (error) {
            console.error('Failed to update exchange rates:', error);
        }
    }

       formatCurrency(amount, currency = this.currentCurrency) {
        try {
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: currency,
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            }).format(amount);
        } catch (error) {
            return `${currency} ${parseFloat(amount).toFixed(2)}`;
        }
    }

    async convertAmount(amount, fromCurrency, toCurrency) {
        try {
            if (fromCurrency === toCurrency) {
                return parseFloat(amount);
            }

            const response = await apiService.convertCurrency(amount, fromCurrency, toCurrency);
            if (response.success) {
                return response.data.convertedAmount;
            }
        } catch (error) {
            console.error('Currency conversion failed:', error);
        }
        
        return parseFloat(amount);
    }

    updateAllCurrencyDisplays() {
        // Update all elements with data-amount attribute
        const priceElements = document.querySelectorAll('[data-amount]');
        priceElements.forEach(async (element) => {
            const originalAmount = parseFloat(element.dataset.amount);
            const originalCurrency = element.dataset.currency || 'USD';
            
            if (originalCurrency !== this.currentCurrency) {
                const convertedAmount = await this.convertAmount(
                    originalAmount, 
                    originalCurrency, 
                    this.currentCurrency
                );
                element.textContent = this.formatCurrency(convertedAmount);
                element.dataset.currency = this.currentCurrency;
            } else {
                element.textContent = this.formatCurrency(originalAmount);
            }
        });

        // Update currency symbols
        const currencySymbols = document.querySelectorAll('.currency-symbol');
        currencySymbols.forEach(symbol => {
            symbol.textContent = this.currentCurrency;
        });

        console.log('✅ All currency displays updated to:', this.currentCurrency);
    }

    getCurrencySymbol(currency = this.currentCurrency) {
        const symbols = {
            'USD': '$', 'EUR': '€', 'GBP': '£', 'JPY': '¥',
            'INR': '₹', 'CNY': '¥', 'KRW': '₩', 'BRL': 'R$',
            'CAD': 'C$', 'AUD': 'A$'
        };
        return symbols[currency] || currency;
    }
}

window.currencyManager = new CurrencyManager();