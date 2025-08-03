const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');

// Get all clients
router.get('/', authenticateToken, (req, res) => {
    db.all(
        'SELECT * FROM clients WHERE user_id = ? ORDER BY name',
        [req.user.id],
        (err, clients) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to fetch clients'
                });
            }

            res.json({
                success: true,
                data: clients
            });
        }
    );
});

// Create client
router.post('/', authenticateToken, (req, res) => {
    const { name, email, phone, address } = req.body;
    
    if (!name) {
        return res.status(400).json({
            success: false,
            message: 'Name is required'
        });
    }

    db.run(
        'INSERT INTO clients (user_id, name, email, phone, address) VALUES (?, ?, ?, ?, ?)',
        [req.user.id, name, email, phone, address],
        function(err) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to create client'
                });
            }

            res.status(201).json({
                success: true,
                message: 'Client created successfully',
                data: { id: this.lastID }
            });
        }
    );
});

// Update client
router.put('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { name, email, phone, address } = req.body;
    
    if (!name) {
        return res.status(400).json({
            success: false,
            message: 'Name is required'
        });
    }

    db.run(
        `UPDATE clients 
         SET name = ?, email = ?, phone = ?, address = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ?`,
        [name, email, phone, address, id, req.user.id],
        function(err) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to update client'
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Client not found'
                });
            }

            res.json({
                success: true,
                message: 'Client updated successfully'
            });
        }
    );
});

// Delete client
router.delete('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;

    db.run(
        'DELETE FROM clients WHERE id = ? AND user_id = ?',
        [id, req.user.id],
        function(err) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to delete client'
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Client not found'
                });
            }

            res.json({
                success: true,
                message: 'Client deleted successfully'
            });
        }
    );
});

module.exports = router;