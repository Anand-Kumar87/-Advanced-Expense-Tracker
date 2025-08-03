const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');

// Simple AI endpoint
router.post('/analyze', authenticateToken, (req, res) => {
    res.json({
        success: true,
        message: 'AI analysis feature coming soon',
        data: {
            analysis: 'Advanced AI expense analysis will be available in future updates',
            suggestions: [
                'Track your expenses regularly',
                'Set monthly budgets for different categories',
                'Review your spending patterns monthly'
            ]
        }
    });
});

// Expense categorization suggestion
router.post('/categorize', authenticateToken, (req, res) => {
    const { title, description } = req.body;
    
    // Simple rule-based categorization
    let suggestedCategory = 'Other';
    const text = (title + ' ' + (description || '')).toLowerCase();
    
    if (text.includes('food') || text.includes('restaurant') || text.includes('lunch') || text.includes('dinner')) {
        suggestedCategory = 'Food & Dining';
    } else if (text.includes('gas') || text.includes('fuel') || text.includes('transport') || text.includes('uber') || text.includes('taxi')) {
        suggestedCategory = 'Transportation';
    } else if (text.includes('shop') || text.includes('store') || text.includes('buy') || text.includes('purchase')) {
        suggestedCategory = 'Shopping';
    } else if (text.includes('bill') || text.includes('electric') || text.includes('water') || text.includes('internet')) {
        suggestedCategory = 'Bills & Utilities';
    } else if (text.includes('movie') || text.includes('game') || text.includes('entertainment')) {
        suggestedCategory = 'Entertainment';
    }
    
    res.json({
        success: true,
        data: {
            suggested_category: suggestedCategory,
            confidence: 0.8
        }
    });
});

module.exports = router;