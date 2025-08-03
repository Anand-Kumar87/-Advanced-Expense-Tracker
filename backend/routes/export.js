const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');

// Export expenses as CSV
router.get('/expenses/csv', authenticateToken, (req, res) => {
    const { start_date, end_date } = req.query;
    
    let query = `
        SELECT e.*, c.name as category_name 
        FROM expenses e 
        LEFT JOIN categories c ON e.category = c.name AND c.user_id = e.user_id
        WHERE e.user_id = ?
    `;
    const params = [req.user.id];
    
    if (start_date) {
        query += ' AND e.date >= ?';
        params.push(start_date);
    }
    
    if (end_date) {
        query += ' AND e.date <= ?';
        params.push(end_date);
    }
    
    query += ' ORDER BY e.date DESC';

    db.all(query, params, (err, expenses) => {
        if (err) {
            console.error('Export expenses error:', err);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch expenses for export'
            });
        }

        // Generate CSV content
        const csvHeader = 'Date,Title,Amount,Currency,Category,Description\n';
        const csvRows = expenses.map(expense => {
            return [
                expense.date,
                `"${expense.title}"`,
                expense.amount,
                expense.currency,
                `"${expense.category || ''}"`,
                `"${expense.description || ''}"`
            ].join(',');
        }).join('\n');

        const csvContent = csvHeader + csvRows;

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="expenses_${new Date().toISOString().split('T')[0]}.csv"`);
        res.send(csvContent);
    });
});

// Export clients as CSV
router.get('/clients/csv', authenticateToken, (req, res) => {
    db.all(
        'SELECT * FROM clients WHERE user_id = ? ORDER BY name',
        [req.user.id],
        (err, clients) => {
            if (err) {
                console.error('Export clients error:', err);
                return res.status(500).json({
                    success: false,
                    message: 'Failed to fetch clients for export'
                });
            }

            // Generate CSV content
            const csvHeader = 'Name,Email,Phone,Address,Created Date\n';
            const csvRows = clients.map(client => {
                return [
                    `"${client.name}"`,
                    `"${client.email || ''}"`,
                    `"${client.phone || ''}"`,
                    `"${client.address || ''}"`,
                    client.created_at
                ].join(',');
            }).join('\n');

            const csvContent = csvHeader + csvRows;

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="clients_${new Date().toISOString().split('T')[0]}.csv"`);
            res.send(csvContent);
        }
    );
});

// Generate expense report (JSON for PDF generation on frontend)
router.get('/report', authenticateToken, (req, res) => {
    const { start_date, end_date } = req.query;
    
    let query = `
        SELECT e.*, c.name as category_name, c.color as category_color, c.icon as category_icon
        FROM expenses e 
        LEFT JOIN categories c ON e.category = c.name AND c.user_id = e.user_id
        WHERE e.user_id = ?
    `;
    const params = [req.user.id];
    
    if (start_date) {
        query += ' AND e.date >= ?';
        params.push(start_date);
    }
    
    if (end_date) {
        query += ' AND e.date <= ?';
        params.push(end_date);
    }
    
    query += ' ORDER BY e.date DESC';

    db.all(query, params, (err, expenses) => {
        if (err) {
            console.error('Generate report error:', err);
            return res.status(500).json({
                success: false,
                message: 'Failed to generate report'
            });
        }

        // Calculate summary statistics
        const totalAmount = expenses.reduce((sum, expense) => sum + expense.amount, 0);
        const categoryTotals = expenses.reduce((acc, expense) => {
            const category = expense.category || 'Uncategorized';
            acc[category] = (acc[category] || 0) + expense.amount;
            return acc;
        }, {});

        const currencyTotals = expenses.reduce((acc, expense) => {
            acc[expense.currency] = (acc[expense.currency] || 0) + expense.amount;
            return acc;
        }, {});

        const report = {
            period: {
                start_date: start_date || 'All time',
                end_date: end_date || 'Present'
            },
            summary: {
                total_expenses: expenses.length,
                total_amount: totalAmount,
                category_breakdown: categoryTotals,
                currency_breakdown: currencyTotals
            },
            expenses: expenses
        };

        res.json({
            success: true,
            data: report
        });
    });
});

module.exports = router;