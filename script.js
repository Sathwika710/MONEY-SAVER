// script.js - Frontend Logic and Interactive Dashboard for MoneySaver

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements - Main
    const addTransactionBtn = document.getElementById('add-transaction-btn');
    const transactionModal = document.getElementById('transaction-modal');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const modalCancelBtn = document.getElementById('modal-cancel-btn');
    const transactionForm = document.getElementById('transaction-form');
    const modalTitle = document.getElementById('modal-title');
    
    // Form fields - Transaction
    const transId = document.getElementById('trans-id');
    const transTitle = document.getElementById('trans-title');
    const transAmount = document.getElementById('trans-amount');
    const transType = document.getElementById('trans-type');
    const transCategory = document.getElementById('trans-category');
    const transDate = document.getElementById('trans-date');
    const transNotes = document.getElementById('trans-notes');
    const transAccount = document.getElementById('trans-account');
    const transPaymentMethod = document.getElementById('trans-payment-method');
    const transTags = document.getElementById('trans-tags');
    
    // DOM Elements - Account Modal
    const accountModal = document.getElementById('account-modal');
    const accountModalTitle = document.getElementById('account-modal-title');
    const accountForm = document.getElementById('account-form');
    const addAccountBtn = document.getElementById('add-account-btn');
    const accountModalCloseBtn = document.getElementById('account-modal-close-btn');
    const accountModalCancelBtn = document.getElementById('account-modal-cancel-btn');
    const accountModalOverlay = document.getElementById('account-modal-overlay');
    
    // DOM Elements - Goal Modal
    const goalModal = document.getElementById('goal-modal');
    const goalModalTitle = document.getElementById('goal-modal-title');
    const goalForm = document.getElementById('goal-form');
    const addGoalBtn = document.getElementById('add-goal-btn');
    const goalModalCloseBtn = document.getElementById('goal-modal-close-btn');
    const goalModalCancelBtn = document.getElementById('goal-modal-cancel-btn');
    const goalModalOverlay = document.getElementById('goal-modal-overlay');
    
    // DOM Elements - Contribution Modal
    const contributionModal = document.getElementById('contribution-modal');
    const contributionForm = document.getElementById('contribution-form');
    const contribModalCloseBtn = document.getElementById('contrib-modal-close-btn');
    const contribModalCancelBtn = document.getElementById('contrib-modal-cancel-btn');
    const contributionModalOverlay = document.getElementById('contribution-modal-overlay');
    
    // KPI Fields
    const kpiBalance = document.getElementById('kpi-balance');
    const kpiIncome = document.getElementById('kpi-income');
    const kpiExpense = document.getElementById('kpi-expense');
    const kpiSavingsRate = document.getElementById('kpi-savings-rate');
    const savingsProgressBar = document.getElementById('savings-progress-bar');
    
    // Filter Controls
    const searchInput = document.getElementById('search-input');
    const filterType = document.getElementById('filter-type');
    const filterCategory = document.getElementById('filter-category');
    const filterAccount = document.getElementById('filter-account');
    const sortBy = document.getElementById('sort-by');
    
    // Table body & loader
    const transactionsBody = document.getElementById('transactions-body');
    const noTransactions = document.getElementById('no-transactions');
    const toastContainer = document.getElementById('toast-container');
    const modalOverlay = document.getElementById('modal-overlay');

    // Category mappings with emojis
    const categoryEmojis = {
        Salary: '💰',
        Savings: '📈',
        Food: '🍔',
        Utilities: '⚡',
        Transport: '🚗',
        Rent: '🏠',
        Entertainment: '🎬',
        Healthcare: '🏥',
        Shopping: '🛍️',
        Others: '📦'
    };

    // Payment method icons mapping
    const paymentMethodIcons = {
        Cash: '<i class="fa-solid fa-money-bill-1" title="Cash"></i>',
        UPI: '<i class="fa-solid fa-mobile-screen-button" title="UPI"></i>',
        Card: '<i class="fa-solid fa-credit-card" title="Card"></i>',
        'Net Banking': '<i class="fa-solid fa-globe" title="Net Banking"></i>'
    };

    // Chart instances
    let trendChart = null;
    let categoryChart = null;

    // Set today as default date in modal
    const setTodayDate = () => {
        const today = new Date().toISOString().split('T')[0];
        transDate.value = today;
        document.getElementById('goal-date').value = today;
    };

    // Helper functions for modal management
    const openModalEl = (el) => {
        el.classList.add('active');
        el.setAttribute('aria-hidden', 'false');
    };

    const closeModalEl = (el) => {
        el.classList.remove('active');
        el.setAttribute('aria-hidden', 'true');
    };

    // Toast Notification Engine
    const showToast = (message, type = 'success') => {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        const icon = document.createElement('i');
        icon.className = type === 'success' 
            ? 'fa-solid fa-circle-check' 
            : 'fa-solid fa-circle-exclamation';
            
        const content = document.createElement('div');
        content.className = 'toast-content';
        content.textContent = message;
        
        toast.appendChild(icon);
        toast.appendChild(content);
        toastContainer.appendChild(toast);
        
        setTimeout(() => toast.classList.add('show'), 10);
        
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    };

    // Load Dashboard Data
    const loadDashboard = async () => {
        const queryParams = new URLSearchParams({
            search: searchInput.value,
            type: filterType.value,
            category: filterCategory.value,
            sort_by: sortBy.value,
            account_id: filterAccount.value
        });

        try {
            const response = await fetch(`get_transactions.php?${queryParams.toString()}`);
            const result = await response.json();

            if (result.status === 'success') {
                updateKPIs(result.data.summary);
                renderAccounts(result.data.accounts);
                renderSavingsGoals(result.data.savings_goals);
                renderTransactionsTable(result.data.transactions);
                renderCharts(result.data.monthly_trend, result.data.category_breakdown);
            } else {
                showToast(result.message || 'Failed to fetch dashboard data', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Network error while refreshing dashboard', 'error');
        }
    };

    // Update Scorecard KPIs
    const updateKPIs = (summary) => {
        const formatter = new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR'
        });

        kpiBalance.textContent = formatter.format(summary.balance);
        kpiIncome.textContent = formatter.format(summary.total_income);
        kpiExpense.textContent = formatter.format(summary.total_expense);
        kpiSavingsRate.textContent = `${summary.savings_rate}%`;
        savingsProgressBar.style.width = `${Math.min(summary.savings_rate, 100)}%`;
        
        if (summary.balance < 0) {
            kpiBalance.style.color = '#ef4444';
        } else {
            kpiBalance.style.color = '#fff';
        }
    };

    // Render credit card style accounts list
    const renderAccounts = (accounts) => {
        const accountsList = document.getElementById('accounts-list');
        accountsList.innerHTML = '';
        
        const previousFilterVal = filterAccount.value;
        const previousTransVal = transAccount.value;
        const previousContribVal = document.getElementById('contrib-account').value;
        
        // Clear options except first in filter
        filterAccount.innerHTML = '<option value="all">All Accounts</option>';
        transAccount.innerHTML = '';
        document.getElementById('contrib-account').innerHTML = '';
        
        const formatter = new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR'
        });

        accounts.forEach(acct => {
            // Append selector options
            const opt1 = document.createElement('option');
            opt1.value = acct.id;
            opt1.textContent = acct.name;
            filterAccount.appendChild(opt1);
            
            const opt2 = document.createElement('option');
            opt2.value = acct.id;
            opt2.textContent = acct.name;
            transAccount.appendChild(opt2);
            
            const opt3 = document.createElement('option');
            opt3.value = acct.id;
            opt3.textContent = acct.name;
            document.getElementById('contrib-account').appendChild(opt3);

            // Render Premium account card HTML
            const balanceVal = parseFloat(acct.balance);
            const card = document.createElement('div');
            card.className = 'account-card';
            card.style.setProperty('--card-color', acct.color);
            
            card.innerHTML = `
                <div class="account-card-glow"></div>
                <div class="account-card-header">
                    <span class="account-card-type"><i class="fa-solid fa-wallet"></i> ${escapeHtml(acct.type)}</span>
                    <div class="account-actions">
                        <button class="acct-action-btn edit-btn-sm" title="Edit Account">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        ${acct.id > 1 ? `
                        <button class="acct-action-btn delete-btn-sm" title="Delete Account">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                        ` : ''}
                    </div>
                </div>
                <div class="account-card-body">
                    <div class="account-card-name">${escapeHtml(acct.name)}</div>
                    <div class="account-card-balance ${balanceVal < 0 ? 'text-danger' : ''}">${formatter.format(balanceVal)}</div>
                </div>
            `;
            
            // Register actions listeners
            card.querySelector('.edit-btn-sm').addEventListener('click', (e) => {
                e.stopPropagation();
                openEditAccountModal(acct);
            });
            if (acct.id > 1) {
                card.querySelector('.delete-btn-sm').addEventListener('click', (e) => {
                    e.stopPropagation();
                    deleteAccountConfirm(acct.id);
                });
            }
            
            accountsList.appendChild(card);
        });
        
        // Restore values
        if (previousFilterVal && filterAccount.querySelector(`option[value="${previousFilterVal}"]`)) {
            filterAccount.value = previousFilterVal;
        }
        if (previousTransVal && transAccount.querySelector(`option[value="${previousTransVal}"]`)) {
            transAccount.value = previousTransVal;
        }
        if (previousContribVal && document.getElementById('contrib-account').querySelector(`option[value="${previousContribVal}"]`)) {
            document.getElementById('contrib-account').value = previousContribVal;
        }
    };

    // Render Savings Goals list
    const renderSavingsGoals = (goals) => {
        const goalsList = document.getElementById('goals-list');
        goalsList.innerHTML = '';
        
        if (goals.length === 0) {
            goalsList.innerHTML = `
                <div class="no-data-msg" style="padding: 2.5rem 1rem;">
                    <i class="fa-solid fa-bullseye"></i>
                    <p>No savings goals configured. Create one to start saving!</p>
                </div>
            `;
            return;
        }

        const formatter = new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        });

        goals.forEach(goal => {
            const target = parseFloat(goal.target_amount);
            const saved = parseFloat(goal.saved_amount);
            const remaining = Math.max(0, target - saved);
            const pct = Math.max(0, Math.min(100, (saved / target) * 100));

            // Calculate months remaining
            const today = new Date();
            const targetDate = new Date(goal.target_date);
            const diffTime = targetDate - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            const monthsRemaining = Math.max(1, Math.ceil(diffDays / 30.44));
            const monthlyRequired = remaining > 0 ? remaining / monthsRemaining : 0;

            const card = document.createElement('div');
            card.className = 'goal-card-item';
            
            card.innerHTML = `
                <div class="goal-item-header">
                    <div class="goal-item-title-wrapper">
                        <span class="goal-item-emoji">${escapeHtml(goal.emoji)}</span>
                        <div>
                            <h4>${escapeHtml(goal.name)}</h4>
                            <p class="goal-item-subtitle">Target: ${formatter.format(target)} by ${formatDate(goal.target_date)}</p>
                        </div>
                    </div>
                    <div class="goal-item-actions">
                        <button class="goal-contrib-btn btn btn-primary" title="Contribute Savings">
                            <i class="fa-solid fa-piggy-bank"></i> Save
                        </button>
                        <button class="goal-action-btn edit-btn-sm" title="Edit Goal">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button class="goal-action-btn delete-btn-sm" title="Delete Goal">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>
                
                <div class="goal-progress-wrapper">
                    <div class="goal-progress-info">
                        <span>Saved: <strong>${formatter.format(saved)}</strong> of ${formatter.format(target)}</span>
                        <span class="goal-pct-badge">${pct.toFixed(1)}%</span>
                    </div>
                    <div class="progress-bar-container">
                        <div class="progress-bar" style="width: ${pct}%"></div>
                    </div>
                </div>

                <div class="goal-monthly-required">
                    <i class="fa-solid fa-circle-info"></i>
                    <span>
                        ${remaining > 0 
                            ? `Save <strong>${formatter.format(monthlyRequired)}</strong> / mo for <strong>${monthsRemaining}</strong> months to reach target.` 
                            : 'Goal completed! Amazing job! 🥳'}
                    </span>
                </div>
            `;
            
            // Listeners
            card.querySelector('.goal-contrib-btn').addEventListener('click', () => openContribModal(goal));
            card.querySelector('.edit-btn-sm').addEventListener('click', () => openEditGoalModal(goal));
            card.querySelector('.delete-btn-sm').addEventListener('click', () => deleteGoalConfirm(goal.id));

            goalsList.appendChild(card);
        });
    };

    // Render HTML Table for transactions
    const renderTransactionsTable = (transactions) => {
        transactionsBody.innerHTML = '';
        
        if (transactions.length === 0) {
            noTransactions.classList.remove('hidden');
            return;
        }
        
        noTransactions.classList.add('hidden');

        const formatter = new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR'
        });

        transactions.forEach(tx => {
            const tr = document.createElement('tr');
            
            const categoryEmoji = categoryEmojis[tx.category] || '❓';
            const amountClass = tx.type === 'income' ? 'amount-income' : 'amount-expense';
            const amountPrefix = tx.type === 'income' ? '+' : '-';
            const displayAmount = formatter.format(tx.amount);
            const balanceValue = parseFloat(tx.current_balance || 0);
            const displayBalance = formatter.format(balanceValue);
            const balanceClass = balanceValue < 0 ? 'amount-expense' : 'amount-income';
            
            // Render Payment Icon & Tags
            const paymentIcon = paymentMethodIcons[tx.payment_method] || '<i class="fa-solid fa-receipt"></i>';
            let tagsHtml = '';
            if (tx.tags && tx.tags.trim() !== '') {
                const tagList = tx.tags.split(',').map(t => t.trim()).filter(t => t.length > 0);
                tagsHtml = '<div class="tags-container">' + 
                    tagList.map(tag => `<span class="tag-badge">#${escapeHtml(tag)}</span>`).join('') + 
                    '</div>';
            }

            tr.innerHTML = `
                <td data-label="Transaction">
                    <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                        <span style="font-weight:600; color:#fff;">${escapeHtml(tx.title)}</span>
                        <span class="account-pill-badge" style="--acct-color: ${tx.account_color || '#6366f1'}">${escapeHtml(tx.account_name || 'Main')}</span>
                    </div>
                    <div style="font-size:0.8rem; color:#6b7280; margin-top:2px;">${tx.notes ? escapeHtml(tx.notes) : ''}</div>
                    ${tagsHtml}
                </td>
                <td data-label="Category">
                    <span class="category-badge">
                        <span class="category-icon">${categoryEmoji}</span>
                        ${tx.category}
                    </span>
                </td>
                <td data-label="Date">
                    ${formatDate(tx.transaction_date)}
                </td>
                <td data-label="Amount" class="text-right amount-text ${amountClass}">
                    <span style="font-size:0.75rem; color:#6b7280; margin-right: 0.4rem; font-weight: normal;">${paymentIcon}</span>
                    ${amountPrefix}${displayAmount}
                </td>
                <td data-label="Balance" class="text-right amount-text ${balanceClass}">
                    ${displayBalance}
                </td>
                <td data-label="Actions" class="text-center actions-cell">
                    <button class="action-btn edit-btn" data-id="${tx.id}" aria-label="Edit transaction">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button class="action-btn delete-btn" data-id="${tx.id}" aria-label="Delete transaction">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            `;

            tr.querySelector('.edit-btn').addEventListener('click', () => editTransaction(tx));
            tr.querySelector('.delete-btn').addEventListener('click', () => deleteTransaction(tx.id));

            transactionsBody.appendChild(tr);
        });
    };

    // Render charts using Chart.js
    const renderCharts = (monthlyTrend, categoryBreakdown) => {
        const trendCtx = document.getElementById('trendChart').getContext('2d');
        const months = monthlyTrend.map(item => formatMonthLabel(item.month));
        const incomes = monthlyTrend.map(item => item.income);
        const expenses = monthlyTrend.map(item => item.expense);

        if (trendChart) {
            trendChart.destroy();
        }

        trendChart = new Chart(trendCtx, {
            type: 'bar',
            data: {
                labels: months.length ? months : ['No Data'],
                datasets: [
                    {
                        label: 'Income',
                        data: incomes.length ? incomes : [0],
                        backgroundColor: '#10b981',
                        borderRadius: 4,
                        borderWidth: 0,
                        barPercentage: 0.6,
                        categoryPercentage: 0.5
                    },
                    {
                        label: 'Expense',
                        data: expenses.length ? expenses : [0],
                        backgroundColor: '#ef4444',
                        borderRadius: 4,
                        borderWidth: 0,
                        barPercentage: 0.6,
                        categoryPercentage: 0.5
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: { color: '#9ca3af', font: { family: 'Outfit', weight: '500' } }
                    },
                    tooltip: {
                        padding: 10,
                        titleFont: { family: 'Outfit' },
                        bodyFont: { family: 'Inter' }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: '#9ca3af', font: { family: 'Inter', size: 11 } }
                    },
                    y: {
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: { color: '#9ca3af', font: { family: 'Inter', size: 11 } }
                    }
                }
            }
        });

        const catCtx = document.getElementById('categoryChart').getContext('2d');
        const categories = categoryBreakdown.map(item => item.category);
        const categoryTotals = categoryBreakdown.map(item => parseFloat(item.total));
        
        const chartColors = [
            '#6366f1', // Indigo
            '#f43f5e', // Rose
            '#f59e0b', // Amber
            '#06b6d4', // Cyan
            '#8b5cf6', // Violet
            '#10b981', // Emerald
            '#14b8a6', // Teal
            '#ec4899', // Pink
            '#6b7280'  // Gray
        ];

        if (categoryChart) {
            categoryChart.destroy();
        }

        categoryChart = new Chart(catCtx, {
            type: 'doughnut',
            data: {
                labels: categories.length ? categories : ['No Expenses'],
                datasets: [{
                    data: categoryTotals.length ? categoryTotals : [1],
                    backgroundColor: categories.length ? chartColors.slice(0, categories.length) : ['rgba(255, 255, 255, 0.05)'],
                    borderWidth: 2,
                    borderColor: '#111827',
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#9ca3af', boxWidth: 12, padding: 15, font: { family: 'Inter', size: 11 } }
                    },
                    tooltip: {
                        enabled: categories.length > 0,
                        padding: 10,
                        titleFont: { family: 'Outfit' },
                        bodyFont: { family: 'Inter' }
                    }
                },
                cutout: '70%'
            }
        });
    };

    // Close Modals logic
    const closeAllModals = () => {
        closeModalEl(transactionModal);
        closeModalEl(accountModal);
        closeModalEl(goalModal);
        closeModalEl(contributionModal);
        
        transactionForm.reset();
        accountForm.reset();
        goalForm.reset();
        contributionForm.reset();
        
        transId.value = '';
        document.getElementById('acct-id').value = '';
        document.getElementById('goal-id').value = '';
        document.getElementById('contrib-goal-id').value = '';
        setTodayDate();
    };

    // --- TRANSACTION ACTIONS ---
    const editTransaction = (tx) => {
        transId.value = tx.id;
        transTitle.value = tx.title;
        transAmount.value = tx.amount;
        transType.value = tx.type;
        transCategory.value = tx.category;
        transDate.value = tx.transaction_date;
        transNotes.value = tx.notes || '';
        transAccount.value = tx.account_id;
        transPaymentMethod.value = tx.payment_method || 'Cash';
        transTags.value = tx.tags || '';
        
        modalTitle.textContent = 'Edit Transaction';
        openModalEl(transactionModal);
    };

    const deleteTransaction = async (id) => {
        if (!confirm('Are you sure you want to delete this transaction?')) return;

        try {
            const response = await fetch('save.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'delete', id: id })
            });
            const result = await response.json();

            if (result.status === 'success') {
                showToast('Transaction deleted successfully!');
                loadDashboard();
            } else {
                showToast(result.message || 'Failed to delete transaction', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Network error while deleting transaction', 'error');
        }
    };

    // Transaction Submit handler
    transactionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const payload = {
            action: transId.value ? 'update' : 'create',
            id: transId.value ? parseInt(transId.value) : undefined,
            title: transTitle.value.trim(),
            amount: parseFloat(transAmount.value),
            type: transType.value,
            category: transCategory.value,
            transaction_date: transDate.value,
            notes: transNotes.value.trim() || null,
            account_id: parseInt(transAccount.value),
            payment_method: transPaymentMethod.value,
            tags: transTags.value.trim()
        };

        try {
            const response = await fetch('save.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await response.json();

            if (result.status === 'success') {
                showToast(transId.value ? 'Transaction updated successfully!' : 'Transaction added successfully!');
                closeAllModals();
                loadDashboard();
            } else {
                const errorMsg = result.errors ? result.errors.join(', ') : (result.message || 'Operation failed');
                showToast(errorMsg, 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Network error while saving transaction', 'error');
        }
    });

    // --- ACCOUNT ACTIONS ---
    const openEditAccountModal = (acct) => {
        document.getElementById('acct-id').value = acct.id;
        document.getElementById('acct-name').value = acct.name;
        document.getElementById('acct-type').value = acct.type;
        document.getElementById('acct-balance').value = acct.initial_balance;
        document.getElementById('acct-color').value = acct.color;
        
        accountModalTitle.textContent = 'Edit Account';
        openModalEl(accountModal);
    };

    const deleteAccountConfirm = async (id) => {
        if (!confirm('Are you sure you want to delete this account? Any associated transactions will prevent deletion unless deleted first.')) return;

        try {
            const response = await fetch('save.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'delete_account', id: id })
            });
            const result = await response.json();

            if (result.status === 'success') {
                showToast('Account deleted successfully!');
                loadDashboard();
            } else {
                showToast(result.message || 'Failed to delete account', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Network error while deleting account', 'error');
        }
    };

    // Account Submit handler
    accountForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const idVal = document.getElementById('acct-id').value;
        const payload = {
            action: idVal ? 'save_account' : 'save_account', // same endpoint action logic
            id: idVal ? parseInt(idVal) : undefined,
            name: document.getElementById('acct-name').value.trim(),
            type: document.getElementById('acct-type').value,
            initial_balance: parseFloat(document.getElementById('acct-balance').value),
            color: document.getElementById('acct-color').value
        };

        try {
            const response = await fetch('save.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await response.json();

            if (result.status === 'success') {
                showToast(idVal ? 'Account updated successfully!' : 'Account created successfully!');
                closeAllModals();
                loadDashboard();
            } else {
                showToast(result.message || 'Operation failed', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Network error while saving account', 'error');
        }
    });

    // --- GOAL ACTIONS ---
    const openEditGoalModal = (goal) => {
        document.getElementById('goal-id').value = goal.id;
        document.getElementById('goal-name').value = goal.name;
        document.getElementById('goal-target').value = goal.target_amount;
        document.getElementById('goal-date').value = goal.target_date;
        document.getElementById('goal-emoji').value = goal.emoji;
        document.getElementById('goal-saved').value = goal.saved_amount;
        
        goalModalTitle.textContent = 'Edit Savings Goal';
        openModalEl(goalModal);
    };

    const deleteGoalConfirm = async (id) => {
        if (!confirm('Are you sure you want to delete this savings goal?')) return;

        try {
            const response = await fetch('save.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'delete_goal', id: id })
            });
            const result = await response.json();

            if (result.status === 'success') {
                showToast('Savings goal deleted successfully!');
                loadDashboard();
            } else {
                showToast(result.message || 'Failed to delete goal', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Network error while deleting goal', 'error');
        }
    };

    // Goal Submit handler
    goalForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const idVal = document.getElementById('goal-id').value;
        const payload = {
            action: idVal ? 'save_goal' : 'save_goal',
            id: idVal ? parseInt(idVal) : undefined,
            name: document.getElementById('goal-name').value.trim(),
            target_amount: parseFloat(document.getElementById('goal-target').value),
            target_date: document.getElementById('goal-date').value,
            emoji: document.getElementById('goal-emoji').value.trim(),
            saved_amount: parseFloat(document.getElementById('goal-saved').value)
        };

        try {
            const response = await fetch('save.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await response.json();

            if (result.status === 'success') {
                showToast(idVal ? 'Goal updated successfully!' : 'Goal created successfully!');
                closeAllModals();
                loadDashboard();
            } else {
                showToast(result.message || 'Operation failed', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Network error while saving goal', 'error');
        }
    });

    // --- CONTRIBUTION ACTIONS ---
    const openContribModal = (goal) => {
        document.getElementById('contrib-goal-id').value = goal.id;
        document.getElementById('contrib-goal-name').textContent = `${goal.emoji} ${goal.name}`;
        document.getElementById('contrib-amount').value = '';
        
        openModalEl(contributionModal);
    };

    // Contribution Submit handler
    contributionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const payload = {
            action: 'contribute_goal',
            goal_id: parseInt(document.getElementById('contrib-goal-id').value),
            account_id: parseInt(document.getElementById('contrib-account').value),
            amount: parseFloat(document.getElementById('contrib-amount').value)
        };

        try {
            const response = await fetch('save.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await response.json();

            if (result.status === 'success') {
                showToast('Contribution successfully transferred!');
                closeAllModals();
                loadDashboard();
            } else {
                showToast(result.message || 'Contribution failed', 'error');
            }
        } catch (error) {
            console.error(error);
            showToast('Network error while processing contribution', 'error');
        }
    });


    // Live Search input handler with Debounce
    let debounceTimer;
    searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            loadDashboard();
        }, 300);
    });

    // Helpers
    const escapeHtml = (text) => {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const options = { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' };
        return new Date(dateStr).toLocaleDateString('en-US', options);
    };

    const formatMonthLabel = (monthStr) => {
        const [year, month] = monthStr.split('-');
        const date = new Date(Date.UTC(parseInt(year), parseInt(month) - 1, 1));
        return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    };

    // Filter Listeners
    filterType.addEventListener('change', loadDashboard);
    filterCategory.addEventListener('change', loadDashboard);
    filterAccount.addEventListener('change', loadDashboard);
    sortBy.addEventListener('change', loadDashboard);

    // Modal Control Listeners
    // 1. Transaction
    addTransactionBtn.addEventListener('click', () => {
        modalTitle.textContent = 'Add Transaction';
        setTodayDate();
        openModalEl(transactionModal);
    });
    modalCloseBtn.addEventListener('click', closeAllModals);
    modalCancelBtn.addEventListener('click', closeAllModals);
    modalOverlay.addEventListener('click', closeAllModals);

    // 2. Account
    addAccountBtn.addEventListener('click', () => {
        accountModalTitle.textContent = 'Add Account';
        openModalEl(accountModal);
    });
    accountModalCloseBtn.addEventListener('click', closeAllModals);
    accountModalCancelBtn.addEventListener('click', closeAllModals);
    accountModalOverlay.addEventListener('click', closeAllModals);

    // 3. Goal
    addGoalBtn.addEventListener('click', () => {
        goalModalTitle.textContent = 'Add Savings Goal';
        setTodayDate();
        openModalEl(goalModal);
    });
    goalModalCloseBtn.addEventListener('click', closeAllModals);
    goalModalCancelBtn.addEventListener('click', closeAllModals);
    goalModalOverlay.addEventListener('click', closeAllModals);

    // 4. Contribution
    contribModalCloseBtn.addEventListener('click', closeAllModals);
    contribModalCancelBtn.addEventListener('click', closeAllModals);
    contributionModalOverlay.addEventListener('click', closeAllModals);

    // Initial Loading
    setTodayDate();
    loadDashboard();
});