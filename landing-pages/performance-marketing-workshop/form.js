const WEBHOOK_URL = String(
  import.meta.env.VITE_PERFORMANCE_MARKETING_WORKSHOP_WEBHOOK_URL || '',
).trim();

const SOURCE = 'performance-marketing-workshop';
const WHATSAPP_PATTERN = /^(?:\+91|91|0)?([6-9]\d{9})$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UTM_PARAMS = [
  ['utm_source', 'utmSource'],
  ['utm_medium', 'utmMedium'],
  ['utm_campaign', 'utmCampaign'],
  ['utm_content', 'utmContent'],
  ['utm_term', 'utmTerm'],
];

function readUtmParams() {
  const params = new URLSearchParams(window.location.search);
  return Object.fromEntries(
    UTM_PARAMS.map(([queryKey, field]) => [field, (params.get(queryKey) || '').trim()]),
  );
}

export function normalizeWhatsApp(value) {
  const compact = String(value || '').replace(/[\s\-()]/g, '');
  const match = compact.match(WHATSAPP_PATTERN);
  return match ? `+91${match[1]}` : null;
}

export function isValidEmail(value) {
  const email = String(value || '').trim();
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

const FIELD_CONFIG = [
  {
    id: 'full-name',
    name: 'fullName',
    errorId: 'full-name-error',
    validate(value) {
      if (!String(value || '').trim()) return 'Please enter your full name.';
      return '';
    },
    normalize(value) {
      return String(value || '').trim().replace(/\s+/g, ' ');
    },
  },
  {
    id: 'whatsapp',
    name: 'whatsapp',
    errorId: 'whatsapp-error',
    validate(value) {
      const raw = String(value || '').trim();
      if (!raw) return 'Please enter your WhatsApp number.';
      if (!normalizeWhatsApp(raw)) {
        return 'Enter a valid 10-digit Indian mobile number starting with 6–9 (optional +91, 91, or 0 prefix).';
      }
      return '';
    },
    normalize(value) {
      return normalizeWhatsApp(value) || String(value || '').trim();
    },
  },
  {
    id: 'email',
    name: 'email',
    errorId: 'email-error',
    validate(value) {
      const email = String(value || '').trim();
      if (!email) return 'Please enter your email address.';
      if (!isValidEmail(email)) return 'Enter a valid email address.';
      return '';
    },
    normalize(value) {
      return String(value || '').trim();
    },
  },
  {
    id: 'current-profession',
    name: 'currentProfession',
    errorId: 'current-profession-error',
    validate(value) {
      return String(value || '').trim() ? '' : 'Please select your current profession.';
    },
    normalize(value) {
      return String(value || '').trim();
    },
  },
  {
    id: 'platforms-worked-on',
    name: 'platformsWorkedOn',
    errorId: 'platforms-worked-on-error',
    validate(value) {
      return String(value || '').trim() ? '' : 'Please select the platforms you have worked on.';
    },
    normalize(value) {
      return String(value || '').trim();
    },
  },
  {
    id: 'experience',
    name: 'experience',
    errorId: 'experience-error',
    validate(value) {
      return String(value || '').trim() ? '' : 'Please select your experience level.';
    },
    normalize(value) {
      return String(value || '').trim();
    },
  },
  {
    id: 'monthly-ad-budget',
    name: 'monthlyAdBudget',
    errorId: 'monthly-ad-budget-error',
    validate(value) {
      return String(value || '').trim() ? '' : 'Please select your highest monthly ad budget.';
    },
    normalize(value) {
      return String(value || '').trim();
    },
  },
  {
    id: 'primary-goal',
    name: 'primaryGoal',
    errorId: 'primary-goal-error',
    validate(value) {
      return String(value || '').trim() ? '' : 'Please select your primary goal.';
    },
    normalize(value) {
      return String(value || '').trim();
    },
  },
  {
    id: 'goals',
    name: 'goals',
    errorId: 'goals-error',
    validate(value) {
      if (String(value || '').length > 1000) {
        return 'Please keep your answer under 1,000 characters.';
      }
      return '';
    },
    normalize(value) {
      return String(value || '').trim();
    },
  },
];

function setFieldError(field, errorElement, message) {
  if (message) {
    field.setAttribute('aria-invalid', 'true');
    errorElement.textContent = message;
    errorElement.classList.add('is-visible');
  } else {
    field.removeAttribute('aria-invalid');
    errorElement.textContent = '';
    errorElement.classList.remove('is-visible');
  }
}

export function initForm() {
  const form = document.getElementById('application-form');
  if (!form) return;

  const note = document.getElementById('form-note');
  const submitButton = document.getElementById('submit-button');
  const fields = FIELD_CONFIG.map((config) => ({
    ...config,
    field: document.getElementById(config.id),
    errorElement: document.getElementById(config.errorId),
  })).filter((entry) => entry.field && entry.errorElement);

  const touched = new WeakSet();

  function validateEntry(entry, showError) {
    const error = entry.validate(entry.field.value);
    if (showError) setFieldError(entry.field, entry.errorElement, error);
    return !error;
  }

  fields.forEach((entry) => {
    entry.field.addEventListener('blur', () => {
      touched.add(entry.field);
      validateEntry(entry, true);
    });
    entry.field.addEventListener('input', () => {
      if (!touched.has(entry.field)) return;
      validateEntry(entry, true);
    });
    entry.field.addEventListener('change', () => {
      if (entry.field.tagName !== 'SELECT') return;
      touched.add(entry.field);
      validateEntry(entry, true);
    });
  });

  function setNote(message, state = '') {
    if (!note) return;
    note.textContent = message;
    note.classList.remove('is-error', 'is-success');
    if (state === 'error') note.classList.add('is-error');
    if (state === 'success') note.classList.add('is-success');
  }

  function setBusy(isBusy) {
    if (!submitButton) return;
    if (isBusy) {
      submitButton.setAttribute('aria-busy', 'true');
      submitButton.disabled = true;
    } else {
      submitButton.removeAttribute('aria-busy');
      submitButton.disabled = false;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitButton && submitButton.getAttribute('aria-busy') === 'true') return;

    let firstInvalid = null;
    fields.forEach((entry) => {
      touched.add(entry.field);
      const valid = validateEntry(entry, true);
      if (!valid && !firstInvalid) firstInvalid = entry.field;
    });

    if (firstInvalid) {
      setNote('Please fix the highlighted fields and try again.', 'error');
      firstInvalid.focus();
      return;
    }

    if (!WEBHOOK_URL) {
      setNote(
        'Form connection is not configured yet, so your application was not sent. Please try again later.',
        'error',
      );
      return;
    }

    const payload = {
      ...readUtmParams(),
      source: SOURCE,
      submittedAt: new Date().toISOString(),
      pageUrl: window.location.href,
    };
    fields.forEach((entry) => {
      payload[entry.name] = entry.normalize(entry.field.value);
    });

    setBusy(true);
    setNote('Sending your application…');

    try {
      await fetch(WEBHOOK_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      form.reset();
      touchedClear();
      fields.forEach((entry) => setFieldError(entry.field, entry.errorElement, ''));
      setNote('Application received. Thank you — we will contact you soon.', 'success');
    } catch (error) {
      console.warn('[performance-marketing-workshop] Form submission failed.', error);
      setNote(
        'We could not submit your application right now. Please check your connection and try again.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  });

  function touchedClear() {
    // A reset clears the form; force the next interaction to validate fresh.
    fields.forEach((entry) => touched.delete(entry.field));
  }
}
