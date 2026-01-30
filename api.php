<?php
// Force no caching for all responses
header("Cache-Control: no-cache, no-store, must-revalidate, max-age=0");
header("Pragma: no-cache");
header("Expires: 0");
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('X-XSS-Protection: 1; mode=block');

// Security headers for InfinityFree
ini_set('display_errors', 0);
error_reporting(E_ALL);
set_error_handler('secureErrorHandler');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

session_start();
session_regenerate_id(true);

// Database configuration (InfinityFree)
$host = 'sql303.infinityfree.com';
$dbname = 'if0_40902337_l9uitha_app';
$username = 'if0_40902337';
$password = 'iriia2025re2sd';

// Constants
define('MAX_IMAGE_SIZE', 5 * 1024 * 1024);
define('ALLOWED_IMAGE_TYPES', ['image/jpeg', 'image/png', 'image/webp']);
define('IMAGE_COMPRESSION_QUALITY', 85);
define('RATE_LIMIT_WINDOW', 300);
define('RATE_LIMIT_ATTEMPTS', 5);

// Error handling
function secureErrorHandler($errno, $errstr, $errfile, $errline) {
    error_log("Error: [$errno] $errstr in $errfile on line $errline", 0);
    return true;
}

// Database connection with error handling
try {
    $pdo = new PDO(
        "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5
        ]
    );
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database connection failed']);
    exit();
}

// Security Functions
function generateCSRFToken() {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function validateCSRFToken($token) {
    return isset($_SESSION['csrf_token']) && hash_equals($_SESSION['csrf_token'], $token);
}

function checkRateLimit($identifier) {
    $key = 'rate_limit_' . hash('sha256', $identifier);
    $now = time();
    
    if (!isset($_SESSION[$key])) {
        $_SESSION[$key] = ['count' => 1, 'start' => $now];
        return true;
    }
    
    $data = $_SESSION[$key];
    
    if ($now - $data['start'] > RATE_LIMIT_WINDOW) {
        $_SESSION[$key] = ['count' => 1, 'start' => $now];
        return true;
    }
    
    if ($data['count'] >= RATE_LIMIT_ATTEMPTS) {
        return false;
    }
    
    $_SESSION[$key]['count']++;
    return true;
}

function sanitizeInput($data) {
    if (is_array($data)) {
        return array_map('sanitizeInput', $data);
    }
    $data = trim($data);
    $data = stripslashes($data);
    return htmlspecialchars($data, ENT_QUOTES, 'UTF-8');
}

function validateEmail($email) {
    // Check basic email format
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    
    // Check if email is from @hns-re2sd.dz domain
    if (!preg_match('/@hns-re2sd\.dz$/i', $email)) {
        return false;
    }
    
    return true;
}

function validatePassword($password) {
    if (strlen($password) < 8) {
        return "Password must be at least 8 characters";
    }
    if (!preg_match('/[A-Z]/', $password)) {
        return "Password must contain uppercase letter";
    }
    if (!preg_match('/[a-z]/', $password)) {
        return "Password must contain lowercase letter";
    }
    if (!preg_match('/[0-9]/', $password)) {
        return "Password must contain a number";
    }
    return true;
}

function validatePhoneNumber($phone) {
    return preg_match('/^[\d\s\-\+\(\)]{10,}$/', $phone) ? true : false;
}

function processImage($base64Image) {
    try {
        // Remove data URI prefix
        if (strpos($base64Image, 'data:image') === 0) {
            list($type, $base64Image) = explode(';', $base64Image);
            list(, $base64Image) = explode(',', $base64Image);
        }
        
        $imageData = base64_decode($base64Image, true);
        if (!$imageData) {
            return ['success' => false, 'message' => 'Invalid image data'];
        }
        
        // Check image size
        if (strlen($imageData) > MAX_IMAGE_SIZE) {
            return ['success' => false, 'message' => 'Image too large'];
        }
        
        // Validate image type using GD
        $image = imagecreatefromstring($imageData);
        if (!$image) {
            return ['success' => false, 'message' => 'Invalid image format'];
        }
        
        // Compress image
        $width = imagesx($image);
        $height = imagesy($image);
        
        $maxWidth = 800;
        $maxHeight = 600;
        
        if ($width > $maxWidth || $height > $maxHeight) {
            $ratio = min($maxWidth / $width, $maxHeight / $height);
            $newWidth = (int)($width * $ratio);
            $newHeight = (int)($height * $ratio);
            
            $resized = imagecreatetruecolor($newWidth, $newHeight);
            imagecopyresampled($resized, $image, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);
            $image = $resized;
        }
        
        ob_start();
        imagejpeg($image, null, IMAGE_COMPRESSION_QUALITY);
        $compressedImage = ob_get_clean();
        imagedestroy($image);
        
        $compressedBase64 = 'data:image/jpeg;base64,' . base64_encode($compressedImage);
        
        return ['success' => true, 'image' => $compressedBase64];
        
    } catch (Exception $e) {
        error_log("Image processing error: " . $e->getMessage());
        return ['success' => false, 'message' => 'Image processing failed'];
    }
}

// Get request method and data
$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true) ?? [];

// Handle GET requests
if ($method === 'GET') {
    if (isset($_GET['action'])) {
        switch ($_GET['action']) {
            case 'get_items':
                getItems($pdo);
                break;
            case 'get_csrf_token':
                echo json_encode(['success' => true, 'token' => generateCSRFToken()]);
                break;
            default:
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid action']);
        }
    }
    exit();
}

// Handle POST requests
if ($method === 'POST') {
    $action = $input['action'] ?? '';
    
    switch ($action) {
        case 'signup':
            signup($pdo, $input);
            break;
        case 'login':
            login($pdo, $input);
            break;
        case 'create_item':
            createItem($pdo, $input);
            break;
        case 'update_item':
            updateItem($pdo, $input);
            break;
        case 'delete_item':
            deleteItem($pdo, $input);
            break;
        case 'tag_item':
            tagItem($pdo, $input);
            break;
        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid action']);
    }
    exit();
}

http_response_code(405);
echo json_encode(['success' => false, 'message' => 'Method not allowed']);

// API Functions

function signup($pdo, $data) {
    try {
        // Sanitize input
        $email = sanitizeInput($data['email'] ?? '');
        $password = $data['password'] ?? '';
        $name = sanitizeInput($data['name'] ?? '');
        $phone = sanitizeInput($data['phone'] ?? '');
        
        // Validate required fields (phone is optional)
        if (empty($email) || empty($password) || empty($name)) {
            echo json_encode(['success' => false, 'message' => 'Email, password and name are required']);
            return;
        }
        
        if (!validateEmail($email)) {
            echo json_encode(['success' => false, 'message' => 'Please use your school email (@hns-re2sd.dz)']);
            return;
        }
        
        // Validate phone only if provided
        if (!empty($phone) && !validatePhoneNumber($phone)) {
            echo json_encode(['success' => false, 'message' => 'Invalid phone format']);
            return;
        }
        
        $passwordValidation = validatePassword($password);
        if ($passwordValidation !== true) {
            echo json_encode(['success' => false, 'message' => $passwordValidation]);
            return;
        }
        
        // Rate limiting
        if (!checkRateLimit('signup_' . $email)) {
            http_response_code(429);
            echo json_encode(['success' => false, 'message' => 'Too many attempts']);
            return;
        }
        
        // Check if email exists
        $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ? LIMIT 1");
        $stmt->execute([$email]);
        if ($stmt->fetch()) {
            echo json_encode(['success' => false, 'message' => 'Email already registered']);
            return;
        }
        
        // Hash password
        $hashedPassword = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
        
        // Insert user with optional phone
        $stmt = $pdo->prepare("
            INSERT INTO users (email, password, name, phone, created_at) 
            VALUES (?, ?, ?, ?, NOW())
        ");
        
        if ($stmt->execute([$email, $hashedPassword, $name, !empty($phone) ? $phone : NULL])) {
            $userId = $pdo->lastInsertId();
            
            $stmt = $pdo->prepare("SELECT id, email, name, phone FROM users WHERE id = ?");
            $stmt->execute([$userId]);
            $user = $stmt->fetch();
            
            echo json_encode(['success' => true, 'message' => 'Account created', 'user' => $user]);
        } else {
            echo json_encode(['success' => false, 'message' => 'Signup failed']);
        }
        
    } catch (Exception $e) {
        error_log("Signup error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error']);
    }
}

function login($pdo, $data) {
    try {
        $email = sanitizeInput($data['email'] ?? '');
        $password = $data['password'] ?? '';
        
        if (empty($email) || empty($password)) {
            echo json_encode(['success' => false, 'message' => 'Email and password required']);
            return;
        }
        
        // Rate limiting
        if (!checkRateLimit('login_' . $email)) {
            http_response_code(429);
            echo json_encode(['success' => false, 'message' => 'Too many attempts']);
            return;
        }
        
        $stmt = $pdo->prepare("SELECT id, email, name, phone, password FROM users WHERE email = ? LIMIT 1");
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        
        if (!$user || !password_verify($password, $user['password'])) {
            echo json_encode(['success' => false, 'message' => 'Invalid credentials']);
            return;
        }
        
        unset($user['password']);
        echo json_encode(['success' => true, 'message' => 'Login successful', 'user' => $user]);
        
    } catch (Exception $e) {
        error_log("Login error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error']);
    }
}

function createItem($pdo, $data) {
    try {
        $title = sanitizeInput($data['title'] ?? '');
        $description = sanitizeInput($data['description'] ?? '');
        $category = sanitizeInput($data['category'] ?? '');
        $location = sanitizeInput($data['location'] ?? '');
        $contact = sanitizeInput($data['contact'] ?? '');
        $type = sanitizeInput($data['type'] ?? '');
        $userId = (int)($data['user_id'] ?? 0);
        $image = $data['image'] ?? '';
        
        // Validate required fields (contact and image are now optional)
        if (empty($title) || empty($description) || empty($category) || empty($location) || empty($userId)) {
            echo json_encode(['success' => false, 'message' => 'Title, description, category and location are required']);
            return;
        }
        
        // Process image if provided
        $processedImage = NULL;
        if (!empty($image)) {
            $imageResult = processImage($image);
            if (!$imageResult['success']) {
                echo json_encode(['success' => false, 'message' => $imageResult['message']]);
                return;
            }
            $processedImage = $imageResult['image'];
        }
        
        // Get user info
        $stmt = $pdo->prepare("SELECT name, email FROM users WHERE id = ? LIMIT 1");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        
        if (!$user) {
            echo json_encode(['success' => false, 'message' => 'User not found']);
            return;
        }
        
        // Insert item with optional contact and image
        $stmt = $pdo->prepare("
            INSERT INTO items 
            (user_id, type, title, description, category, location, contact, image, poster_name, email, date, created_at) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE(), NOW())
        ");
        
        if ($stmt->execute([
            $userId, $type, $title, $description, $category, $location, 
            !empty($contact) ? $contact : NULL,
            $processedImage,
            $user['name'], $user['email']
        ])) {
            echo json_encode(['success' => true, 'message' => 'Item posted', 'id' => $pdo->lastInsertId()]);
        } else {
            echo json_encode(['success' => false, 'message' => 'Failed to create item']);
        }
        
    } catch (Exception $e) {
        error_log("Create item error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error']);
    }
}

function updateItem($pdo, $data) {
    try {
        $id = (int)($data['id'] ?? 0);
        $title = sanitizeInput($data['title'] ?? '');
        $description = sanitizeInput($data['description'] ?? '');
        $category = sanitizeInput($data['category'] ?? '');
        $location = sanitizeInput($data['location'] ?? '');
        $contact = sanitizeInput($data['contact'] ?? '');
        $type = sanitizeInput($data['type'] ?? '');
        $userId = (int)($data['user_id'] ?? 0);
        $image = $data['image'] ?? '';
        
        if (empty($id) || empty($title)) {
            echo json_encode(['success' => false, 'message' => 'Missing required fields']);
            return;
        }
        
        // Verify ownership
        $stmt = $pdo->prepare("SELECT user_id FROM items WHERE id = ? LIMIT 1");
        $stmt->execute([$id]);
        $item = $stmt->fetch();
        
        if (!$item || $item['user_id'] != $userId) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Unauthorized']);
            return;
        }
        
        // Process image if provided
        if (!empty($image) && strpos($image, 'data:image') === 0) {
            $imageResult = processImage($image);
            if (!$imageResult['success']) {
                echo json_encode(['success' => false, 'message' => $imageResult['message']]);
                return;
            }
            $processedImage = $imageResult['image'];
        } else {
            $processedImage = null;
        }
        
        // Update item with optional contact
        if ($processedImage) {
            $stmt = $pdo->prepare("
                UPDATE items 
                SET type = ?, title = ?, description = ?, category = ?, location = ?, contact = ?, image = ?, updated_at = NOW() 
                WHERE id = ?
            ");
            $stmt->execute([$type, $title, $description, $category, $location, !empty($contact) ? $contact : NULL, $processedImage, $id]);
        } else {
            $stmt = $pdo->prepare("
                UPDATE items 
                SET type = ?, title = ?, description = ?, category = ?, location = ?, contact = ?, updated_at = NOW() 
                WHERE id = ?
            ");
            $stmt->execute([$type, $title, $description, $category, $location, !empty($contact) ? $contact : NULL, $id]);
        }
        
        echo json_encode(['success' => true, 'message' => 'Item updated']);
        
    } catch (Exception $e) {
        error_log("Update item error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error']);
    }
}

function deleteItem($pdo, $data) {
    try {
        // Convert to integers
        $id = (int)($data['id'] ?? 0);
        $userId = (int)($data['user_id'] ?? 0);
        
        error_log("Delete request - ID: $id, User ID: $userId");
        
        if (empty($id) || empty($userId)) {
            echo json_encode(['success' => false, 'message' => 'Missing required parameters']);
            return;
        }
        
        // Verify item exists and get ownership
        $stmt = $pdo->prepare("SELECT id, user_id FROM items WHERE id = ? LIMIT 1");
        $stmt->execute([$id]);
        $item = $stmt->fetch();
        
        error_log("Item found: " . json_encode($item));
        
        if (!$item) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Item not found in database']);
            return;
        }
        
        // Verify ownership with strict integer comparison
        if ((int)$item['user_id'] !== $userId) {
            error_log("Ownership mismatch - Item user_id: {$item['user_id']}, Request user_id: $userId");
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Unauthorized - you can only delete your own items']);
            return;
        }
        
        // Delete item
        $stmt = $pdo->prepare("DELETE FROM items WHERE id = ? AND user_id = ?");
        $result = $stmt->execute([$id, $userId]);
        
        error_log("Delete result - Success: " . ($result ? 'true' : 'false') . ", Rows affected: " . $stmt->rowCount());
        
        if ($result && $stmt->rowCount() > 0) {
            echo json_encode(['success' => true, 'message' => 'Item deleted successfully']);
        } else {
            echo json_encode(['success' => false, 'message' => 'Failed to delete item - no rows affected']);
        }
        
    } catch (Exception $e) {
        error_log("Delete item error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
    }
}

function tagItem($pdo, $data) {
    try {
        $itemId = (int)($data['item_id'] ?? 0);
        $userId = (int)($data['user_id'] ?? 0);
        
        if (empty($itemId) || empty($userId)) {
            echo json_encode(['success' => false, 'message' => 'Missing required parameters']);
            return;
        }
        
        // Check if item exists
        $stmt = $pdo->prepare("SELECT id, user_id FROM items WHERE id = ? LIMIT 1");
        $stmt->execute([$itemId]);
        $item = $stmt->fetch();
        
        if (!$item) {
            echo json_encode(['success' => false, 'message' => 'Item not found']);
            return;
        }
        
        // Prevent users from tagging their own posts
        if ((int)$item['user_id'] === $userId) {
            echo json_encode(['success' => false, 'message' => 'You cannot tag your own post']);
            return;
        }
        
        // Check if already tagged
        $stmt = $pdo->prepare("SELECT id FROM item_tags WHERE item_id = ? AND user_id = ? LIMIT 1");
        $stmt->execute([$itemId, $userId]);
        
        if ($stmt->fetch()) {
            echo json_encode(['success' => false, 'message' => 'You have already tagged this item']);
            return;
        }
        
        // Insert tag
        $stmt = $pdo->prepare("INSERT INTO item_tags (item_id, user_id, created_at) VALUES (?, ?, NOW())");
        
        if ($stmt->execute([$itemId, $userId])) {
            echo json_encode(['success' => true, 'message' => 'Item tagged successfully! The owner will be notified.']);
        } else {
            echo json_encode(['success' => false, 'message' => 'Failed to tag item']);
        }
        
    } catch (Exception $e) {
        error_log("Tag item error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error']);
    }
}

function getItems($pdo) {
    try {
        $stmt = $pdo->prepare("
            SELECT 
                i.id, i.user_id, i.type, i.title, i.description, i.category, i.location, 
                i.contact, i.image, i.poster_name, i.email, 
                DATE_FORMAT(i.date, '%d/%m/%Y') as date, i.created_at,
                COUNT(t.id) as tag_count,
                GROUP_CONCAT(t.user_id) as tagged_by
            FROM items i
            LEFT JOIN item_tags t ON i.id = t.item_id
            GROUP BY i.id
            ORDER BY i.created_at DESC
            LIMIT 1000
        ");
        $stmt->execute();
        $items = $stmt->fetchAll();
        
        echo json_encode(['success' => true, 'items' => $items]);
        
    } catch (Exception $e) {
        error_log("Get items error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error']);
    }
}
?>
