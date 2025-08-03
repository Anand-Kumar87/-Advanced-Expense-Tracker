const db = require('../config/database');

class AIService {
    // Basic expense categorization based on keywords
    async categorizeExpense(description, amount) {
        const desc = description.toLowerCase();
        
        // Simple keyword-based categorization
        const categories = {
            'food': ['restaurant', 'food', 'dining', 'lunch', 'dinner', 'breakfast', 'cafe', 'pizza', 'burger'],
            'transport': ['uber', 'taxi', 'bus', 'train', 'fuel', 'petrol', 'gas', 'parking'],
            'utilities': ['electricity', 'water', 'internet', 'phone', 'mobile', 'wifi'],
            'shopping': ['amazon', 'shopping', 'clothes', 'shoes', 'store', 'mall'],
            'healthcare': ['doctor', 'hospital', 'pharmacy', 'medicine', 'medical'],
            'entertainment': ['movie', 'cinema', 'game', 'netflix', 'spotify', 'entertainment'],
            'office': ['office', 'supplies', 'stationery', 'printer', 'computer'],
            'travel': ['hotel', 'flight', 'travel', 'vacation', 'trip']
        };
        
        for (const [category, keywords] of Object.entries(categories)) {
            if (keywords.some(keyword => desc.includes(keyword))) {
                return category;
            }
        }
        
        // Default category based on amount
        if (amount > 1000) return 'major purchase';
        if (amount < 50) return 'miscellaneous';
        
        return 'general';
    }
    
    // Generate expense insights
    async generateExpenseInsights(userId, period = 30) {
        try {
            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - parseInt(period));
            
            // Get expense data
            const [expenses] = await db.execute(
                'SELECT * FROM expenses WHERE user_id = ? AND date BETWEEN ? AND ?',
                [userId, startDate, endDate]
            );
            
            if (expenses.length === 0) {
                return {
                    totalSpent: 0,
                    avgDailySpend: 0,
                    topCategory: 'No data',
                    insights: ['No expenses found for this period']
                };
            }
            
            // Calculate metrics
            const totalSpent = expenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0);
            const avgDailySpend = totalSpent / parseInt(period);
            
            // Category analysis
            const categoryTotals = {};
            expenses.forEach(exp => {
                categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + parseFloat(exp.amount);
            });
            
            const topCategory = Object.entries(categoryTotals)
                .sort(([,a], [,b]) => b - a)[0]?.[0] || 'Unknown';
            
            // Generate insights
            const insights = [];
            
            if (avgDailySpend > 100) {
                insights.push('Your daily average spending is quite high. Consider reviewing large expenses.');
            }
            
            if (categoryTotals['food'] > totalSpent * 0.3) {
                insights.push('Food expenses are taking up a large portion of your budget.');
            }
            
            if (Object.keys(categoryTotals).length > 8) {
                insights.push('You have expenses across many categories. Consider consolidating similar expenses.');
            }
            
            const weekendExpenses = expenses.filter(exp => {
                const day = new Date(exp.date).getDay();
                return day === 0 || day === 6;
            });
            
            if (weekendExpenses.length > expenses.length * 0.4) {
                insights.push('You tend to spend more on weekends. Plan weekend budgets accordingly.');
            }
            
            return {
                totalSpent: Math.round(totalSpent * 100) / 100,
                avgDailySpend: Math.round(avgDailySpend * 100) / 100,
                topCategory,
                categoryBreakdown: categoryTotals,
                insights: insights.length > 0 ? insights : ['Your spending patterns look normal for this period']
            };
            
        } catch (error) {
            console.error('AI insights error:', error);
            throw new Error('Failed to generate insights');
        }
    }
    
    // Generate spending predictions
    async generateSpendingPredictions(userId) {
        try {
            // Get last 3 months of data
            const [expenses] = await db.execute(
                `SELECT * FROM expenses 
                 WHERE user_id = ? AND date >= DATE_SUB(NOW(), INTERVAL 3 MONTH)
                 ORDER BY date`,
                [userId]
            );
            
            if (expenses.length < 10) {
                return {
                    nextMonthPrediction: 0,
                    confidence: 'low',
                    trends: ['Insufficient data for accurate predictions']
                };
            }
            
            // Simple moving average prediction
            const monthlyTotals = {};
            expenses.forEach(exp => {
                const month = exp.date.toISOString().slice(0, 7);
                monthlyTotals[month] = (monthlyTotals[month] || 0) + parseFloat(exp.amount);
            });
            
            const totals = Object.values(monthlyTotals);
            const avgMonthly = totals.reduce((sum, total) => sum + total, 0) / totals.length;
            
            // Calculate trend
            const trend = totals.length >= 2 ? 
                (totals[totals.length - 1] - totals[totals.length - 2]) / totals[totals.length - 2] : 0;
            
            const nextMonthPrediction = avgMonthly + (avgMonthly * trend * 0.5);
            
            const trends = [];
            if (trend > 0.1) trends.push('Spending is trending upward');
            else if (trend < -0.1) trends.push('Spending is trending downward');
            else trends.push('Spending is relatively stable');
            
            return {
                nextMonthPrediction: Math.round(nextMonthPrediction * 100) / 100,
                confidence: totals.length >= 3 ? 'medium' : 'low',
                trends
            };
            
        } catch (error) {
            console.error('Prediction error:', error);
            throw new Error('Failed to generate predictions');
        }
    }
    
    // Generate budget recommendations
    async generateBudgetRecommendations(userId) {
        try {
            const [expenses] = await db.execute(
                `SELECT category, AVG(amount) as avg_amount, SUM(amount) as total_amount, COUNT(*) as count
                 FROM expenses 
                 WHERE user_id = ? AND date >= DATE_SUB(NOW(), INTERVAL 2 MONTH)
                 GROUP BY category`,
                [userId]
            );
            
            const recommendations = [];
            
            expenses.forEach(categoryData => {
                const { category, avg_amount, total_amount, count } = categoryData;
                const monthlyAvg = total_amount / 2; // 2 months of data
                
                recommendations.push({
                    category,
                    suggested_budget: Math.round(monthlyAvg * 1.1 * 100) / 100, // 10% buffer
                    reasoning: `Based on ${count} transactions averaging $${Math.round(avg_amount * 100) / 100}`
                });
            });
            
            return {
                monthly_recommendations: recommendations,
                total_suggested_budget: Math.round(recommendations.reduce((sum, rec) => sum + rec.suggested_budget, 0) * 100) / 100
            };
            
        } catch (error) {
            console.error('Budget recommendations error:', error);
            throw new Error('Failed to generate budget recommendations');
        }
    }
}

module.exports = new AIService();