document.addEventListener('DOMContentLoaded', () => {
  const loginModal = document.getElementById('loginModal');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminPassword = document.getElementById('adminPassword');
  const loginError = document.getElementById('loginError');
  const adminDashboard = document.getElementById('adminDashboard');
  const logoutBtn = document.getElementById('logoutBtn');
  const requestsTableBody = document.getElementById('requestsTableBody');
  const searchFilter = document.getElementById('searchFilter');
  const statusFilter = document.getElementById('statusFilter');
  const refreshBtn = document.getElementById('refreshBtn');

  const instructionsModal = document.getElementById('instructionsModal');
  const closeInstructionsModal = document.getElementById('closeInstructionsModal');
  const modalInstructionsContent = document.getElementById('modalInstructionsContent');

  // Stats Counters
  const statTotal = document.getElementById('statTotal');
  const statPending = document.getElementById('statPending');
  const statInProgress = document.getElementById('statInProgress');
  const statCompleted = document.getElementById('statCompleted');

  let allRequests = [];

  // 1. Check Authentication on Load
  async function checkAuth() {
    try {
      const res = await fetch('/api/admin/check-auth');
      const data = await res.json();
      if (data.authenticated) {
        showDashboard();
      } else {
        showLogin();
      }
    } catch (err) {
      showLogin();
    }
  }

  function showLogin() {
    loginModal.style.display = 'flex';
    adminDashboard.style.display = 'none';
    logoutBtn.style.display = 'none';
  }

  function showDashboard() {
    loginModal.style.display = 'none';
    adminDashboard.style.display = 'block';
    logoutBtn.style.display = 'inline-flex';
    loadRequests();
  }

  // 2. Admin Login
  adminLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.style.display = 'none';

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword.value })
      });
      const data = await res.json();

      if (data.success) {
        showDashboard();
        adminPassword.value = '';
      } else {
        loginError.textContent = data.message || 'كلمة المرور غير صحيحة';
        loginError.style.display = 'block';
      }
    } catch (err) {
      loginError.textContent = 'حدث خطأ في الاتصال بالخادم';
      loginError.style.display = 'block';
    }
  });

  // 3. Logout
  logoutBtn.addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    showLogin();
  });

  // 4. Load Requests
  async function loadRequests() {
    try {
      requestsTableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">
            <i class="fa-solid fa-spinner fa-spin"></i> جاري تحميل الطلبات...
          </td>
        </tr>`;

      const res = await fetch('/api/admin/requests');
      const data = await res.json();

      if (data.success) {
        allRequests = data.requests;
        updateStats();
        renderRequests();
      } else {
        requestsTableBody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: #f43f5e;">فشل في تحميل الطلبات</td></tr>`;
      }
    } catch (err) {
      console.error(err);
      requestsTableBody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: #f43f5e;">خطأ في الاتصال بالخادم</td></tr>`;
    }
  }

  // Update Stats Counters
  function updateStats() {
    statTotal.textContent = allRequests.length;
    statPending.textContent = allRequests.filter(r => r.status === 'pending').length;
    statInProgress.textContent = allRequests.filter(r => r.status === 'in_progress').length;
    statCompleted.textContent = allRequests.filter(r => r.status === 'completed').length;
  }

  // Format Date
  function formatDate(isoStr) {
    const d = new Date(isoStr);
    return d.toLocaleString('ar-EG', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  // Format File Size
  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  // 5. Render Requests in Table
  function renderRequests() {
    const searchVal = searchFilter.value.toLowerCase().trim();
    const statusVal = statusFilter.value;

    const filtered = allRequests.filter(r => {
      const matchSearch = r.id.toLowerCase().includes(searchVal) ||
                          r.clientName.toLowerCase().includes(searchVal) ||
                          r.clientContact.toLowerCase().includes(searchVal) ||
                          (r.file && r.file.originalName.toLowerCase().includes(searchVal));
      const matchStatus = statusVal === 'all' || r.status === statusVal;
      return matchSearch && matchStatus;
    });

    if (filtered.length === 0) {
      requestsTableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">
            لا توجد طلبات مطابقة حالياً
          </td>
        </tr>`;
      return;
    }

    requestsTableBody.innerHTML = filtered.map(r => {
      let badgeClass = 'badge-pending';
      let statusText = 'قيد الانتظار ⏳';

      if (r.status === 'in_progress') {
        badgeClass = 'badge-in_progress';
        statusText = 'جاري التعديل 🔄';
      } else if (r.status === 'completed') {
        badgeClass = 'badge-completed';
        statusText = 'مكتمل ✅';
      } else if (r.status === 'cancelled') {
        badgeClass = 'badge-cancelled';
        statusText = 'ملغى ❌';
      }

      return `
        <tr>
          <td><strong style="color: #a5b4fc;">#${r.id}</strong></td>
          <td style="font-size: 0.85rem; color: var(--text-muted);">${formatDate(r.createdAt)}</td>
          <td>
            <div style="font-weight: 600;">${r.clientName}</div>
            <div style="font-size: 0.85rem; color: var(--accent-cyan);"><i class="fa-solid fa-address-book"></i> ${r.clientContact}</div>
          </td>
          <td><span style="font-size: 0.88rem; color: #e2e8f0;">${r.editCategory}</span></td>
          <td>
            <div style="font-weight: 500; font-size: 0.88rem; max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${r.file.originalName}
            </div>
            <div style="font-size: 0.78rem; color: var(--text-muted);">${formatBytes(r.file.size)}</div>
          </td>
          <td>
            <select class="form-control status-select" data-id="${r.id}" style="padding: 0.3rem 0.5rem; font-size: 0.85rem;">
              <option value="pending" ${r.status === 'pending' ? 'selected' : ''}>⏳ قيد الانتظار</option>
              <option value="in_progress" ${r.status === 'in_progress' ? 'selected' : ''}>🔄 جاري التعديل</option>
              <option value="completed" ${r.status === 'completed' ? 'selected' : ''}>✅ مكتمل</option>
              <option value="cancelled" ${r.status === 'cancelled' ? 'selected' : ''}>❌ ملغى</option>
            </select>
          </td>
          <td>
            <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
              <!-- Download Direct Button -->
              <a href="/api/admin/download/${r.file.storedName}" class="btn-sm btn-download" title="تحميل الملف المرفوع">
                <i class="fa-solid fa-download"></i> تحميل الملف
              </a>

              <!-- Instructions Modal Button -->
              <button class="btn-sm btn-details view-details-btn" data-id="${r.id}" title="قراءة التعديلات المطلوبة">
                <i class="fa-solid fa-eye"></i> التعديلات
              </button>

              <!-- Delete Button -->
              <button class="btn-sm btn-danger delete-btn" data-id="${r.id}" title="حذف الطلب">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    attachTableEvents();
  }

  // Attach Table Action Handlers
  function attachTableEvents() {
    // Status Change
    document.querySelectorAll('.status-select').forEach(select => {
      select.addEventListener('change', async (e) => {
        const id = e.target.getAttribute('data-id');
        const newStatus = e.target.value;

        try {
          const res = await fetch(`/api/admin/requests/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
          });
          const data = await res.json();
          if (data.success) {
            const req = allRequests.find(r => r.id === id);
            if (req) req.status = newStatus;
            updateStats();
          }
        } catch (err) {
          alert('فشل في تحديث الحالة');
        }
      });
    });

    // View Details Modal
    document.querySelectorAll('.view-details-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        const req = allRequests.find(r => r.id === id);
        if (req) {
          showInstructionsModal(req);
        }
      });
    });

    // Delete Request
    document.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        if (confirm(`هل أنت تأكد من رغبتك في حذف الطلب رقم #${id} والملف المرفق به؟`)) {
          try {
            const res = await fetch(`/api/admin/requests/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
              allRequests = allRequests.filter(r => r.id !== id);
              updateStats();
              renderRequests();
            } else {
              alert(data.message || 'فشل في حذف الطلب');
            }
          } catch (err) {
            alert('حدث خطأ أثناء الحذف');
          }
        }
      });
    });
  }

  // Display Instructions Modal
  function showInstructionsModal(req) {
    modalInstructionsContent.innerHTML = `
      <div style="background: rgba(15, 23, 42, 0.6); padding: 1rem; border-radius: 8px; margin-bottom: 1rem; border: 1px solid var(--border-color);">
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
          <div><strong style="color: var(--primary);">رقم الطلب:</strong> #${req.id}</div>
          <div style="color: var(--text-muted); font-size: 0.85rem;">${formatDate(req.createdAt)}</div>
        </div>
        <div style="margin-bottom: 0.4rem;"><strong>اسم العميل:</strong> ${req.clientName}</div>
        <div style="margin-bottom: 0.4rem;"><strong>وسيلة التواصل:</strong> <span style="color: var(--accent-cyan);">${req.clientContact}</span></div>
        <div style="margin-bottom: 0.4rem;"><strong>نوع التعديل:</strong> ${req.editCategory}</div>
        <div style="margin-bottom: 0.4rem;"><strong>الموعد المتوقع:</strong> ${req.deadline}</div>
        <div><strong>اسم الملف المرفوع:</strong> ${req.file.originalName} (${formatBytes(req.file.size)})</div>
      </div>

      <div style="margin-bottom: 1.5rem;">
        <h4 style="margin-bottom: 0.5rem; color: var(--accent);">
          <i class="fa-solid fa-file-pen"></i> تفاصيل وشروط التعديل المطلوبة من العميل:
        </h4>
        <div style="background: #0f172a; padding: 1.25rem; border-radius: 8px; border-right: 4px solid var(--accent); color: #f8fafc; white-space: pre-wrap; font-size: 0.98rem; line-height: 1.7;">
${req.instructions}
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; gap: 1rem; margin-top: 1.5rem;">
        <a href="/api/admin/download/${req.file.storedName}" class="btn-primary" style="text-decoration: none; font-size: 0.95rem;">
          <i class="fa-solid fa-download"></i> تنزيل الملف المرفوع الآن
        </a>
      </div>
    `;
    instructionsModal.classList.add('active');
  }

  closeInstructionsModal.addEventListener('click', () => {
    instructionsModal.classList.remove('active');
  });

  searchFilter.addEventListener('input', renderRequests);
  statusFilter.addEventListener('change', renderRequests);
  refreshBtn.addEventListener('click', loadRequests);

  // Check auth on load
  checkAuth();
});
