<?php
// get_transactions.php - Retrieve transactions, accounts, savings goals, and aggregated statistics

header('Content-Type: application/json');
require_once 'db.php';

// Get query parameters for filtering and sorting
$search = isset($_GET['search']) ? trim($_GET['search']) : '';
$type = isset($_GET['type']) ? trim($_GET['type']) : 'all';
$category = isset($_GET['category']) ? trim($_GET['category']) : 'all';
$sort_by = isset($_GET['sort_by']) ? trim($_GET['sort_by']) : 'date_desc';
$account_id_filter = isset($_GET['account_id']) ? trim($_GET['account_id']) : 'all';

// 1. Base SQL query for listing transactions (joined with accounts)
$query = "SELECT t.*, a.name AS account_name, a.color AS account_color 
          FROM transactions t 
          LEFT JOIN accounts a ON t.account_id = a.id 
          WHERE 1=1";
$params = [];

if (!empty($search)) {
    $query .= " AND (t.title LIKE ? OR t.notes LIKE ? OR t.tags LIKE ?)";
    $params[] = "%$search%";
    $params[] = "%$search%";
    $params[] = "%$search%";
}

if ($type !== 'all' && in_array($type, ['income', 'expense'])) {
    $query .= " AND t.type = ?";
    $params[] = $type;
}

if ($category !== 'all' && !empty($category)) {
    $query .= " AND t.category = ?";
    $params[] = $category;
}

if ($account_id_filter !== 'all' && !empty($account_id_filter)) {
    $query .= " AND t.account_id = ?";
    $params[] = intval($account_id_filter);
}

// Sorting logic
switch ($sort_by) {
    case 'date_asc':
        $query .= " ORDER BY t.transaction_date ASC, t.id ASC";
        break;
    case 'amount_desc':
        $query .= " ORDER BY t.amount DESC, t.id DESC";
        break;
    case 'amount_asc':
        $query .= " ORDER BY t.amount ASC, t.id ASC";
        break;
    case 'date_desc':
    default:
        $query .= " ORDER BY t.transaction_date DESC, t.id DESC";
        break;
}

try {
    // 1. Fetch transactions list
    $stmt = $pdo->prepare($query);
    $stmt->execute($params);
    $transactions = $stmt->fetchAll();

    // 2. Fetch Initial Balance for net calculations
    $initialBalanceQuery = "SELECT SUM(initial_balance) FROM accounts";
    $initialParams = [];
    if ($account_id_filter !== 'all' && !empty($account_id_filter)) {
        $initialBalanceQuery = "SELECT initial_balance FROM accounts WHERE id = ?";
        $initialParams[] = intval($account_id_filter);
    }
    $initialStmt = $pdo->prepare($initialBalanceQuery);
    $initialStmt->execute($initialParams);
    $initialBalance = floatval($initialStmt->fetchColumn());

    // 3. Fetch KPI aggregates filtered by account
    $kpiQuery = "
        SELECT 
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expense
        FROM transactions
        WHERE 1=1
    ";
    $kpiParams = [];
    if ($account_id_filter !== 'all' && !empty($account_id_filter)) {
        $kpiQuery .= " AND account_id = ?";
        $kpiParams[] = intval($account_id_filter);
    }
    
    $kpiStmt = $pdo->prepare($kpiQuery);
    $kpiStmt->execute($kpiParams);
    $kpis = $kpiStmt->fetch();
    
    $totalIncome = floatval($kpis['total_income']);
    $totalExpense = floatval($kpis['total_expense']);
    $balance = $initialBalance + $totalIncome - $totalExpense;
    
    // Savings Rate = ((Income - Expenses) / Income) * 100
    $savingsRate = ($totalIncome > 0) ? max(0, (($totalIncome - $totalExpense) / $totalIncome) * 100) : 0;

    // 4. Fetch Category breakdown for expenses
    $catQuery = "
        SELECT category, SUM(amount) AS total
        FROM transactions
        WHERE type = 'expense'
    ";
    $catParams = [];
    if ($account_id_filter !== 'all' && !empty($account_id_filter)) {
        $catQuery .= " AND account_id = ?";
        $catParams[] = intval($account_id_filter);
    }
    $catQuery .= " GROUP BY category ORDER BY total DESC";
    
    $catStmt = $pdo->prepare($catQuery);
    $catStmt->execute($catParams);
    $categoryBreakdown = $catStmt->fetchAll();

    // 5. Fetch Monthly Trend
    $trendQuery = "
        SELECT 
            DATE_FORMAT(transaction_date, '%Y-%m') AS month,
            SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
            SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
        FROM transactions
        WHERE 1=1
    ";
    $trendParams = [];
    if ($account_id_filter !== 'all' && !empty($account_id_filter)) {
        $trendQuery .= " AND account_id = ?";
        $trendParams[] = intval($account_id_filter);
    }
    $trendQuery .= " GROUP BY DATE_FORMAT(transaction_date, '%Y-%m') ORDER BY month ASC LIMIT 12";
    
    $trendStmt = $pdo->prepare($trendQuery);
    $trendStmt->execute($trendParams);
    $monthlyTrend = $trendStmt->fetchAll();

    // 6. Fetch Accounts with current computed balances
    $accountsQuery = "
        SELECT 
            a.id, a.name, a.type, a.initial_balance, a.color,
            (a.initial_balance + 
             COALESCE((SELECT SUM(amount) FROM transactions WHERE account_id = a.id AND type = 'income'), 0) - 
             COALESCE((SELECT SUM(amount) FROM transactions WHERE account_id = a.id AND type = 'expense'), 0)
            ) AS balance
        FROM accounts a
        ORDER BY a.name ASC
    ";
    $accounts = $pdo->query($accountsQuery)->fetchAll();

    // 7. Fetch Savings Goals
    $savingsGoals = $pdo->query("SELECT * FROM savings_goals ORDER BY target_date ASC")->fetchAll();

    echo json_encode([
        'status' => 'success',
        'data' => [
            'transactions' => $transactions,
            'accounts' => $accounts,
            'savings_goals' => $savingsGoals,
            'summary' => [
                'total_income' => $totalIncome,
                'total_expense' => $totalExpense,
                'balance' => $balance,
                'savings_rate' => round($savingsRate, 1)
            ],
            'category_breakdown' => $categoryBreakdown,
            'monthly_trend' => $monthlyTrend
        ]
    ]);

} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database query failure: ' . $e->getMessage()
    ]);
}