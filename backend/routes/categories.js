const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');

// Get all categories
router.get('/', authenticateToken, (req, res) => {
    db.all(
        'SELECT * FROM categories WHERE user_id = ? ORDER BY name',
        [req.user.id],
        (err, categories) => {
            if (err) {
                console.error('Get categories error:', err);
                return res.status(500).json({
                    success: false,
                    message: 'Failed to fetch categories'
                });
            }

            res.json({
                success: true,
                data: categories || []
            });
        }
    );
});

// Create category
router.post('/', authenticateToken, (req, res) => {
    const { name, color, icon } = req.body;
    
    console.log('Creating category with data:', { name, color, icon });
    
    if (!name) {
        return res.status(400).json({
            success: false,
            message: 'Category name is required'
        });
    }

    db.run(
        'INSERT INTO categories (user_id, name, color, icon) VALUES (?, ?, ?, ?)',
        [req.user.id, name, color || '#4CAF50', icon || '📝'],
        function(err) {
            if (err) {
                console.error('Create category error:', err);
                return res.status(500).json({
                    success: false,
                    message: 'Failed to create category: ' + err.message
                });
            }

            console.log('Category created successfully with ID:', this.lastID);
            res.status(201).json({
                success: true,
                message: 'Category created successfully',
                data: { id: this.lastID }
            });
        }
    );
});

// Update category
router.put('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { name, color, icon } = req.body;
    
    if (!name) {
        return res.status(400).json({
            success: false,
            message: 'Category name is required'
        });
    }

    db.run(
        'UPDATE categories SET name = ?, color = ?, icon = ? WHERE id = ? AND user_id = ?',
        [name, color, icon, id, req.user.id],
        function(err) {
            if (err) {
                console.error('Update category error:', err);
                return res.status(500).json({
                    success: false,
                    message: 'Failed to update category'
                });
            }

            if (this.changes === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Category not found'
                });
            }

            res.json({
                success: true,
                message: 'Category updated successfully'
            });
        }
    );
});

// Delete category
router.delete('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;

    db.run('DELETE FROM categories WHERE id = ? AND user_id = ?', [id, req.user.id], function(err) {
        if (err) {
            console.error('Delete category error:', err);
            return res.status(500).json({
                success: false,
                message: 'Failed to delete category'
            });
        }

        if (this.changes === 0) {
            return res.status(404).json({
                success: false,
                message: 'Category not found'
            });
        }

        res.json({
            success: true,
            message: 'Category deleted successfully'
        });
    });
});

module.exports = router;