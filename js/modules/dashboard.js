/**
 * Blade Master - Dashboard Module
 * Renders executive KPI metrics, daily stats, quick action routes, and recent transaction feeds.
 */

class DashboardModule {
    async init() {
        this.renderDate();
        await this.loadStats();
        await this.loadRecentActivity();
        this.bindEvents();
    }

    renderDate() {
        const dateEl = document.getElementById('todayDateDisplay');
        if (dateEl) {
            const options = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };
            dateEl.textContent = new Date().toLocaleDateString('en-IN', options);
        }

        const userHeading = document.getElementById('welcomeHeading');
        if (userHeading && window.authManager && window.authManager.getUser()) {
            const user = window.authManager.getUser();
            const displayName = user.fullName || user.username || 'Owner';
            userHeading.textContent = `Welcome, ${displayName}`;
        }
    }

    async loadStats() {
        const todayStr = new Date().toISOString().slice(0, 10);
        
        const bills = await window.db.getAll('bills');
        const payments = await window.db.getAll('payments');
        const customers = await window.db.getAll('customers');

        // Today's Sales (Total billed today)
        const todaySales = bills
            .filter(b => b.date.startsWith(todayStr))
            .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

        // Today's Collection (Total payments received today)
        const todayCollection = payments
            .filter(p => p.paymentDate.startsWith(todayStr))
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);

        // Total Udhar Pending
        const totalPending = customers.reduce((sum, c) => sum + Math.max(0, Number(c.currentBalance || 0)), 0);

        document.getElementById('statTodaySales').textContent = `₹${todaySales}`;
        document.getElementById('statTodayCollection').textContent = `₹${todayCollection}`;
        document.getElementById('statPendingAmount').textContent = `₹${totalPending}`;
        document.getElementById('statTotalCustomers').textContent = customers.length;
    }

    async loadRecentActivity() {
        const transactions = await window.db.getAll('transactions');
        transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        const recent = transactions.slice(0, 5);
        const container = document.getElementById('recentActivityList');
        if (!container) return;

        if (!recent || recent.length === 0) {
            container.innerHTML = `<div class="empty-state">No recent activity.</div>`;
            return;
        }

        container.innerHTML = recent.map(t => {
            const isPayment = t.credit > 0;
            return `
                <div class="activity-item ${isPayment ? 'type-payment' : ''}">
                    <div class="activity-details">
                        <h5>${window.customerModule.escapeHtml(t.customerName || 'Customer')}</h5>
                        <p>${window.customerModule.escapeHtml(t.description)} • ${new Date(t.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <div class="activity-amount ${isPayment ? 'text-success' : 'text-warning'}">
                        ${isPayment ? '- ₹' + t.credit : '+ ₹' + t.debit}
                    </div>
                </div>
            `;
        }).join('');
    }

    bindEvents() {
        // Quick Action: Create New Bill
        const btnBill = document.getElementById('btnQuickNewBill');
        if (btnBill) {
            btnBill.addEventListener('click', () => window.appRouter.navigateTo('viewBilling'));
        }

        // Quick Action: Record Payment
        const btnPay = document.getElementById('btnQuickPayment');
        if (btnPay) {
            btnPay.addEventListener('click', () => window.openModal('modalPayment'));
        }

        // Quick Action: Add Customer
        const btnCust = document.getElementById('btnQuickAddCustomer');
        if (btnCust) {
            btnCust.addEventListener('click', () => window.openModal('modalCustomer'));
        }

        // Quick Action: Reports
        const btnRep = document.getElementById('btnQuickReports');
        if (btnRep) {
            btnRep.addEventListener('click', () => window.appRouter.navigateTo('viewReports'));
        }

        // View All Ledger Link
        const btnViewLedger = document.getElementById('btnViewAllLedger');
        if (btnViewLedger) {
            btnViewLedger.addEventListener('click', () => window.appRouter.navigateTo('viewLedger'));
        }
    }
}

window.dashboardModule = new DashboardModule();
