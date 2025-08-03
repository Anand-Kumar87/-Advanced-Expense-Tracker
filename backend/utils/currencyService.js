const axios = require('axios');

class CurrencyService {
    constructor() {
        this.baseURL = 'https://api.exchangerate-api.com/v4/latest';
        this.fallbackURL = 'https://api.fixer.io/latest';
        this.cache = new Map();
        this.cacheTimeout = 15 * 60 * 1000; // 15 minutes
    }

    async getExchangeRates(baseCurrency = 'USD') {
        try {
            const cacheKey = `rates_${baseCurrency}`;
            const cached = this.cache.get(cacheKey);
            
            // Return cached data if still valid
            if (cached && (Date.now() - cached.timestamp) < this.cacheTimeout) {
                return cached.data;
            }

            // Fetch fresh data
            const response = await axios.get(`${this.baseURL}/${baseCurrency}`, {
                timeout: 5000
            });

            if (response.data && response.data.rates) {
                // Cache the data
                this.cache.set(cacheKey, {
                    data: response.data.rates,
                    timestamp: Date.now()
                });
                
                return response.data.rates;
            }

            throw new Error('Invalid response format');
        } catch (error) {
            console.error('Primary currency API failed:', error.message);
            
            // Try fallback API
            try {
                const fallbackResponse = await axios.get(`${this.fallbackURL}?base=${baseCurrency}`, {
                    timeout: 5000
                });
                
                if (fallbackResponse.data && fallbackResponse.data.rates) {
                    return fallbackResponse.data.rates;
                }
            } catch (fallbackError) {
                console.error('Fallback currency API failed:', fallbackError.message);
            }
            
            // Return cached data if available, even if expired
            const cacheKey = `rates_${baseCurrency}`;
            const cached = this.cache.get(cacheKey);
            if (cached) {
                console.log('Returning expired cached data');
                return cached.data;
            }
            
            return null;
        }
    }

    async convertCurrency(amount, fromCurrency, toCurrency) {
        try {
            if (fromCurrency === toCurrency) {
                return parseFloat(amount);
            }

            const rates = await this.getExchangeRates(fromCurrency);
            if (!rates || !rates[toCurrency]) {
                throw new Error(`Exchange rate not found for ${toCurrency}`);
            }

            const convertedAmount = parseFloat(amount) * rates[toCurrency];
            return Math.round(convertedAmount * 100) / 100; // Round to 2 decimal places
        } catch (error) {
            console.error('Currency conversion error:', error);
            return null;
        }
    }

    async getSupportedCurrencies() {
        try {
            const rates = await this.getExchangeRates('USD');
            if (!rates) {
                return this.getDefaultCurrencies();
            }

            return Object.keys(rates).sort();
        } catch (error) {
            console.error('Get supported currencies error:', error);
            return this.getDefaultCurrencies();
        }
    }

    getDefaultCurrencies() {
        return [
            'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'SEK', 'NZD',
            'MXN', 'SGD', 'HKD', 'NOK', 'TRY', 'RUB', 'INR', 'BRL', 'ZAR', 'KRW'
        ];
    }
}

module.exports = CurrencyService;