const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const session = require('express-session');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const SESSION_SECRET = process.env.SESSION_SECRET || 'secret_edit_platform_key';

// Ensure required directories exist
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'requests.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
}

// Database helper functions
function getRequests() {
  try {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading DB:', err);
    return [];
  }
}

function saveRequests(requests) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(requests, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing DB:', err);
  }
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    // Clean original name and append unique timestamp + random string
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const safeBaseName = path.basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_\-\u0600-\u06FF]/g, '_');
    cb(null, `${uniqueSuffix}-${safeBaseName}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB max file size limit
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Admin Auth Middleware
function requireAdminAuth(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }
  return res.status(401).json({ success: false, message: 'غير مصرح لك بالوصول. يرجى تسجيل الدخول.' });
}

// ==================== PUBLIC API ENDPOINTS ====================

// 1. Submit Edit Request
app.post('/api/requests', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'يرجى رفع ملف لتقديم الطلب' });
    }

    const { clientName, clientContact, editCategory, instructions, deadline } = req.body;

    if (!instructions || !instructions.trim()) {
      return res.status(400).json({ success: false, message: 'يرجى إدخال تفاصيل التعديل المطلوبة' });
    }

    const trackingId = 'EDIT-' + Math.random().toString(36).substring(2, 7).toUpperCase();

    const newRequest = {
      id: trackingId,
      createdAt: new Date().toISOString(),
      clientName: clientName ? clientName.trim() : 'غير محدد',
      clientContact: clientContact ? clientContact.trim() : 'غير محدد',
      editCategory: editCategory || 'تعديل عام',
      instructions: instructions.trim(),
      deadline: deadline || 'غير محدد',
      file: {
        originalName: req.file.originalname,
        storedName: req.file.filename,
        size: req.file.size,
        mimeType: req.file.mimetype
      },
      status: 'pending', // pending, in_progress, completed, cancelled
      adminNotes: ''
    };

    const requests = getRequests();
    requests.unshift(newRequest);
    saveRequests(requests);

    res.json({
      success: true,
      message: 'تم إرسال طلب التعديل بنجاح!',
      trackingId: trackingId
    });

  } catch (err) {
    console.error('Error submitting request:', err);
    res.status(500).json({ success: false, message: 'حدث خطأ في الخادم أثناء تقديم الطلب' });
  }
});

// 2. Track Request Status
app.get('/api/requests/track/:id', (req, res) => {
  const reqId = req.params.id.toUpperCase();
  const requests = getRequests();
  const found = requests.find(r => r.id === reqId);

  if (!found) {
    return res.status(404).json({ success: false, message: 'لم يتم العثور على طلب بهذا الرقم' });
  }

  res.json({
    success: true,
    request: {
      id: found.id,
      createdAt: found.createdAt,
      editCategory: found.editCategory,
      fileName: found.file.originalName,
      status: found.status
    }
  });
});

// ==================== ADMIN API ENDPOINTS ====================

// Admin Login
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    req.session.isAdmin = true;
    return res.json({ success: true, message: 'تم تسجيل الدخول بنجاح' });
  }
  return res.status(401).json({ success: false, message: 'كلمة المرور غير صحيحة' });
});

// Check Admin Status
app.get('/api/admin/check-auth', (req, res) => {
  if (req.session && req.session.isAdmin) {
    return res.json({ success: true, authenticated: true });
  }
  return res.json({ success: true, authenticated: false });
});

// Admin Logout
app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true, message: 'تم تسجيل الخروج' });
});

// Get All Requests (Admin Only)
app.get('/api/admin/requests', requireAdminAuth, (req, res) => {
  const requests = getRequests();
  res.json({ success: true, requests: requests });
});

// Download Uploaded File (Admin Only)
app.get('/api/admin/download/:filename', requireAdminAuth, (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(UPLOADS_DIR, filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send('الملف غير موجود علي الخادم');
  }

  // Find original name if available
  const requests = getRequests();
  const match = requests.find(r => r.file && r.file.storedName === filename);
  const downloadName = match ? match.file.originalName : filename;

  res.download(filePath, downloadName);
});

// Update Request Status / Admin Notes (Admin Only)
app.patch('/api/admin/requests/:id', requireAdminAuth, (req, res) => {
  const reqId = req.params.id;
  const { status, adminNotes } = req.body;

  let requests = getRequests();
  const index = requests.findIndex(r => r.id === reqId);

  if (index === -1) {
    return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
  }

  if (status) requests[index].status = status;
  if (adminNotes !== undefined) requests[index].adminNotes = adminNotes;

  saveRequests(requests);

  res.json({ success: true, message: 'تم تحديث حالة الطلب بنجاح', request: requests[index] });
});

// Delete Request (Admin Only)
app.delete('/api/admin/requests/:id', requireAdminAuth, (req, res) => {
  const reqId = req.params.id;
  let requests = getRequests();
  const match = requests.find(r => r.id === reqId);

  if (!match) {
    return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
  }

  // Delete physical file
  if (match.file && match.file.storedName) {
    const filePath = path.join(UPLOADS_DIR, match.file.storedName);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (e) {
        console.error('Failed to delete file:', e);
      }
    }
  }

  requests = requests.filter(r => r.id !== reqId);
  saveRequests(requests);

  res.json({ success: true, message: 'تم حذف الطلب والملف بنجاح' });
});

// Start Server
app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🚀 Document Editing Server running on http://localhost:${PORT}`);
  console.log(`🔑 Admin Control Panel available at http://localhost:${PORT}/admin.html`);
  console.log(`==================================================`);
});
