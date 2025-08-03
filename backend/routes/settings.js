const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { db } = require('../config/database');

// Get admin settings
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const settings = await new Promise((resolve, reject) => {
            db.get(`
                SELECT * FROM settings WHERE user_id = ? OR is_global = 1
                ORDER BY user_id DESC LIMIT 1
            `, [req.user.id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });

        res.json({
            success: true,
            data: settings || {
                currency: 'USD',
                timezone: 'UTC',
                date_format: 'YYYY-MM-DD',
                is_global: 1
            }
        });
    } catch (error) {
        console.error('Get settings error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch settings'
        });
    }
});

// Update admin settings
router.put('/', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { currency, timezone, date_format } = req.body;
        
        // Check if settings exist
        const existingSettings = await new Promise((resolve, reject) => {
            db.get(`
                SELECT id FROM settings WHERE user_id = ? OR is_global = 1
                ORDER BY user_id DESC LIMIT 1
            `, [req.user.id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });

        if (existingSettings) {
            // Update existing settings
            await new Promise((resolve, reject) => {
                db.run(`
                    UPDATE settings 
                    SET currency = ?, timezone = ?, date_format = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `, [currency, timezone, date_format, existingSettings.id], (err) => {
                    if (err) reject(err);
                    else resolve();
                });
            });
        } else {
            // Create new settings
            await new Promise((resolve, reject) => {
                db.run(`
                    INSERT INTO settings (user_id, currency, timezone, date_format, is_global, created_at, updated_at)
                    VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                `, [req.user.id, currency, timezone, date_format], (err) => {
                    if (err) reject(err);
                    else resolve();
                });
            });
        }

        res.json({
            success: true,
            message: 'Settings updated successfully',
            data: { currency, timezone, date_format }
        });
    } catch (error) {
        console.error('Update settings error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update settings'
        });
    }
});

// Get user-specific currency preference
router.get('/currency', authenticateToken, async (req, res) => {
    try {
        const settings = await new Promise((resolve, reject) => {
            db.get(`
                SELECT currency FROM settings 
                WHERE user_id = ? OR is_global = 1 
                ORDER BY user_id DESC LIMIT 1
            `, [req.user.id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });

        res.json({
            success: true,
            data: {
                currency: settings?.currency || 'USD'
            }
        });
    } catch (error) {
        console.error('Get currency error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch currency setting'
        });
    }
});

module.exports = router;