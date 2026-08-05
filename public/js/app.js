document.addEventListener('DOMContentLoaded', () => {
  const editRequestForm = document.getElementById('editRequestForm');
  const fileInput = document.getElementById('fileInput');
  const uploadZone = document.getElementById('uploadZone');
  const filePreview = document.getElementById('filePreview');
  const fileNameDisplay = document.getElementById('fileNameDisplay');
  const fileSizeDisplay = document.getElementById('fileSizeDisplay');
  const removeFileBtn = document.getElementById('removeFileBtn');
  const submitBtn = document.getElementById('submitBtn');
  const successModal = document.getElementById('successModal');
  const modalTrackingId = document.getElementById('modalTrackingId');
  const closeModalBtn = document.getElementById('closeModalBtn');

  // Format File Size
  function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  // Update File Preview
  function handleFileSelected(file) {
    if (file) {
      fileNameDisplay.textContent = file.name;
      fileSizeDisplay.textContent = formatBytes(file.size);
      filePreview.classList.add('active');
      uploadZone.style.display = 'none';
    }
  }

  // Clear File
  function clearFile() {
    fileInput.value = '';
    filePreview.classList.remove('active');
    uploadZone.style.display = 'block';
  }

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileSelected(e.target.files[0]);
    }
  });

  removeFileBtn.addEventListener('click', () => {
    clearFile();
  });

  // Drag & Drop Handling
  ['dragenter', 'dragover'].forEach(eventName => {
    uploadZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      uploadZone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    uploadZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      uploadZone.classList.remove('dragover');
    }, false);
  });

  uploadZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
      fileInput.files = files;
      handleFileSelected(files[0]);
    }
  });

  // Form Submission
  editRequestForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!fileInput.files || fileInput.files.length === 0) {
      alert('يرجى اختيار ملف لرفعه أولاً.');
      return;
    }

    const formData = new FormData(editRequestForm);

    // Disable Submit Button & Show Loading
    const originalBtnHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري إرسال الطلب والملف...';

    try {
      const response = await fetch('/api/requests', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (result.success) {
        modalTrackingId.textContent = '#' + result.trackingId;
        successModal.classList.add('active');
        editRequestForm.reset();
        clearFile();
      } else {
        alert(result.message || 'حدث خطأ أثناء إرسال الطلب. يرجى المحاولة مرة أخرى.');
      }
    } catch (err) {
      console.error('Submission error:', err);
      alert('حدث خطأ في الاتصال بالخادم. يرجى التأكد من تشغيل السيرفر.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnHTML;
    }
  });

  closeModalBtn.addEventListener('click', () => {
    successModal.classList.remove('active');
  });

});
