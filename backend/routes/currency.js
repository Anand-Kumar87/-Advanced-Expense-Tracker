const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');

// Currency service
const CurrencyService = require('../utils/currencyService');
const currencyService = new CurrencyService();

// Get current exchange rates
router.get('/rates/:baseCurrency?', async (req, res) => {
    try {
        const baseCurrency = req.params.baseCurrency || 'USD';
        const rates = await currencyService.getExchangeRates(baseCurrency);
        
        if (!rates) {
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch exchange rates'
            });
        }

        res.json({
            success: true,
            data: {
                base: baseCurrency,
                rates: rates,
                timestamp: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Currency rates error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Convert amount between currencies
router.post('/convert', async (req, res) => {
    try {
        const { amount, fromCurrency, toCurrency } = req.body;
        
        if (!amount || !fromCurrency || !toCurrency) {
            return res.status(400).json({
                success: false,
                message: 'Amount, fromCurrency, and toCurrency are required'
            });
        }

        const convertedAmount = await currencyService.convertCurrency(
            amount, 
            fromCurrency, 
            toCurrency
        );

        if (convertedAmount === null) {
            return res.status(500).json({
                success: false,
                message: 'Currency conversion failed'
            });
        }

        res.json({
            success: true,
            data: {
                originalAmount: amount,
                fromCurrency,
                toCurrency,
                convertedAmount,
                timestamp: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Currency conversion error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// Get supported currencies
router.get('/supported', async (req, res) => {
    try {
        const currencies = await currencyService.getSupportedCurrencies();
        
        res.json({
            success: true,
            data: currencies
        });
    } catch (error) {
        console.error('Supported currencies error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;