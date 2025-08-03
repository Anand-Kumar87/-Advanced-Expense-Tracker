const nodemailer = require('nodemailer');

class EmailService {
    constructor() {
        this.transporter = null;
        this.isConfigured = false;
        this.initializeTransporter();
    }

    initializeTransporter() {
        try {
            // Check if email configuration exists
            if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
                console.log('⚠️  Email configuration not found. Email features will be in demo mode.');
                return;
            }

            // Gmail configuration (recommended)
            if (process.env.EMAIL_SERVICE === 'gmail') {
                this.transporter = nodemailer.createTransport({  // Fixed: createTransport (not createTransporter)
                    service: 'gmail',
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: process.env.EMAIL_PASS
                    }
                });
            } 
            // Custom SMTP configuration
            else {
                this.transporter = nodemailer.createTransport({  // Fixed: createTransport
                    host: process.env.SMTP_HOST || 'smtp.gmail.com',
                    port: parseInt(process.env.SMTP_PORT) || 587,
                    secure: process.env.SMTP_SECURE === 'true',
                    auth: {
                        user: process.env.SMTP_USER || process.env.EMAIL_USER,
                        pass: process.env.SMTP_PASS || process.env.EMAIL_PASS
                    },
                    tls: {
                        rejectUnauthorized: false
                    }
                });
            }

            // Verify transporter configuration
            this.verifyConnection();
        } catch (error) {
            console.error('❌ Email transporter initialization failed:', error.message);
        }
    }

    async verifyConnection() {
        if (!this.transporter) return;

        try {
            await this.transporter.verify();
            this.isConfigured = true;
            console.log('✅ Email service ready and verified');
        } catch (error) {
            console.error('❌ Email service verification failed:', error.message);
            console.log('💡 Please check your email credentials and settings');
            this.isConfigured = false;
        }
    }

    // Rest of the methods remain the same...

    async sendExpenseReport(userEmail, reportData) {
        try {
            if (!this.isConfigured) {
                return this.simulateEmailSend('expense report', userEmail);
            }

            const htmlContent = this.generateReportHTML(reportData);
            
            const mailOptions = {
                from: `"${process.env.EMAIL_FROM_NAME || 'Expense Tracker'}" <${process.env.EMAIL_USER}>`,
                to: userEmail,
                subject: `📊 Expense Report - ${reportData.period.start_date} to ${reportData.period.end_date}`,
                html: htmlContent,
                text: this.generateReportText(reportData) // Fallback text version
            };

            const result = await this.transporter.sendMail(mailOptions);
            console.log('📧 Expense report email sent successfully:', result.messageId);
            
            return { 
                success: true, 
                messageId: result.messageId,
                message: 'Expense report sent successfully'
            };
        } catch (error) {
            console.error('❌ Expense report email failed:', error);
            return { 
                success: false, 
                error: error.message,
                message: 'Failed to send expense report'
            };
        }
    }

    async sendInvoice(clientEmail, invoiceData) {
        try {
            if (!this.isConfigured) {
                return this.simulateEmailSend('invoice', clientEmail);
            }

            const htmlContent = this.generateInvoiceHTML(invoiceData);
            
            const mailOptions = {
                from: `"${process.env.EMAIL_FROM_NAME || 'Expense Tracker'}" <${process.env.EMAIL_USER}>`,
                to: clientEmail,
                subject: `📄 Invoice ${invoiceData.invoice_number} - Payment Required`,
                html: htmlContent,
                text: this.generateInvoiceText(invoiceData)
            };

            const result = await this.transporter.sendMail(mailOptions);
            console.log('📧 Invoice email sent successfully:', result.messageId);
            
            return { 
                success: true, 
                messageId: result.messageId,
                message: 'Invoice sent successfully'
            };
        } catch (error) {
            console.error('❌ Invoice email failed:', error);
            return { 
                success: false, 
                error: error.message,
                message: 'Failed to send invoice'
            };
        }
    }

    async sendWelcomeEmail(userEmail, userName) {
        try {
            if (!this.isConfigured) {
                return this.simulateEmailSend('welcome email', userEmail);
            }

            const htmlContent = this.generateWelcomeHTML(userName);
            
            const mailOptions = {
                from: `"${process.env.EMAIL_FROM_NAME || 'Expense Tracker'}" <${process.env.EMAIL_USER}>`,
                to: userEmail,
                subject: '🎉 Welcome to Advanced Expense Tracker!',
                html: htmlContent,
                text: `Welcome ${userName}! Thank you for joining our expense tracking platform.`
            };

            const result = await this.transporter.sendMail(mailOptions);
            console.log('📧 Welcome email sent successfully:', result.messageId);
            
            return { 
                success: true, 
                messageId: result.messageId,
                message: 'Welcome email sent successfully'
            };
        } catch (error) {
            console.error('❌ Welcome email failed:', error);
            return { 
                success: false, 
                error: error.message,
                message: 'Failed to send welcome email'
            };
        }
    }

    simulateEmailSend(emailType, recipient) {
        console.log(`📧 Simulating ${emailType} email to:`, recipient);
        console.log('💡 To enable real emails, configure EMAIL_USER and EMAIL_PASS in .env file');
        
        return { 
            success: true, 
            messageId: 'demo_' + Date.now(),
            message: `${emailType} sent successfully (Demo Mode - Configure email settings for real delivery)`
        };
    }

    generateReportHTML(reportData) {
        const { summary, expenses, period } = reportData;
        
        return `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Expense Report</title>
                <style>
                    body {
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        margin: 0;
                        padding: 20px;
                        background-color: #f5f5f5;
                        line-height: 1.6;
                    }
                    .container {
                        max-width: 800px;
                        margin: 0 auto;
                        background: white;
                        border-radius: 10px;
                        overflow: hidden;
                        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                    }
                    .header {
                        background: linear-gradient(135deg, #4CAF50 0%, #45a049 100%);
                        color: white;
                        padding: 30px;
                        text-align: center;
                    }
                    .header h1 {
                        margin: 0 0 10px 0;
                        font-size: 28px;
                    }
                    .content {
                        padding: 30px;
                    }
                    .summary {
                        background: #f8f9fa;
                        padding: 20px;
                        border-radius: 8px;
                        margin-bottom: 30px;
                        border-left: 4px solid #4CAF50;
                    }
                    .summary h2 {
                        margin: 0 0 15px 0;
                        color: #333;
                    }
                    .summary-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                        gap: 15px;
                        margin-bottom: 20px;
                    }
                    .summary-item {
                        background: white;
                        padding: 15px;
                        border-radius: 6px;
                        text-align: center;
                        border: 1px solid #e0e0e0;
                    }
                    .summary-item h3 {
                        margin: 0 0 5px 0;
                        font-size: 14px;
                        color: #666;
                        text-transform: uppercase;
                    }
                    .summary-item p {
                        margin: 0;
                        font-size: 24px;
                        font-weight: bold;
                        color: #4CAF50;
                    }
                    .breakdown {
                        margin-top: 20px;
                    }
                    .breakdown h3 {
                        margin: 0 0 10px 0;
                        color: #333;
                    }
                    .breakdown-item {
                        display: flex;
                        justify-content: space-between;
                        padding: 8px 0;
                        border-bottom: 1px solid #eee;
                    }
                    .expense-item {
                        background: #f9f9f9;
                        padding: 15px;
                        margin-bottom: 10px;
                        border-radius: 6px;
                        border-left: 3px solid #4CAF50;
                    }
                    .expense-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 5px;
                    }
                    .expense-title {
                        font-weight: bold;
                        color: #333;
                    }
                    .expense-amount {
                        font-weight: bold;
                        color: #4CAF50;
                    }
                    .footer {
                        background: #f8f9fa;
                        padding: 20px;
                        text-align: center;
                        border-top: 1px solid #e0e0e0;
                        color: #666;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>💰 Expense Report</h1>
                        <p>Period: ${period.start_date} to ${period.end_date}</p>
                    </div>
                    
                    <div class="content">
                        <div class="summary">
                            <h2>📊 Summary</h2>
                            <div class="summary-grid">
                                <div class="summary-item">
                                    <h3>Total Expenses</h3>
                                    <p>${summary.total_expenses}</p>
                                </div>
                                <div class="summary-item">
                                    <h3>Total Amount</h3>
                                    <p>$${summary.total_amount.toFixed(2)}</p>
                                </div>
                            </div>
                            
                            <div class="breakdown">
                                <h3>📈 Category Breakdown</h3>
                                ${Object.entries(summary.category_breakdown).map(([category, amount]) => `
                                    <div class="breakdown-item">
                                        <span>${category}</span>
                                        <strong>$${amount.toFixed(2)}</strong>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        
                        <div class="expenses-section">
                            <h2>💸 Recent Expenses</h2>
                            ${expenses.slice(0, 10).map(expense => `
                                <div class="expense-item">
                                    <div class="expense-header">
                                        <span class="expense-title">${expense.title}</span>
                                        <span class="expense-amount">$${expense.amount.toFixed(2)}</span>
                                    </div>
                                    <div style="font-size: 14px; color: #666;">
                                        📅 ${new Date(expense.date).toLocaleDateString()} | 
                                        🏷️ ${expense.category || 'Uncategorized'}
                                        ${expense.description ? ` | 📝 ${expense.description}` : ''}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    
                    <div class="footer">
                        <p>Generated by <strong>Advanced Expense Tracker</strong></p>
                        <p>Report generated on ${new Date().toLocaleDateString()}</p>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    generateReportText(reportData) {
        const { summary, expenses, period } = reportData;
        
        let text = `EXPENSE REPORT\n`;
        text += `Period: ${period.start_date} to ${period.end_date}\n\n`;
        text += `SUMMARY:\n`;
        text += `Total Expenses: ${summary.total_expenses}\n`;
        text += `Total Amount: $${summary.total_amount.toFixed(2)}\n\n`;
        text += `CATEGORY BREAKDOWN:\n`;
        
        Object.entries(summary.category_breakdown).forEach(([category, amount]) => {
            text += `${category}: $${amount.toFixed(2)}\n`;
        });
        
        text += `\nRECENT EXPENSES:\n`;
        expenses.slice(0, 10).forEach(expense => {
            text += `${expense.title} - $${expense.amount.toFixed(2)} (${expense.date})\n`;
        });
        
        return text;
    }

    generateInvoiceHTML(invoiceData) {
        const items = JSON.parse(invoiceData.items);
        
        return `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Invoice ${invoiceData.invoice_number}</title>
                <style>
                    body {
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        margin: 0;
                        padding: 20px;
                        background-color: #f5f5f5;
                                                line-height: 1.6;
                    }
                    .container {
                        max-width: 800px;
                        margin: 0 auto;
                        background: white;
                        border-radius: 10px;
                        overflow: hidden;
                        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                    }
                    .header {
                        background: linear-gradient(135deg, #2196F3 0%, #1976D2 100%);
                        color: white;
                        padding: 30px;
                        text-align: center;
                    }
                    .header h1 {
                        margin: 0 0 10px 0;
                        font-size: 28px;
                    }
                    .status-badge {
                        background: rgba(255,255,255,0.2);
                        padding: 6px 12px;
                        border-radius: 20px;
                        font-size: 14px;
                        font-weight: bold;
                        text-transform: uppercase;
                    }
                    .content {
                        padding: 30px;
                    }
                    .invoice-details {
                        display: grid;
                        grid-template-columns: 1fr 1fr;
                        gap: 30px;
                        margin-bottom: 30px;
                        padding-bottom: 20px;
                        border-bottom: 2px solid #f0f0f0;
                    }
                    .detail-section h3 {
                        margin: 0 0 10px 0;
                        color: #333;
                    }
                    .detail-section p {
                        margin: 5px 0;
                        color: #666;
                    }
                    .items-table {
                        width: 100%;
                        border-collapse: collapse;
                        margin: 30px 0;
                        border-radius: 8px;
                        overflow: hidden;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                    }
                    .items-table th {
                        background: #f8f9fa;
                        padding: 15px;
                        text-align: left;
                        font-weight: 600;
                        color: #333;
                        border-bottom: 2px solid #e0e0e0;
                    }
                    .items-table td {
                        padding: 15px;
                        border-bottom: 1px solid #f0f0f0;
                    }
                    .text-right { text-align: right; }
                    .text-center { text-align: center; }
                    .totals {
                        background: #f8f9fa;
                        padding: 20px;
                        border-radius: 8px;
                        margin-top: 20px;
                    }
                    .total-row {
                        display: flex;
                        justify-content: space-between;
                        padding: 8px 0;
                        border-bottom: 1px solid #e0e0e0;
                    }
                    .total-row:last-child {
                        border-bottom: none;
                        font-size: 18px;
                        font-weight: bold;
                        color: #2196F3;
                        padding-top: 15px;
                        border-top: 2px solid #2196F3;
                    }
                    .footer {
                        background: #f8f9fa;
                        padding: 20px;
                        text-align: center;
                        border-top: 1px solid #e0e0e0;
                        color: #666;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>📄 Invoice ${invoiceData.invoice_number}</h1>
                        <div class="status-badge">${invoiceData.status}</div>
                    </div>
                    
                    <div class="content">
                        <div class="invoice-details">
                            <div class="detail-section">
                                <h3>📋 Invoice Details</h3>
                                <p><strong>Invoice Number:</strong> ${invoiceData.invoice_number}</p>
                                <p><strong>Date:</strong> ${new Date(invoiceData.created_at).toLocaleDateString()}</p>
                                <p><strong>Status:</strong> ${invoiceData.status.toUpperCase()}</p>
                            </div>
                            <div class="detail-section">
                                <h3>👤 Bill To</h3>
                                <p><strong>${invoiceData.client_name}</strong></p>
                                ${invoiceData.client_email ? `<p>📧 ${invoiceData.client_email}</p>` : ''}
                            </div>
                        </div>
                        
                        <table class="items-table">
                            <thead>
                                <tr>
                                    <th>Description</th>
                                    <th class="text-center">Quantity</th>
                                    <th class="text-right">Rate</th>
                                    <th class="text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${items.map(item => `
                                    <tr>
                                        <td>${item.description}</td>
                                        <td class="text-center">${item.quantity}</td>
                                        <td class="text-right">$${item.rate.toFixed(2)}</td>
                                        <td class="text-right">$${(item.quantity * item.rate).toFixed(2)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        
                        <div class="totals">
                            <div class="total-row">
                                <span>Subtotal:</span>
                                <span>$${invoiceData.subtotal.toFixed(2)}</span>
                            </div>
                            ${invoiceData.tax_amount > 0 ? `
                                <div class="total-row">
                                    <span>Tax (${invoiceData.tax_rate}%):</span>
                                    <span>$${invoiceData.tax_amount.toFixed(2)}</span>
                                </div>
                            ` : ''}
                            ${invoiceData.discount_amount > 0 ? `
                                <div class="total-row">
                                    <span>Discount (${invoiceData.discount}%):</span>
                                    <span>-$${invoiceData.discount_amount.toFixed(2)}</span>
                                </div>
                            ` : ''}
                            <div class="total-row">
                                <span>Total Amount:</span>
                                <span>$${invoiceData.total.toFixed(2)}</span>
                            </div>
                        </div>

                        ${invoiceData.notes ? `
                            <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 15px; margin-top: 20px;">
                                <h3 style="margin: 0 0 10px 0; color: #856404;">📝 Notes</h3>
                                <p style="margin: 0; color: #856404;">${invoiceData.notes}</p>
                            </div>
                        ` : ''}
                    </div>
                    
                    <div class="footer">
                        <p>Generated by <strong>Advanced Expense Tracker</strong></p>
                        <p>Thank you for your business!</p>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    generateInvoiceText(invoiceData) {
        const items = JSON.parse(invoiceData.items);
        
        let text = `INVOICE ${invoiceData.invoice_number}\n`;
        text += `Status: ${invoiceData.status.toUpperCase()}\n`;
        text += `Date: ${new Date(invoiceData.created_at).toLocaleDateString()}\n\n`;
        text += `BILL TO:\n${invoiceData.client_name}\n`;
        if (invoiceData.client_email) text += `${invoiceData.client_email}\n`;
        text += `\nITEMS:\n`;
        
        items.forEach(item => {
            text += `${item.description} - Qty: ${item.quantity} x $${item.rate.toFixed(2)} = $${(item.quantity * item.rate).toFixed(2)}\n`;
        });
        
        text += `\nSUBTOTAL: $${invoiceData.subtotal.toFixed(2)}\n`;
        if (invoiceData.tax_amount > 0) text += `TAX: $${invoiceData.tax_amount.toFixed(2)}\n`;
        if (invoiceData.discount_amount > 0) text += `DISCOUNT: -$${invoiceData.discount_amount.toFixed(2)}\n`;
        text += `TOTAL: $${invoiceData.total.toFixed(2)}\n`;
        
        return text;
    }

    generateWelcomeHTML(userName) {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
                    .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; }
                    .header { background: #4CAF50; color: white; padding: 30px; text-align: center; }
                    .content { padding: 30px; }
                    .footer { background: #f8f9fa; padding: 20px; text-align: center; color: #666; }
                    .feature-list { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; }
                    .feature-list ul { margin: 0; padding-left: 20px; }
                    .feature-list li { margin: 8px 0; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>🎉 Welcome to Expense Tracker!</h1>
                    </div>
                    <div class="content">
                        <h2>Hello ${userName}!</h2>
                        <p>Thank you for joining our advanced expense tracking platform. You now have access to powerful financial management tools.</p>
                        
                        <div class="feature-list">
                            <h3>🚀 What you can do:</h3>
                            <ul>
                                <li>📊 Track expenses with real-time analytics</li>
                                <li>👥 Manage clients and relationships</li>
                                <li>📄 Create and send professional invoices</li>
                                <li>💱 Handle multi-currency transactions</li>
                                <li>📈 Generate detailed financial reports</li>
                                <li>📧 Receive email notifications and reports</li>
                                <li>🏷️ Organize expenses with custom categories</li>
                                <li>📤 Export data in various formats</li>
                            </ul>
                        </div>
                        
                        <p>Get started by logging into your account and adding your first expense!</p>
                        <p style="text-align: center; margin: 30px 0;">
                            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}" 
                               style="background: #4CAF50; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                                Start Tracking Expenses
                            </a>
                        </p>
                    </div>
                    <div class="footer">
                        <p>Best regards,<br><strong>The Expense Tracker Team</strong></p>
                        <p><small>This email was sent because you registered for an account. If you didn't register, please ignore this email.</small></p>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    // Test email functionality
    async testEmailConfiguration() {
        if (!this.isConfigured) {
            return {
                success: false,
                message: 'Email service not configured'
            };
        }

        try {
            const testEmail = {
                from: `"${process.env.EMAIL_FROM_NAME || 'Expense Tracker'}" <${process.env.EMAIL_USER}>`,
                to: process.env.EMAIL_USER, // Send test email to self
                subject: '✅ Email Configuration Test - Expense Tracker',
                html: `
                    <div style="font-family: Arial, sans-serif; padding: 20px;">
                        <h2>✅ Email Configuration Test Successful!</h2>
                        <p>Your email service is properly configured and working.</p>
                        <p><strong>Configuration Details:</strong></p>
                        <ul>
                            <li>Service: ${process.env.EMAIL_SERVICE || 'SMTP'}</li>
                            <li>From: ${process.env.EMAIL_USER}</li>
                            <li>Time: ${new Date().toLocaleString()}</li>
                        </ul>
                        <p>You can now send expense reports and invoices via email!</p>
                    </div>
                `,
                text: 'Email configuration test successful! Your email service is working properly.'
            };

            const result = await this.transporter.sendMail(testEmail);
            return {
                success: true,
                messageId: result.messageId,
                message: 'Test email sent successfully'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message,
                message: 'Test email failed'
            };
        }
    }
}

module.exports = EmailService;