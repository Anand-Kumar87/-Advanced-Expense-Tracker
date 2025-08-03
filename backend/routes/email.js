const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');
const EmailService = require('../utils/emailService');

const emailService = new EmailService();

// Test email configuration
router.get('/test', authenticateToken, async (req, res) => {
    try {
        const result = await emailService.testEmailConfiguration();
        res.json(result);
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Email test failed: ' + error.message
        });
    }
});

// Send expense report via email
router.post('/report', authenticateToken, async (req, res) => {
    try {
        const { email, start_date, end_date } = req.body;
        
        console.log('📧 Email report request:', { email, start_date, end_date });
        
        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Email address is required'
            });
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid email address format'
            });
        }

                // Get report data (simplified query without categories JOIN)
        let query = `
            SELECT e.*
            FROM expenses e 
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

        db.all(query, params, async (err, expenses) => {
            if (err) {
                console.error('Email report database error:', err);
                return res.status(500).json({
                    success: false,
                    message: 'Failed to generate report'
                });
            }

            // Calculate summary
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

            const reportData = {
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

            // Send email
            try {
                const result = await emailService.sendExpenseReport(email, reportData);
                
                if (result.success) {
                    // Log email activity
                    db.run(`
                        INSERT INTO email_logs (user_id, recipient_email, subject, type, status, message_id)
                        VALUES (?, ?, ?, 'expense_report', 'sent', ?)
                    `, [req.user.id, email, 'Expense Report', result.messageId], (logErr) => {
                        if (logErr) console.error('Email log error:', logErr);
                    });

                    res.json({
                        success: true,
                        message: result.message,
                        messageId: result.messageId,
                        report_summary: {
                            total_expenses: reportData.summary.total_expenses,
                            total_amount: reportData.summary.total_amount,
                            period: reportData.period
                        }
                    });
                } else {
                    res.status(500).json({
                        success: false,
                        message: result.message || 'Failed to send email',
                        error: result.error
                    });
                }
            } catch (emailError) {
                console.error('Email service error:', emailError);
                res.status(500).json({
                    success: false,
                    message: 'Email service error: ' + emailError.message
                });
            }
        });
    } catch (error) {
        console.error('Email report error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// Send invoice via email
router.post('/invoice/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log('📧 Invoice email request for ID:', id);
        
        // Get invoice and client data
        db.get(`
            SELECT i.*, c.email as client_email, c.name as client_name
            FROM invoices i
            JOIN clients c ON i.client_id = c.id
            WHERE i.id = ? AND i.user_id = ?
        `, [id, req.user.id], async (err, invoice) => {
            if (err) {
                console.error('Invoice email database error:', err);
                return res.status(500).json({
                    success: false,
                    message: 'Database error'
                });
            }

            if (!invoice) {
                return res.status(404).json({
                    success: false,
                    message: 'Invoice not found'
                });
            }

            if (!invoice.client_email) {
                return res.status(400).json({
                    success: false,
                    message: 'Client email not found. Please add an email address to the client.'
                });
            }

            // Validate client email format
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(invoice.client_email)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid client email address format'
                });
            }

            // Send invoice email
            try {
                const result = await emailService.sendInvoice(invoice.client_email, invoice);
                
                if (result.success) {
                    // Update invoice status to 'sent'
                    db.run(
                        'UPDATE invoices SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                        ['sent', id],
                        (updateErr) => {
                            if (updateErr) {
                                console.error('Invoice status update error:', updateErr);
                            }
                        }
                    );

                    // Log email activity
                    db.run(`
                        INSERT INTO email_logs (user_id, recipient_email, subject, type, status, message_id)
                        VALUES (?, ?, ?, 'invoice', 'sent', ?)
                    `, [req.user.id, invoice.client_email, `Invoice ${invoice.invoice_number}`, result.messageId], (logErr) => {
                        if (logErr) console.error('Email log error:', logErr);
                    });

                    res.json({
                        success: true,
                        message: result.message,
                        messageId: result.messageId,
                        invoice_details: {
                            invoice_number: invoice.invoice_number,
                            client_name: invoice.client_name,
                            client_email: invoice.client_email,
                            total: invoice.total
                        }
                    });
                } else {
                    res.status(500).json({
                        success: false,
                        message: result.message || 'Failed to send invoice',
                        error: result.error
                    });
                }
            } catch (emailError) {
                console.error('Invoice email service error:', emailError);
                res.status(500).json({
                    success: false,
                    message: 'Email service error: ' + emailError.message
                });
            }
        });
    } catch (error) {
        console.error('Invoice email error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// Send welcome email (for new registrations)
router.post('/welcome', authenticateToken, async (req, res) => {
    try {
        const { email, name } = req.body;
        
        if (!email || !name) {
            return res.status(400).json({
                success: false,
                message: 'Email and name are required'
            });
        }

        const result = await emailService.sendWelcomeEmail(email, name);
        
        if (result.success) {
            // Log email activity
            db.run(`
                INSERT INTO email_logs (user_id, recipient_email, subject, type, status, message_id)
                VALUES (?, ?, 'Welcome Email', 'welcome', 'sent', ?)
            `, [req.user.id, email, result.messageId], (logErr) => {
                if (logErr) console.error('Email log error:', logErr);
            });

            res.json({
                success: true,
                message: result.message,
                messageId: result.messageId
            });
        } else {
            res.status(500).json({
                success: false,
                message: result.message || 'Failed to send welcome email',
                error: result.error
            });
        }
    } catch (error) {
        console.error('Welcome email error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// Get email logs
router.get('/logs', authenticateToken, (req, res) => {
    const limit = parseInt(req.query.limit) || 50;
    
    db.all(`
        SELECT * FROM email_logs 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT ?
    `, [req.user.id, limit], (err, logs) => {
        if (err) {
            console.error('Email logs error:', err);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch email logs'
            });
        }

        res.json({
            success: true,
            data: logs || []
        });
    });
});

// Get email service status
router.get('/status', (req, res) => {
    res.json({
        success: true,
        data: {
            configured: emailService.isConfigured,
            service: process.env.EMAIL_SERVICE || 'SMTP',
            from_email: process.env.EMAIL_USER || 'Not configured',
            demo_mode: !emailService.isConfigured
        }
    });
});

module.exports = router;