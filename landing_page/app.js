document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('peb-enquiry-form');
  const submitBtn = document.getElementById('submit-btn');
  const submitBtnText = submitBtn.querySelector('.btn-text');
  const notificationBanner = document.getElementById('notification-banner');
  const notificationText = document.getElementById('notification-text');
  const iconLoading = document.getElementById('icon-loading');
  const iconSuccess = document.getElementById('icon-success');
  const iconError = document.getElementById('icon-error');
  
  // Progress Bar elements
  const progressBar = document.getElementById('form-progress');
  const progressMeter = document.getElementById('progress-meter');

  // Form input elements
  const fields = [
    document.getElementById('contact-name'),
    document.getElementById('contact-phone'),
    document.getElementById('contact-email'),
    document.getElementById('project-location'),
    document.getElementById('project-type'),
    document.getElementById('project-area'),
    document.getElementById('project-budget'),
    document.getElementById('project-time')
  ];

  // Initialize notification state as hidden
  hideNotification();
  updateProgressMeter();

  // Helper: Display notification banner with custom types
  function showNotification(type, message) {
    notificationBanner.className = 'notification-banner ' + type;
    notificationText.textContent = message;
    
    // Toggle active state icons
    iconLoading.style.display = type === 'loading' ? 'block' : 'none';
    iconSuccess.style.display = type === 'success' ? 'block' : 'none';
    iconError.style.display = type === 'error' ? 'block' : 'none';
    
    notificationBanner.style.display = 'block';
  }

  function hideNotification() {
    notificationBanner.style.display = 'none';
  }

  // Active Section Progress Meter
  function updateProgressMeter() {
    let completedCount = 0;
    
    fields.forEach(field => {
      if (!field) return;
      
      // Consider a field completed if it passes native browser validation constraints and is not empty
      if (field.value.trim() !== '') {
        let isValid = field.checkValidity();
        
        // Custom check for area
        if (field.id === 'project-area' && isValid) {
          const areaVal = parseFloat(field.value);
          if (isNaN(areaVal) || areaVal < 500) {
            isValid = false;
          }
        }
        
        if (isValid) {
          completedCount++;
        }
      }
    });

    const completionPercent = Math.round((completedCount / fields.length) * 100);
    
    // Animate progress elements
    if (progressBar) {
      progressBar.style.width = `${completionPercent}%`;
    }
    if (progressMeter) {
      progressMeter.textContent = `${completionPercent}% Completed`;
      
      // Make completion meter glowing when 100%
      if (completionPercent === 100) {
        progressMeter.style.borderColor = 'var(--color-green)';
        progressMeter.style.color = 'var(--color-green)';
        progressMeter.style.boxShadow = '0 0 10px rgba(16, 185, 129, 0.2)';
      } else {
        progressMeter.style.borderColor = '';
        progressMeter.style.color = '';
        progressMeter.style.boxShadow = '';
      }
    }
  }

  // Field validator function
  function validateField(field) {
    if (!field) return true;
    
    const formGroup = field.closest('.form-group');
    if (!formGroup) return true;

    // Utilize standard native browser validation constraint rules
    let isValid = field.checkValidity();

    // Specific extra checks for numeric areas to ensure it's not negative/too small
    if (field.id === 'project-area' && isValid) {
      const areaVal = parseFloat(field.value);
      if (isNaN(areaVal) || areaVal < 500) {
        isValid = false;
      }
    }

    if (isValid) {
      formGroup.classList.remove('invalid');
      updateProgressMeter();
      return true;
    } else {
      formGroup.classList.add('invalid');
      updateProgressMeter();
      return false;
    }
  }

  // Attach immediate 'input' and 'change' listeners for fluid responsive correction
  fields.forEach(field => {
    if (!field) return;

    // Typing and selections
    field.addEventListener('input', () => {
      validateField(field);
    });

    field.addEventListener('change', () => {
      validateField(field);
    });
    
    field.addEventListener('blur', () => {
      validateField(field);
    });

    // Dynamic section highlight indicators on focus
    field.addEventListener('focus', () => {
      // Remove active-section class from all sections
      document.querySelectorAll('.form-section').forEach(sec => {
        sec.classList.remove('active-section');
      });

      // Add active-section class to focused field's fieldset container
      const parentSection = field.closest('.form-section');
      if (parentSection) {
        parentSection.classList.add('active-section');
      }
    });
  });

  // Intercept the submission pipeline
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); // Halt standard native HTML redirect/refresh
    
    // Clear previous alert states
    hideNotification();

    // Loop through all validation items
    let formIsValid = true;
    fields.forEach(field => {
      const fieldIsValid = validateField(field);
      if (!fieldIsValid) {
        formIsValid = false;
      }
    });

    // Block submission if any validation checks fail
    if (!formIsValid) {
      showNotification('error', 'Please resolve all highlighted technical specification validation errors before transmitting.');
      
      // Scroll to the first invalid field gracefully
      const firstInvalid = document.querySelector('.form-group.invalid');
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    // Pass: Instantly toggle submission CTA element statuses to avoid dual submissions
    submitBtn.disabled = true;
    submitBtnText.textContent = 'Transmitting Data...';
    showNotification('loading', 'Securely encapsulating data & routing request to gateway...');

    // Construct nested structured JSON Payload according to layout requirements
    const payload = {
      contact: {
        name: document.getElementById('contact-name').value.trim(),
        phone: document.getElementById('contact-phone').value.trim(),
        email: document.getElementById('contact-email').value.trim()
      },
      project: {
        location: document.getElementById('project-location').value.trim(),
        type: document.getElementById('project-type').value,
        area: parseFloat(document.getElementById('project-area').value),
        budget: document.getElementById('project-budget').value,
        completionTime: document.getElementById('project-time').value
      }
    };

    try {
      // Determine the API Gateway URL dynamically to support local development and production
      // Using relative paths by default guarantees 100% CORS-free transmission via the Vite or Express proxy!
      let apiEndpoint = '/api/lms/leads/ingest';
      
      if (window.location.protocol === 'file:') {
        apiEndpoint = 'http://localhost:3002/api/lms/leads/ingest';
      } else if (
        window.location.hostname !== 'localhost' && 
        window.location.hostname !== '127.0.0.1' && 
        !window.location.hostname.startsWith('192.168.') && 
        !window.location.hostname.startsWith('10.') && 
        !window.location.hostname.endsWith('.local') &&
        window.location.port === ''
      ) {
        // Production fallback only if running on a real public external server with no local proxy
        apiEndpoint = 'https://arkoo-infra.onrender.com/api/lms/leads/ingest';
      }

      // Formulate asymmetric async POST transaction to the ingestion system
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        // Success lifecycle state
        showNotification('success', 'Enquiry ingested successfully! Redirecting to contact desk details page...');
        
        // Reset all form visual states & properties
        form.reset();
        updateProgressMeter();
        fields.forEach(field => {
          const formGroup = field.closest('.form-group');
          if (formGroup) {
            formGroup.classList.remove('invalid');
          }
        });

        // Redirect to external contact panel after timeout
        setTimeout(() => {
          window.location.href = 'https://www.arkooprebuild.com/contact.html';
        }, 2200);

      } else {
        // API responded with an error status (e.g. 500, 400)
        throw new Error(`Server returned HTTP status ${response.status}`);
      }

    } catch (error) {
      // Fail-safe catch block for offline instances, DNS drops, or active CORS blocks
      console.error('Lead Transmission Pipeline Exception:', error);
      
      showNotification(
        'error', 
        'Technical ingestion failed. Please verify internet connection or contact us directly at arkooprebuild.com/contact.html.'
      );
      
      // Revive submit CTA element controls to allow corrections/re-attempts
      submitBtn.disabled = false;
      submitBtnText.textContent = 'Submit Enquiry & Request Quote';
    }
  });
});
