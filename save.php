<?php
// save.php - Add, edit, or delete transactions, accounts, and savings goals

header('Content-Type: application/json');
require_once 'db.php';

function recalculateRunningBalances($pdo) {
    // Fetch all accounts
    $acctStmt = $pdo->query("SELECT id, initial_balance FROM accounts");
    $accounts = $acctStmt->fetchAll();
    
    $updateStmt = $pdo->prepare("UPDATE transactions SET current_balance = ? WHERE id = ?");
    
    foreach ($accounts as $acct) {
        $acctId = $acct['id'];
        $runningBalance = floatval($acct['initial_balance']);
        
        $txStmt = $pdo->prepare("SELECT id, amount, type FROM transactions WHERE account_id = ? ORDER BY transaction_date ASC, id ASC");
        $txStmt->execute([$acctId]);
        $transactions = $txStmt->fetchAll();
        
        foreach ($transactions as $tx) {
            if ($tx['type'] === 'income') {
                $runningBalance += floatval($tx['amount']);
            } else {
                $runningBalance -= floatval($tx['amount']);
            }
            $updateStmt->execute([$runningBalance, $tx['id']]);
        }
    }
}

// Get request body
$input = file_get_contents('php://input');
$data = json_decode($input, true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid JSON input']);
    exit;
}

$action = isset($data['action']) ? trim($data['action']) : '';

$allowedActions = ['create', 'update', 'delete', 'save_account', 'delete_account', 'save_goal', 'delete_goal', 'contribute_goal'];
if (!in_array($action, $allowedActions)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid or missing action']);
    exit;
}

// ACTION: save_account
if ($action === 'save_account') {
    $id = isset($data['id']) ? intval($data['id']) : 0;
    $name = isset($data['name']) ? trim($data['name']) : '';
    $type = isset($data['type']) ? trim($data['type']) : '';
    $initial_balance = isset($data['initial_balance']) ? floatval($data['initial_balance']) : 0.00;
    $color = isset($data['color']) ? trim($data['color']) : '#6366f1';

    if (empty($name) || empty($type)) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Account Name and Type are required']);
        exit;
    }

    try {
        if ($id > 0) {
            $stmt = $pdo->prepare("UPDATE accounts SET name = ?, type = ?, initial_balance = ?, color = ? WHERE id = ?");
            $stmt->execute([$name, $type, $initial_balance, $color, $id]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO accounts (name, type, initial_balance, color) VALUES (?, ?, ?, ?)");
            $stmt->execute([$name, $type, $initial_balance, $color]);
            $id = $pdo->lastInsertId();
        }
        recalculateRunningBalances($pdo);
        echo json_encode(['status' => 'success', 'message' => 'Account saved successfully', 'data' => ['id' => $id]]);
    } catch (\PDOException $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Database error: ' . $e->getMessage()]);
    }
    exit;
}

// ACTION: delete_account
if ($action === 'delete_account') {
    $id = isset($data['id']) ? intval($data['id']) : 0;
    if ($id <= 1) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Cannot delete default main account']);
        exit;
    }

    try {
        // Check transactions
        $chk = $pdo->prepare("SELECT COUNT(*) FROM transactions WHERE account_id = ?");
        $chk->execute([$id]);
        if ($chk->fetchColumn() > 0) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'message' => 'Cannot delete account with existing transactions. Delete or move them first.']);
            exit;
        }

        $stmt = $pdo->prepare("DELETE FROM accounts WHERE id = ?");
        $stmt->execute([$id]);
        echo json_encode(['status' => 'success', 'message' => 'Account deleted successfully']);
    } catch (\PDOException $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Database error: ' . $e->getMessage()]);
    }
    exit;
}

// ACTION: save_goal
if ($action === 'save_goal') {
    $id = isset($data['id']) ? intval($data['id']) : 0;
    $name = isset($data['name']) ? trim($data['name']) : '';
    $target_amount = isset($data['target_amount']) ? floatval($data['target_amount']) : 0.00;
    $saved_amount = isset($data['saved_amount']) ? floatval($data['saved_amount']) : 0.00;
    $target_date = isset($data['target_date']) ? trim($data['target_date']) : '';
    $emoji = isset($data['emoji']) ? trim($data['emoji']) : '🚗';

    if (empty($name) || $target_amount <= 0 || empty($target_date)) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Goal Name, Target Amount, and Target Date are required']);
        exit;
    }

    try {
        if ($id > 0) {
            $stmt = $pdo->prepare("UPDATE savings_goals SET name = ?, target_amount = ?, saved_amount = ?, target_date = ?, emoji = ? WHERE id = ?");
            $stmt->execute([$name, $target_amount, $saved_amount, $target_date, $emoji, $id]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO savings_goals (name, target_amount, saved_amount, target_date, emoji) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([$name, $target_amount, $saved_amount, $target_date, $emoji]);
            $id = $pdo->lastInsertId();
        }
        echo json_encode(['status' => 'success', 'message' => 'Savings goal saved successfully', 'data' => ['id' => $id]]);
    } catch (\PDOException $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Database error: ' . $e->getMessage()]);
    }
    exit;
}

// ACTION: delete_goal
if ($action === 'delete_goal') {
    $id = isset($data['id']) ? intval($data['id']) : 0;
    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Invalid goal ID']);
        exit;
    }

    try {
        $stmt = $pdo->prepare("DELETE FROM savings_goals WHERE id = ?");
        $stmt->execute([$id]);
        echo json_encode(['status' => 'success', 'message' => 'Savings goal deleted successfully']);
    } catch (\PDOException $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Database error: ' . $e->getMessage()]);
    }
    exit;
}

// ACTION: contribute_goal
if ($action === 'contribute_goal') {
    $goal_id = isset($data['goal_id']) ? intval($data['goal_id']) : 0;
    $account_id = isset($data['account_id']) ? intval($data['account_id']) : 0;
    $amount = isset($data['amount']) ? floatval($data['amount']) : 0.00;

    if ($goal_id <= 0 || $account_id <= 0 || $amount <= 0) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Valid Goal, Account, and Amount are required']);
        exit;
    }

    try {
        $pdo->beginTransaction();

        $goalStmt = $pdo->prepare("SELECT name FROM savings_goals WHERE id = ?");
        $goalStmt->execute([$goal_id]);
        $goal = $goalStmt->fetch();
        if (!$goal) {
            throw new \Exception("Savings goal not found");
        }

        $updateGoal = $pdo->prepare("UPDATE savings_goals SET saved_amount = saved_amount + ? WHERE id = ?");
        $updateGoal->execute([$amount, $goal_id]);

        $title = "Savings Goal Contrib: " . $goal['name'];
        $type = "expense";
        $category = "Savings";
        $transaction_date = date('Y-m-d');
        $notes = "Auto-generated savings contribution to " . $goal['name'];

        $insertTx = $pdo->prepare("INSERT INTO transactions (account_id, title, amount, type, category, transaction_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $insertTx->execute([$account_id, $title, $amount, $type, $category, $transaction_date, $notes]);

        $pdo->commit();
        recalculateRunningBalances($pdo);
        echo json_encode(['status' => 'success', 'message' => 'Contributed to savings goal successfully']);
    } catch (\Exception $e) {
        $pdo->rollBack();
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
    exit;
}

// ACTION: delete transaction
if ($action === 'delete') {
    $id = isset($data['id']) ? intval($data['id']) : 0;
    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Invalid transaction ID']);
        exit;
    }

    try {
        $stmt = $pdo->prepare("DELETE FROM transactions WHERE id = ?");
        $stmt->execute([$id]);
        
        if ($stmt->rowCount() > 0) {
            recalculateRunningBalances($pdo);
            echo json_encode(['status' => 'success', 'message' => 'Transaction deleted successfully']);
        } else {
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Transaction not found']);
        }
    } catch (\PDOException $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Failed to delete transaction: ' . $e->getMessage()]);
    }
    exit;
}

// TRANSACTION CREATE & UPDATE VALIDATIONS
$id = isset($data['id']) ? intval($data['id']) : 0;
$account_id = isset($data['account_id']) ? intval($data['account_id']) : 1;
$title = isset($data['title']) ? trim($data['title']) : '';
$amount = isset($data['amount']) ? floatval($data['amount']) : 0.0;
$type = isset($data['type']) ? trim($data['type']) : '';
$category = isset($data['category']) ? trim($data['category']) : '';
$transaction_date = isset($data['transaction_date']) ? trim($data['transaction_date']) : '';
$notes = isset($data['notes']) ? trim($data['notes']) : null;
$payment_method = isset($data['payment_method']) ? trim($data['payment_method']) : 'Cash';
$tags = isset($data['tags']) ? trim($data['tags']) : '';

$errors = [];

if (empty($title)) {
    $errors[] = 'Title is required';
} elseif (strlen($title) > 255) {
    $errors[] = 'Title must be under 255 characters';
}

if ($amount <= 0) {
    $errors[] = 'Amount must be greater than zero';
}

if (!in_array($type, ['income', 'expense'])) {
    $errors[] = 'Type must be either "income" or "expense"';
}

if (empty($category)) {
    $errors[] = 'Category is required';
}

if (empty($transaction_date)) {
    $errors[] = 'Transaction date is required';
} else {
    $d = DateTime::createFromFormat('Y-m-d', $transaction_date);
    if (!$d || $d->format('Y-m-d') !== $transaction_date) {
        $errors[] = 'Invalid date format (must be YYYY-MM-DD)';
    }
}

// Verify Account Exists
$chkAcct = $pdo->prepare("SELECT id FROM accounts WHERE id = ?");
$chkAcct->execute([$account_id]);
if (!$chkAcct->fetch()) {
    $errors[] = 'Selected account does not exist';
}

if (!empty($errors)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'errors' => $errors]);
    exit;
}

if ($action === 'create') {
    try {
        $stmt = $pdo->prepare("INSERT INTO transactions (account_id, title, amount, type, category, transaction_date, notes, payment_method, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$account_id, $title, $amount, $type, $category, $transaction_date, $notes, $payment_method, $tags]);
        $newId = $pdo->lastInsertId();
        recalculateRunningBalances($pdo);
        echo json_encode([
            'status' => 'success',
            'message' => 'Transaction added successfully',
            'data' => ['id' => $newId]
        ]);
    } catch (\PDOException $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Database error: ' . $e->getMessage()]);
    }
} elseif ($action === 'update') {
    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Invalid transaction ID for update']);
        exit;
    }

    try {
        $chk = $pdo->prepare("SELECT id FROM transactions WHERE id = ?");
        $chk->execute([$id]);
        if (!$chk->fetch()) {
            http_response_code(404);
            echo json_encode(['status' => 'error', 'message' => 'Transaction not found']);
            exit;
        }

        $stmt = $pdo->prepare("UPDATE transactions SET account_id = ?, title = ?, amount = ?, type = ?, category = ?, transaction_date = ?, notes = ?, payment_method = ?, tags = ? WHERE id = ?");
        $stmt->execute([$account_id, $title, $amount, $type, $category, $transaction_date, $notes, $payment_method, $tags, $id]);
        recalculateRunningBalances($pdo);
        echo json_encode([
            'status' => 'success',
            'message' => 'Transaction updated successfully',
            'data' => ['id' => $id]
        ]);
    } catch (\PDOException $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Database error: ' . $e->getMessage()]);
    }
}
