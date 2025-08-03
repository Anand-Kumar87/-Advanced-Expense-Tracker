const XLSX = require('xlsx');
const PDFDocument = require('pdfkit');
const db = require('../config/database');

class ExportService {
    // Export expenses to Excel
    async exportToExcel(userId, filters = {}) {
        try {
            let query = 'SELECT * FROM expenses WHERE user_id = ?';
            const params = [userId];
            
            // Apply filters
            if (filters.startDate) {
                query += ' AND date >= ?';
                params.push(filters.startDate);
            }
            
            if (filters.endDate) {
                query += ' AND date <= ?';
                params.push(filters.endDate);
            }
            
            if (filters.category) {
                query += ' AND category = ?';
                params.push(filters.category);
            }
            
            query += ' ORDER BY date DESC';
            
            const [expenses] = await db.execute(query, params);
            
            // Create workbook
            const workbook = XLSX.utils.book_new();
            
            // Prepare data for Excel
            const excelData = expenses.map(expense => ({
                'Date': new Date(expense.date).toLocaleDateString(),
                'Description': expense.description,
                'Category': expense.category,
                'Amount': parseFloat(expense.amount),
                'Created At': new Date(expense.created_at).toLocaleString()
            }));
            
            // Add summary sheet
            const categoryTotals = {};
            expenses.forEach(exp => {
                categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + parseFloat(exp.amount);
            });
            
            const summaryData = [
                { 'Metric': 'Total Expenses', 'Value': expenses.length },
                { 'Metric': 'Total Amount', 'Value': expenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0) },
                { 'Metric': 'Average Amount', 'Value': expenses.length > 0 ? expenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0) / expenses.length : 0 },
                { 'Metric': '', 'Value': '' },
                { 'Metric': 'Category Breakdown', 'Value': '' },
                ...Object.entries(categoryTotals).map(([category, total]) => ({
                    'Metric': category,
                    'Value': total
                }))
            ];
            
            // Create worksheets
            const expensesSheet = XLSX.utils.json_to_sheet(excelData);
            const summarySheet = XLSX.utils.json_to_sheet(summaryData);
            
            // Add sheets to workbook
            XLSX.utils.book_append_sheet(workbook, expensesSheet, 'Expenses');
            XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');
            
            // Generate buffer
            const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
            
            return {
                buffer,
                filename: `expenses_${new Date().toISOString().split('T')[0]}.xlsx`,
                contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            };
            
        } catch (error) {
            console.error('Excel export error:', error);
            throw new Error('Failed to export to Excel');
        }
    }
    
    // Export expenses to PDF
    async exportToPDF(userId, filters = {}) {
        try {
            let query = 'SELECT * FROM expenses WHERE user_id = ?';
            const params = [userId];
            
            // Apply filters
            if (filters.startDate) {
                query += ' AND date >= ?';
                params.push(filters.startDate);
            }
            
            if (filters.endDate) {
                query += ' AND date <= ?';
                params.push(filters.endDate);
            }
            
            if (filters.category) {
                query += ' AND category = ?';
                params.push(filters.category);
            }
            
            query += ' ORDER BY date DESC';
            
            const [expenses] = await db.execute(query, params);
            
            // Get user info
            const [users] = await db.execute('SELECT name FROM users WHERE id = ?', [userId]);
            const userName = users[0]?.name || 'User';
            
            // Create PDF
            const doc = new PDFDocument();
            const buffers = [];
            
            doc.on('data', buffers.push.bind(buffers));
            
            return new Promise((resolve, reject) => {
                doc.on('end', () => {
                    const buffer = Buffer.concat(buffers);
                    resolve({
                        buffer,
                        filename: `expenses_report_${new Date().toISOString().split('T')[0]}.pdf`,
                        contentType: 'application/pdf'
                    });
                });
                
                doc.on('error', reject);
                
                // PDF Header
                doc.fontSize(20).text('Expense Report', 50, 50);
                doc.fontSize(12).text(`Generated for: ${userName}`, 50, 80);
                doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 50, 95);
                
                if (filters.startDate || filters.endDate) {
                    const period = `Period: ${filters.startDate || 'Start'} to ${filters.endDate || 'End'}`;
                    doc.text(period, 50, 110);
                }
                
                // Summary
                doc.fontSize(16).text('Summary', 50, 150);
                const totalAmount = expenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0);
                const avgAmount = expenses.length > 0 ? totalAmount / expenses.length : 0;
                
                doc.fontSize(12);
                doc.text(`Total Expenses: ${expenses.length}`, 50, 175);
                doc.text(`Total Amount: $${totalAmount.toFixed(2)}`, 50, 190);
                doc.text(`Average Amount: $${avgAmount.toFixed(2)}`, 50, 205);
                
                // Category breakdown
                const categoryTotals = {};
                expenses.forEach(exp => {
                    categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + parseFloat(exp.amount);
                });
                
                doc.fontSize(16).text('Category Breakdown', 50, 240);
                let yPos = 265;
                Object.entries(categoryTotals).forEach(([category, total]) => {
                    doc.fontSize(12).text(`${category}: $${total.toFixed(2)}`, 50, yPos);
                    yPos += 15;
                });
                
                // Expenses table
                yPos += 20;
                doc.fontSize(16).text('Detailed Expenses', 50, yPos);
                yPos += 25;
                
                // Table headers
                doc.fontSize(10);
                doc.text('Date', 50, yPos);
                doc.text('Description', 120, yPos);
                doc.text('Category', 300, yPos);
                doc.text('Amount', 400, yPos);
                yPos += 20;
                
                // Table rows
                expenses.slice(0, 50).forEach(expense => { // Limit to 50 entries for PDF
                    if (yPos > 700) { // Start new page
                        doc.addPage();
                        yPos = 50;
                    }
                    
                    doc.text(new Date(expense.date).toLocaleDateString(), 50, yPos);
                    doc.text(expense.description.substring(0, 25), 120, yPos);
                    doc.text(expense.category, 300, yPos);
                    doc.text(`$${parseFloat(expense.amount).toFixed(2)}`, 400, yPos);
                    yPos += 15;
                });
                
                if (expenses.length > 50) {
                    doc.text(`... and ${expenses.length - 50} more expenses`, 50, yPos + 20);
                }
                
                doc.end();
            });
            
        } catch (error) {
            console.error('PDF export error:', error);
            throw new Error('Failed to export to PDF');
        }
    }
    
    // Export expenses to CSV
    async exportToCSV(userId, filters = {}) {
        try {
            let query = 'SELECT * FROM expenses WHERE user_id = ?';
            const params = [userId];
            
            // Apply filters
            if (filters.startDate) {
                query += ' AND date >= ?';
                params.push(filters.startDate);
            }
            
            if (filters.endDate) {
                query += ' AND date <= ?';
                params.push(filters.endDate);
            }
            
            if (filters.category) {
                query += ' AND category = ?';
                params.push(filters.category);
            }
            
            query += ' ORDER BY date DESC';
            
            const [expenses] = await db.execute(query, params);
            
            // Create CSV content
            const headers = ['Date', 'Description', 'Category', 'Amount', 'Created At'];
            const csvRows = [headers.join(',')];
            
            expenses.forEach(expense => {
                const row = [
                    new Date(expense.date).toLocaleDateString(),
                    `"${expense.description.replace(/"/g, '""')}"`, // Escape quotes
                    expense.category,
                    parseFloat(expense.amount),
                    new Date(expense.created_at).toLocaleString()
                ];
                csvRows.push(row.join(','));
            });
            
            const csvContent = csvRows.join('\n');
            const buffer = Buffer.from(csvContent, 'utf8');
            
            return {
                buffer,
                filename: `expenses_${new Date().toISOString().split('T')[0]}.csv`,
                contentType: 'text/csv'
            };
            
        } catch (error) {
            console.error('CSV export error:', error);
            throw new Error('Failed to export to CSV');
        }
    }
}

module.exports = new ExportService();