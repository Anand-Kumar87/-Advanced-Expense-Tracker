const CONFIG = {
    API_BASE_URL: window.location.hostname === 'localhost' 
        ? 'http://localhost:5000/api'
        : '/api',
    
    APP_NAME: 'Expense Tracker',
    VERSION: '1.0.0',
    
    // Default settings
    DEFAULT_CURRENCY: 'USD',
    SUPPORTED_CURRENCIES: [
        'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 
        'INR', 'BRL', 'ZAR', 'KRW', 'SGD', 'HKD', 'NOK', 'SEK'
    ]
};

// Make config globally available
window.CONFIG = CONFIG;