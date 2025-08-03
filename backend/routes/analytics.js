const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');

// Get basic analytics
router.get('/', authenticateToken, (req, res) => {
    const queries = [
        'SELECT COUNT(*) as total_expenses FROM expenses WHERE user_id = ?',
        'SELECT SUM(amount) as total_amount FROM expenses WHERE user_id = ?',
        'SELECT COUNT(*) as total_clients FROM clients WHERE user_id = ?',
        'SELECT COUNT(*) as total_invoices FROM invoices WHERE user_id = ?',
        'SELECT COUNT(*) as total_categories FROM categories WHERE user_id = ?'
    ];

    Promise.all(queries.map(query => 
        new Promise((resolve, reject) => {
            db.get(query, [req.user.id], (err, result) => {
                if (err) reject(err);
                else resolve(result);
            });
        })
    )).then(results => {
        res.json({
            success: true,
            data: {
                total_expenses: results[0].total_expenses || 0,
                total_amount: results[1].total_amount || 0,
                total_clients: results[2].total_clients || 0,
                total_invoices: results[3].total_invoices || 0,
                total_categories: results[4].total_categories || 0
            }
        });
    }).catch(err => {
        console.error('Analytics error:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch analytics'
        });
    });
});

// Get dashboard stats
router.get('/dashboard', authenticateToken, (req, res) => {
    const queries = [
        'SELECT COUNT(*) as count FROM expenses WHERE user_id = ? AND date >= date("now", "-30 days")',
        'SELECT SUM(amount) as amount FROM expenses WHERE user_id = ? AND date >= date("now", "-30 days")',
        'SELECT COUNT(*) as count FROM clients WHERE user_id = ?',
        'SELECT COUNT(*) as count FROM invoices WHERE user_id = ? AND status = "paid"'
    ];

    Promise.all(queries.map(query => 
        new Promise((resolve, reject) => {
            db.get(query, [req.user.id], (err, result) => {
                if (err) reject(err);
                else resolve(result);
            });
        })
    )).then(results => {
        res.json({
            success: true,
            data: {
                monthly_expenses: results[0].count || 0,
                monthly_amount: results[1].amount || 0,
                total_clients: results[2].count || 0,
                paid_invoices: results[3].count || 0
            }
        });
    }).catch(err => {
        console.error('Dashboard analytics error:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch dashboard analytics'
        });
    });
});

module.exports = router;