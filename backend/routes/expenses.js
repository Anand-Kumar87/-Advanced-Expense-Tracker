const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');

// Get all expenses
router.get('/', authenticateToken, (req, res) => {
    db.all(
        'SELECT * FROM expenses WHERE user_id = ? ORDER BY date DESC',
        [req.user.id],
        (err, expenses) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to fetch expenses'
                });
            }

            res.json({
                success: true,
                data: expenses
            });
        }
    );
});

// Create expense
router.post('/', authenticateToken, (req, res) => {
    const { title, amount, currency, category, description, date } = req.body;
    
    if (!title || !amount || !date) {
        return res.status(400).json({
            success: false,
            message: 'Title, amount and date are required'
        });
    }

    db.run(
        `INSERT INTO expenses (user_id, title, amount, currency, category, description, date)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [req.user.id, title, amount, currency || 'USD', category, description, date],
        function(err) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to create expense'
                });
            }

            res.status(201).json({
                success: true,
                message: 'Expense created successfully',
                data: { id: this.lastID }
            });
        }
    );
});

// Update expense
router.put('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { title, amount, currency, category, description, date } = req.body;
    
    if (!title || !amount || !date) {
        return res.status(400).json({
            success: false,
            message: 'Title, amount and date are required'
        });
    }

    db.run(
        `UPDATE expenses 
         SET title = ?, amount = ?, currency = ?, category = ?, description = ?, date = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ?`,
        [title, amount, currency || 'USD', category, description, date, id, req.user.id],
        function(err) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to update expense'
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Expense not found'
                });
            }

            res.json({
                success: true,
                message: 'Expense updated successfully'
            });
        }
    );
});

// Delete expense
router.delete('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;

    db.run(
        'DELETE FROM expenses WHERE id = ? AND user_id = ?',
        [id, req.user.id],
        function(err) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to delete expense'
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Expense not found'
                });
            }

            res.json({
                success: true,
                message: 'Expense deleted successfully'
            });
        }
    );
});

module.exports = router;