const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');

// Get all invoices
router.get('/', authenticateToken, (req, res) => {
    db.all(`
        SELECT i.*, c.name as client_name, c.email as client_email 
        FROM invoices i 
        LEFT JOIN clients c ON i.client_id = c.id 
        WHERE i.user_id = ? 
        ORDER BY i.created_at DESC
    `, [req.user.id], (err, invoices) => {
        if (err) {
            console.error('Get invoices error:', err);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch invoices'
            });
        }

        res.json({
            success: true,
            data: invoices || []
        });
    });
});

// Create invoice
router.post('/', authenticateToken, (req, res) => {
    const { client_id, items, tax_rate, discount, notes } = req.body;
    
    console.log('Creating invoice with data:', { client_id, items, tax_rate, discount, notes });
    
    if (!client_id || !items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
            success: false,
            message: 'Client ID and items are required'
        });
    }

    try {
        // Calculate totals
        const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.rate), 0);
        const tax_amount = subtotal * (tax_rate || 0) / 100;
        const discount_amount = subtotal * (discount || 0) / 100;
        const total = subtotal + tax_amount - discount_amount;

        // Generate invoice number
        const invoice_number = 'INV-' + Date.now();

        db.run(`
            INSERT INTO invoices (
                user_id, client_id, invoice_number, items, subtotal, 
                tax_rate, tax_amount, discount, discount_amount, 
                total, notes, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', CURRENT_TIMESTAMP)
        `, [
            req.user.id, client_id, invoice_number, JSON.stringify(items),
            subtotal, tax_rate || 0, tax_amount, discount || 0, 
            discount_amount, total, notes || ''
        ], function(err) {
            if (err) {
                console.error('Create invoice error:', err);
                return res.status(500).json({
                    success: false,
                    message: 'Failed to create invoice: ' + err.message
                });
            }

            console.log('Invoice created successfully with ID:', this.lastID);
            res.status(201).json({
                success: true,
                message: 'Invoice created successfully',
                data: { 
                    id: this.lastID, 
                    invoice_number,
                    total 
                }
            });
        });
    } catch (error) {
        console.error('Invoice creation error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create invoice: ' + error.message
        });
    }
});

// Update invoice status
router.patch('/:id/status', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    
    const validStatuses = ['draft', 'sent', 'paid', 'cancelled'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid status. Valid statuses: ' + validStatuses.join(', ')
        });
    }

    db.run(`
        UPDATE invoices 
        SET status = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ? AND user_id = ?
    `, [status, id, req.user.id], function(err) {
        if (err) {
            console.error('Update invoice status error:', err);
            return res.status(500).json({
                success: false,
                message: 'Failed to update invoice status'
            });
        }

        if (this.changes === 0) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        res.json({
            success: true,
            message: 'Invoice status updated successfully'
        });
    });
});

// Delete invoice
router.delete('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;

    db.run('DELETE FROM invoices WHERE id = ? AND user_id = ?', [id, req.user.id], function(err) {
        if (err) {
            console.error('Delete invoice error:', err);
            return res.status(500).json({
                success: false,
                message: 'Failed to delete invoice'
            });
        }

        if (this.changes === 0) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        res.json({
            success: true,
            message: 'Invoice deleted successfully'
        });
    });
});

module.exports = router;