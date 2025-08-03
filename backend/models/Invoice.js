const mongoose = require('mongoose');

const InvoiceSchema = new mongoose.Schema({
    invoiceNumber: {
        type: String,
        required: true,
        unique: true
    },
    client: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Client',
        required: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    currency: {
        type: String,
        default: 'USD'
    },
    originalCurrency: {
        type: String,
        default: 'USD'
    },
    exchangeRate: {
        type: Number,
        default: 1
    },
    date: {
        type: Date,
        required: true
    },
    dueDate: {
        type: Date,
        required: true
    },
    status: {
        type: String,
        enum: ['draft', 'pending', 'paid', 'overdue', 'cancelled'],
        default: 'pending'
    },
    description: {
        type: String,
        required: true
    },
    items: [{
        description: String,
        quantity: Number,
        rate: Number,
        amount: Number
    }],
    taxes: {
        gst: {
            type: Number,
            default: 0
        },
        sgst: {
            type: Number,
            default: 0
        },
        cgst: {
            type: Number,
            default: 0
        },
        igst: {
            type: Number,
            default: 0
        }
    },
    subtotal: {
        type: Number,
        required: true
    },
    totalAmount: {
        type: Number,
        required: true
    },
    paymentTerms: {
        type: String,
        default: 'Net 30'
    },
    notes: String,
    attachments: [String],
    aiInsights: {
        riskScore: {
            type: Number,
            min: 0,
            max: 100,
            default: 50
        },
        riskFactors: [String],
        paymentPrediction: {
            likelihood: Number,
            expectedDate: Date
        },
        recommendations: [String]
    },
    paymentHistory: [{
        amount: Number,
        date: Date,
        method: String,
        reference: String
    }],
    emailSent: {
        type: Boolean,
        default: false
    },
    emailSentDate: Date,
    remindersSent: {
        type: Number,
        default: 0
    },
    lastReminderDate: Date
}, {
    timestamps: true
});

// Generate invoice number
InvoiceSchema.pre('save', async function(next) {
    if (!this.invoiceNumber) {
        const count = await mongoose.model('Invoice').countDocuments();
        this.invoiceNumber = `INV-${String(count + 1).padStart(6, '0')}`;
    }
    next();
});

// Calculate overdue status
InvoiceSchema.virtual('isOverdue').get(function() {
    return this.status === 'pending' && new Date() > this.dueDate;
});

// Calculate days overdue
InvoiceSchema.virtual('daysOverdue').get(function() {
    if (this.isOverdue) {
        const today = new Date();
        const diffTime = today - this.dueDate;
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }
    return 0;
});

InvoiceSchema.index({ user: 1, status: 1 });
InvoiceSchema.index({ client: 1 });
InvoiceSchema.index({ dueDate: 1, status: 1 });

module.exports = mongoose.model('Invoice', InvoiceSchema);