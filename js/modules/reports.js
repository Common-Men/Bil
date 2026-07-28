/**
 * Blade Master - Business Reports & Analytics Module
 * Supports 5 distinct report views:
 * 1. Daily Report (Today's / Selected Date's metrics & transactions)
 * 2. Monthly Report (Selected Month's metrics, breakdown & transactions)
 * 3. Yearly Report (Yearly Service Income Breakdown + Secondary Toggle 12-Month Table)
 * 4. Custom Date Range Report (Selected Date Range metrics & transactions)
 * 5. Customer Report (Custom Date Range + Customer Service Income Breakdown)
 */

class ReportsModule {
    constructor() {
        this.activeTab = 'daily';
    }

    async init() {
        this.initDefaultDates();
        await this.populateCustomerDropdown();
        this.bindEvents();
        await this.renderActiveReport();
    }

    initDefaultDates() {
        const todayStr = new Date().toISOString().slice(0, 10);
        const monthStr = new Date().toISOString().slice(0, 7);
        const currentYear = new Date().getFullYear().toString();
        const firstDayOfMonth = `${monthStr}-01`;

        // 1. Daily Date Picker
        const dailyDatePicker = document.getElementById('reportDailyDate');
        if (dailyDatePicker && !dailyDatePicker.value) dailyDatePicker.value = todayStr;

        // 2. Monthly Picker
        const monthlyPicker = document.getElementById('reportMonthlyMonth');
        if (monthlyPicker && !monthlyPicker.value) monthlyPicker.value = monthStr;

        // 3. Yearly Picker
        const yearlyPicker = document.getElementById('reportYearlyYear');
        if (yearlyPicker && !yearlyPicker.value) yearlyPicker.value = currentYear;

        // 4. Custom Range Pickers
        const customStart = document.getElementById('reportCustomStartDate');
        const customEnd = document.getElementById('reportCustomEndDate');
        if (customStart && !customStart.value) customStart.value = firstDayOfMonth;
        if (customEnd && !customEnd.value) customEnd.value = todayStr;

        // 5. Customer Report Date Pickers
        const custStart = document.getElementById('reportCustStartDate');
        const custEnd = document.getElementById('reportCustEndDate');
        if (custStart && !custStart.value) custStart.value = firstDayOfMonth;
        if (custEnd && !custEnd.value) custEnd.value = todayStr;
    }

    async populateCustomerDropdown() {
        const custSelect = document.getElementById('reportCustomerSelect');
        if (!custSelect) return;
        const currentVal = custSelect.value;

        const customers = await window.db.getAll('customers');
        let html = '<option value="">All Customers</option>';
        customers.sort((a, b) => (a.name || '').localeCompare(b.name || '')).forEach(c => {
            html += `<option value="${c.id}">${this.escapeHtml(c.name)} (${c.mobile || ''})</option>`;
        });
        custSelect.innerHTML = html;
        if (currentVal) custSelect.value = currentVal;
    }

    bindEvents() {
        // Tab switching
        const tabs = document.querySelectorAll('.report-tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                const tabBtn = e.target.closest('.report-tab');
                if (!tabBtn) return;
                const target = tabBtn.dataset.report;
                
                tabs.forEach(t => t.classList.remove('active'));
                tabBtn.classList.add('active');

                document.querySelectorAll('.report-panel').forEach(p => p.classList.remove('active'));
                const panelId = `report${target.charAt(0).toUpperCase() + target.slice(1)}`;
                const panel = document.getElementById(panelId);
                if (panel) panel.classList.add('active');

                this.activeTab = target;
                this.renderActiveReport();
            });
        });

        // Daily Filters
        document.getElementById('reportDailyDate')?.addEventListener('change', () => this.generateDailyReport());

        // Monthly Filters
        document.getElementById('reportMonthlyMonth')?.addEventListener('change', () => this.generateMonthlyReport());

        // Yearly Filters
        document.getElementById('reportYearlyYear')?.addEventListener('change', () => this.generateYearlyReport());

        // Toggle Yearly 12-Month Summary Table
        document.getElementById('btnToggleYearlySummary')?.addEventListener('click', () => {
            const tableContainer = document.getElementById('yearlySummaryTableContainer');
            if (tableContainer) {
                tableContainer.classList.toggle('hidden');
            }
        });

        // Custom Statement Filters
        document.getElementById('btnApplyCustomReport')?.addEventListener('click', () => this.generateCustomReport());

        // Customer Report Live Controls
        document.getElementById('reportCustomerSelect')?.addEventListener('change', () => this.generateCustomerReport());
        document.getElementById('reportCustStartDate')?.addEventListener('change', () => this.generateCustomerReport());
        document.getElementById('reportCustEndDate')?.addEventListener('change', () => this.generateCustomerReport());
        document.getElementById('btnApplyCustomerReport')?.addEventListener('click', () => this.generateCustomerReport());

        // Print Button
        document.getElementById('btnPrintReport')?.addEventListener('click', () => window.print());
    }

    async renderActiveReport() {
        switch (this.activeTab) {
            case 'daily':
                await this.generateDailyReport();
                break;
            case 'monthly':
                await this.generateMonthlyReport();
                break;
            case 'yearly':
                await this.generateYearlyReport();
                break;
            case 'custom':
                await this.generateCustomReport();
                break;
            case 'customer':
                await this.populateCustomerDropdown();
                await this.generateCustomerReport();
                break;
        }
    }

    // ==========================================
    // 1. DAILY REPORT
    // ==========================================
    async generateDailyReport() {
        const selectedDateStr = document.getElementById('reportDailyDate')?.value || new Date().toISOString().slice(0, 10);

        const bills = await window.db.getAll('bills');
        const payments = await window.db.getAll('payments');

        const dailyBills = bills.filter(b => b.date && b.date.startsWith(selectedDateStr));
        const dailyPayments = payments.filter(p => p.paymentDate && p.paymentDate.startsWith(selectedDateStr));

        const totalSales = dailyBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
        const totalCollection = dailyPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const totalPending = Math.max(0, totalSales - totalCollection);

        // Service Income Breakdown
        let grinding = 0, welding = 0, newBlade = 0;
        dailyBills.forEach(b => {
            if (b.services && Array.isArray(b.services)) {
                b.services.forEach(s => {
                    const name = (s.name || '').toLowerCase();
                    const tot = Number(s.total || 0);
                    if (name.includes('grinding')) grinding += tot;
                    else if (name.includes('welding')) welding += tot;
                    else if (name.includes('new blade')) newBlade += tot;
                });
            }
        });

        // UI Updates
        document.getElementById('repDailySales').textContent = `₹${totalSales.toLocaleString('en-IN')}`;
        document.getElementById('repDailyCollection').textContent = `₹${totalCollection.toLocaleString('en-IN')}`;
        document.getElementById('repDailyPending').textContent = `₹${totalPending.toLocaleString('en-IN')}`;
        document.getElementById('repDailyBillCount').textContent = dailyBills.length;

        document.getElementById('repDailyGrinding').textContent = `₹${grinding.toLocaleString('en-IN')}`;
        document.getElementById('repDailyWelding').textContent = `₹${welding.toLocaleString('en-IN')}`;
        document.getElementById('repDailyNewBlade').textContent = `₹${newBlade.toLocaleString('en-IN')}`;

        // Render Today's Activity Log
        const tbody = document.getElementById('reportDailyTableBody');
        if (tbody) {
            const logItems = [
                ...dailyBills.map(b => ({
                    date: new Date(b.date),
                    type: 'Bill',
                    customer: b.customerName || 'Customer',
                    details: `Bill #${b.billNumber || ''} (${b.services ? b.services.length : 0} items)`,
                    amount: `+₹${Number(b.totalAmount || 0).toLocaleString('en-IN')}`,
                    isDebit: true
                })),
                ...dailyPayments.map(p => ({
                    date: new Date(p.paymentDate),
                    type: 'Payment',
                    customer: p.customerName || 'Customer',
                    details: `Mode: ${p.paymentMode || 'Cash'}`,
                    amount: `-₹${Number(p.amount || 0).toLocaleString('en-IN')}`,
                    isDebit: false
                }))
            ].sort((a, b) => b.date - a.date);

            if (logItems.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No transactions recorded for this date.</td></tr>`;
            } else {
                tbody.innerHTML = logItems.map(item => `
                    <tr>
                        <td>${item.date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                        <td><span class="badge ${item.isDebit ? 'welding' : 'newblade'}">${item.type}</span></td>
                        <td><strong>${this.escapeHtml(item.customer)}</strong></td>
                        <td>${this.escapeHtml(item.details)}</td>
                        <td class="${item.isDebit ? 'text-accent' : 'text-success'}"><strong>${item.amount}</strong></td>
                    </tr>
                `).join('');
            }
        }
    }

    // ==========================================
    // 2. MONTHLY REPORT
    // ==========================================
    async generateMonthlyReport() {
        const monthStr = document.getElementById('reportMonthlyMonth')?.value || new Date().toISOString().slice(0, 7);

        const bills = await window.db.getAll('bills');
        const payments = await window.db.getAll('payments');

        const monthlyBills = bills.filter(b => b.date && b.date.startsWith(monthStr));
        const monthlyPayments = payments.filter(p => p.paymentDate && p.paymentDate.startsWith(monthStr));

        const totalRevenue = monthlyBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

        let cashColl = 0;
        let onlineColl = 0;
        monthlyPayments.forEach(p => {
            const amt = Number(p.amount || 0);
            if ((p.paymentMode || '').toLowerCase() === 'cash') cashColl += amt;
            else onlineColl += amt;
        });

        // Service Income Breakdown
        let grinding = 0, welding = 0, newBlade = 0;
        monthlyBills.forEach(b => {
            if (b.services && Array.isArray(b.services)) {
                b.services.forEach(s => {
                    const name = (s.name || '').toLowerCase();
                    const tot = Number(s.total || 0);
                    if (name.includes('grinding')) grinding += tot;
                    else if (name.includes('welding')) welding += tot;
                    else if (name.includes('new blade')) newBlade += tot;
                });
            }
        });

        // UI Header Updates
        document.getElementById('repMonthlyRevenue').textContent = `₹${totalRevenue.toLocaleString('en-IN')}`;
        document.getElementById('repMonthlyCash').textContent = `₹${cashColl.toLocaleString('en-IN')}`;
        document.getElementById('repMonthlyOnline').textContent = `₹${onlineColl.toLocaleString('en-IN')}`;
        document.getElementById('repMonthlyBillCount').textContent = monthlyBills.length;

        document.getElementById('repMonthlyGrinding').textContent = `₹${grinding.toLocaleString('en-IN')}`;
        document.getElementById('repMonthlyWelding').textContent = `₹${welding.toLocaleString('en-IN')}`;
        document.getElementById('repMonthlyNewBlade').textContent = `₹${newBlade.toLocaleString('en-IN')}`;

        // Render Monthly Table Log
        const tbody = document.getElementById('reportMonthlyTableBody');
        if (tbody) {
            const logItems = [
                ...monthlyBills.map(b => ({
                    date: new Date(b.date),
                    type: 'Bill',
                    customer: b.customerName || 'Customer',
                    details: `Bill #${b.billNumber || ''}`,
                    amount: `+₹${Number(b.totalAmount || 0).toLocaleString('en-IN')}`,
                    isDebit: true
                })),
                ...monthlyPayments.map(p => ({
                    date: new Date(p.paymentDate),
                    type: 'Payment',
                    customer: p.customerName || 'Customer',
                    details: `Mode: ${p.paymentMode || 'Cash'}`,
                    amount: `-₹${Number(p.amount || 0).toLocaleString('en-IN')}`,
                    isDebit: false
                }))
            ].sort((a, b) => b.date - a.date);

            if (logItems.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No transactions recorded for this month.</td></tr>`;
            } else {
                tbody.innerHTML = logItems.map(item => `
                    <tr>
                        <td>${item.date.toLocaleDateString('en-IN')}</td>
                        <td><span class="badge ${item.isDebit ? 'welding' : 'newblade'}">${item.type}</span></td>
                        <td><strong>${this.escapeHtml(item.customer)}</strong></td>
                        <td>${this.escapeHtml(item.details)}</td>
                        <td class="${item.isDebit ? 'text-accent' : 'text-success'}"><strong>${item.amount}</strong></td>
                    </tr>
                `).join('');
            }
        }
    }

    // ==========================================
    // 3. YEARLY REPORT
    // ==========================================
    async generateYearlyReport() {
        const selectedYear = document.getElementById('reportYearlyYear')?.value || new Date().getFullYear().toString();

        const bills = await window.db.getAll('bills');
        const payments = await window.db.getAll('payments');

        const yearlyBills = bills.filter(b => b.date && new Date(b.date).getFullYear().toString() === selectedYear);
        const yearlyPayments = payments.filter(p => p.paymentDate && new Date(p.paymentDate).getFullYear().toString() === selectedYear);

        const totalRevenue = yearlyBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
        const totalCollection = yearlyPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

        // Yearly Service Income Breakdown
        let grinding = 0, welding = 0, newBlade = 0;
        yearlyBills.forEach(b => {
            if (b.services && Array.isArray(b.services)) {
                b.services.forEach(s => {
                    const name = (s.name || '').toLowerCase();
                    const tot = Number(s.total || 0);
                    if (name.includes('grinding')) grinding += tot;
                    else if (name.includes('welding')) welding += tot;
                    else if (name.includes('new blade')) newBlade += tot;
                });
            }
        });

        document.getElementById('repYearlyRevenue').textContent = `₹${totalRevenue.toLocaleString('en-IN')}`;
        document.getElementById('repYearlyCollection').textContent = `₹${totalCollection.toLocaleString('en-IN')}`;
        document.getElementById('repYearlyBillCount').textContent = yearlyBills.length;
        document.getElementById('repYearlyPaymentCount').textContent = yearlyPayments.length;

        document.getElementById('repYearlyGrinding').textContent = `₹${grinding.toLocaleString('en-IN')}`;
        document.getElementById('repYearlyWelding').textContent = `₹${welding.toLocaleString('en-IN')}`;
        document.getElementById('repYearlyNewBlade').textContent = `₹${newBlade.toLocaleString('en-IN')}`;

        // 12-Month Performance Table Generator
        const tbody = document.getElementById('reportYearlyTableBody');
        if (tbody) {
            const monthNames = [
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'
            ];

            const rows = monthNames.map((monthName, idx) => {
                const mBills = yearlyBills.filter(b => new Date(b.date).getMonth() === idx);
                const mPayments = yearlyPayments.filter(p => new Date(p.paymentDate).getMonth() === idx);

                const mRevenue = mBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
                const mCollected = mPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
                const mNetUdhar = Math.max(0, mRevenue - mCollected);

                return `
                    <tr>
                        <td><strong>${monthName} ${selectedYear}</strong></td>
                        <td>₹${mRevenue.toLocaleString('en-IN')}</td>
                        <td class="text-success">₹${mCollected.toLocaleString('en-IN')}</td>
                        <td class="${mNetUdhar > 0 ? 'text-warning' : 'text-success'}">₹${mNetUdhar.toLocaleString('en-IN')}</td>
                        <td>${mBills.length} bills</td>
                    </tr>
                `;
            });

            tbody.innerHTML = rows.join('');
        }
    }

    // ==========================================
    // 4. CUSTOM DATE RANGE REPORT
    // ==========================================
    async generateCustomReport() {
        const startVal = document.getElementById('reportCustomStartDate')?.value;
        const endVal = document.getElementById('reportCustomEndDate')?.value;

        if (!startVal || !endVal) {
            window.showToast('Please select both From Date and To Date.', 'warning');
            return;
        }

        const startDate = new Date(startVal);
        startDate.setHours(0, 0, 0, 0);

        const endDate = new Date(endVal);
        endDate.setHours(23, 59, 59, 999);

        if (startDate > endDate) {
            window.showToast('From Date cannot be after To Date.', 'error');
            return;
        }

        const bills = await window.db.getAll('bills');
        const payments = await window.db.getAll('payments');

        const customBills = bills.filter(b => {
            if (!b.date) return false;
            const d = new Date(b.date);
            return d >= startDate && d <= endDate;
        });

        const customPayments = payments.filter(p => {
            if (!p.paymentDate) return false;
            const d = new Date(p.paymentDate);
            return d >= startDate && d <= endDate;
        });

        const totalSales = customBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
        let cashColl = 0;
        let onlineColl = 0;

        customPayments.forEach(p => {
            const amt = Number(p.amount || 0);
            if ((p.paymentMode || '').toLowerCase() === 'cash') cashColl += amt;
            else onlineColl += amt;
        });

        const totalCollection = cashColl + onlineColl;

        document.getElementById('repCustomSales').textContent = `₹${totalSales.toLocaleString('en-IN')}`;
        document.getElementById('repCustomCollection').textContent = `₹${totalCollection.toLocaleString('en-IN')}`;
        document.getElementById('repCustomCash').textContent = `₹${cashColl.toLocaleString('en-IN')}`;
        document.getElementById('repCustomOnline').textContent = `₹${onlineColl.toLocaleString('en-IN')}`;

        // Render Custom Log Table
        const tbody = document.getElementById('reportCustomTableBody');
        if (tbody) {
            const statementItems = [
                ...customBills.map(b => ({
                    date: new Date(b.date),
                    type: 'Bill',
                    customer: b.customerName || 'Customer',
                    details: `Bill #${b.billNumber || ''}`,
                    amount: `+₹${Number(b.totalAmount || 0).toLocaleString('en-IN')}`,
                    isDebit: true
                })),
                ...customPayments.map(p => ({
                    date: new Date(p.paymentDate),
                    type: 'Payment',
                    customer: p.customerName || 'Customer',
                    details: `Mode: ${p.paymentMode || 'Cash'}`,
                    amount: `-₹${Number(p.amount || 0).toLocaleString('en-IN')}`,
                    isDebit: false
                }))
            ].sort((a, b) => b.date - a.date);

            if (statementItems.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No bills or payments match your selected date range.</td></tr>`;
            } else {
                tbody.innerHTML = statementItems.map(item => `
                    <tr>
                        <td>${item.date.toLocaleDateString('en-IN')}</td>
                        <td><span class="badge ${item.isDebit ? 'welding' : 'newblade'}">${item.type}</span></td>
                        <td><strong>${this.escapeHtml(item.customer)}</strong></td>
                        <td>${this.escapeHtml(item.details)}</td>
                        <td class="${item.isDebit ? 'text-accent' : 'text-success'}"><strong>${item.amount}</strong></td>
                    </tr>
                `).join('');
            }
        }
    }

    // ==========================================
    // 5. DEDICATED CUSTOMER REPORT
    // ==========================================
    async generateCustomerReport() {
        const custSelect = document.getElementById('reportCustomerSelect');
        const selectedCustomerId = custSelect?.value;
        let selectedCustName = '';
        if (custSelect && custSelect.selectedIndex > 0) {
            const text = custSelect.options[custSelect.selectedIndex].text;
            selectedCustName = text.split(' (')[0].trim();
        }

        const startVal = document.getElementById('reportCustStartDate')?.value;
        const endVal = document.getElementById('reportCustEndDate')?.value;

        if (!startVal || !endVal) {
            window.showToast('Please select both From Date and To Date.', 'warning');
            return;
        }

        const startDate = new Date(startVal);
        startDate.setHours(0, 0, 0, 0);

        const endDate = new Date(endVal);
        endDate.setHours(23, 59, 59, 999);

        const bills = await window.db.getAll('bills');
        const payments = await window.db.getAll('payments');

        // Filter by Customer (by ID or Name) and Date Range
        const custBills = bills.filter(b => {
            if (!b.date) return false;
            const d = new Date(b.date);
            if (d < startDate || d > endDate) return false;

            if (selectedCustomerId) {
                const matchesId = b.customerId && String(b.customerId) === String(selectedCustomerId);
                const matchesName = b.customerName && selectedCustName && b.customerName.toLowerCase().trim() === selectedCustName.toLowerCase().trim();
                if (!matchesId && !matchesName) return false;
            }
            return true;
        });

        const custPayments = payments.filter(p => {
            if (!p.paymentDate) return false;
            const d = new Date(p.paymentDate);
            if (d < startDate || d > endDate) return false;

            if (selectedCustomerId) {
                const matchesId = p.customerId && String(p.customerId) === String(selectedCustomerId);
                const matchesName = p.customerName && selectedCustName && p.customerName.toLowerCase().trim() === selectedCustName.toLowerCase().trim();
                if (!matchesId && !matchesName) return false;
            }
            return true;
        });

        const totalBilled = custBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
        const totalPaid = custPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const pendingBalance = Math.max(0, totalBilled - totalPaid);

        // Customer Service Income Breakdown
        let grinding = 0, welding = 0, newBlade = 0;
        custBills.forEach(b => {
            if (b.services && Array.isArray(b.services)) {
                b.services.forEach(s => {
                    const name = (s.name || '').toLowerCase();
                    const tot = Number(s.total || 0);
                    if (name.includes('grinding')) grinding += tot;
                    else if (name.includes('welding')) welding += tot;
                    else if (name.includes('new blade')) newBlade += tot;
                });
            }
        });

        document.getElementById('repCustSales').textContent = `₹${totalBilled.toLocaleString('en-IN')}`;
        document.getElementById('repCustPaid').textContent = `₹${totalPaid.toLocaleString('en-IN')}`;
        document.getElementById('repCustBalance').textContent = `₹${pendingBalance.toLocaleString('en-IN')}`;

        document.getElementById('repCustGrinding').textContent = `₹${grinding.toLocaleString('en-IN')}`;
        document.getElementById('repCustWelding').textContent = `₹${welding.toLocaleString('en-IN')}`;
        document.getElementById('repCustNewBlade').textContent = `₹${newBlade.toLocaleString('en-IN')}`;

        // Render Customer Statement Table
        const tbody = document.getElementById('reportCustomerTableBody');
        if (tbody) {
            const statementItems = [
                ...custBills.map(b => ({
                    date: new Date(b.date),
                    type: 'Bill',
                    details: `Bill #${b.billNumber || b.id || ''} (${b.customerName || 'Customer'})`,
                    amount: `+₹${Number(b.totalAmount || 0).toLocaleString('en-IN')}`,
                    isDebit: true
                })),
                ...custPayments.map(p => ({
                    date: new Date(p.paymentDate),
                    type: 'Payment',
                    details: `Mode: ${p.paymentMode || 'Cash'} (${p.customerName || 'Customer'})`,
                    amount: `-₹${Number(p.amount || 0).toLocaleString('en-IN')}`,
                    isDebit: false
                }))
            ].sort((a, b) => b.date - a.date);

            if (statementItems.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" class="empty-state">No bills or payments found for this customer within selected dates.</td></tr>`;
            } else {
                tbody.innerHTML = statementItems.map(item => `
                    <tr>
                        <td>${item.date.toLocaleDateString('en-IN')}</td>
                        <td><span class="badge ${item.isDebit ? 'welding' : 'newblade'}">${item.type}</span></td>
                        <td>${this.escapeHtml(item.details)}</td>
                        <td class="${item.isDebit ? 'text-accent' : 'text-success'}"><strong>${item.amount}</strong></td>
                    </tr>
                `).join('');
            }
        }
    }

    escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

window.reportsModule = new ReportsModule();
