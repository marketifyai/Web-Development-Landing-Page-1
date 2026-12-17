/**
 * Marketify AI — Website Development Landing Page Script & Tracking Config
 *
 * Google Tag Manager / Google Ads Configuration:
 * Leave IDs empty ("") until verified for your campaign.
 * Note: Inspection of https://marketifyai.in/ showed GTM container "GTM-NSXDBCN6"
 * and Google Tag "GT-P85KS92J" active on the main WordPress site.
 */
window.MARKETIFY_TRACKING_CONFIG = {
  gtmId: '', // e.g. 'GTM-NSXDBCN6'
  ga4MeasurementId: '',
  googleAdsConversionId: '', // e.g. 'AW-XXXXXXXXX'
  googleAdsConversionLabel: '', // e.g. 'AbCdEfGhIjKl'
  whatsappNumber: '919899592588',
  events: {
    leadSuccess: 'generate_lead',
    phoneClick: 'phone_click',
    whatsappClick: 'whatsapp_click',
    ctaClick: 'cta_click',
  },
};

(function initTrackingTags(global) {
  'use strict';
  var cfg = global.MARKETIFY_TRACKING_CONFIG || {};
  global.dataLayer = global.dataLayer || [];

  function loadScript(src) {
    var script = document.createElement('script');
    script.async = true;
    script.src = src;
    document.head.appendChild(script);
  }

  if (cfg.gtmId && /^GTM-[A-Z0-9]+$/i.test(cfg.gtmId.trim())) {
    var cleanGtmId = cfg.gtmId.trim();
    global.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    loadScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(cleanGtmId));
  }

  var primaryGtagId = (cfg.googleAdsConversionId || cfg.ga4MeasurementId || '').trim();
  if (primaryGtagId && /^(G|AW|GT)-[A-Z0-9]+$/i.test(primaryGtagId)) {
    global.gtag =
      global.gtag ||
      function gtag() {
        global.dataLayer.push(arguments);
      };
    global.gtag('js', new Date());
    if (cfg.ga4MeasurementId) global.gtag('config', cfg.ga4MeasurementId.trim());
    if (cfg.googleAdsConversionId) global.gtag('config', cfg.googleAdsConversionId.trim());
    loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(primaryGtagId));
  }
})(window);

(function () {
  'use strict';

  var pageLoadedAt = Date.now();
  var firedConversionIds = new Set();
  var submittedFingerprints = new Set();
  var inFlightForms = new WeakSet();

  function getTrackingConfig() {
    return window.MARKETIFY_TRACKING_CONFIG || { events: {}, whatsappNumber: '919899592588' };
  }

  function pushDataLayer(payload) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
  }

  function fireVerifiedLeadConversion(submissionId, leadData) {
    if (!submissionId || firedConversionIds.has(submissionId)) {
      return;
    }
    firedConversionIds.add(submissionId);

    var cfg = getTrackingConfig();
    var eventName = (cfg.events && cfg.events.leadSuccess) || 'generate_lead';

    pushDataLayer({
      event: eventName,
      conversion_type: 'project_enquiry_submitted',
      submission_id: submissionId,
      form_source: leadData.formSource || 'landing-page',
      website_type: leadData.websiteType || '',
      project_budget: leadData.budget || 'Not specified',
    });

    if (
      typeof window.gtag === 'function' &&
      cfg.googleAdsConversionId &&
      cfg.googleAdsConversionLabel
    ) {
      window.gtag('event', 'conversion', {
        send_to: cfg.googleAdsConversionId.trim() + '/' + cfg.googleAdsConversionLabel.trim(),
        transaction_id: submissionId,
      });
    }
  }

  function trackWhatsAppClick(source, details) {
    var cfg = getTrackingConfig();
    pushDataLayer({
      event: (cfg.events && cfg.events.whatsappClick) || 'whatsapp_click',
      whatsapp_source: source || 'direct_link',
      website_type: (details && details.websiteType) || '',
    });
  }

  function buildWhatsAppQuoteUrl(data) {
    var cfg = getTrackingConfig();
    var num = cfg.whatsappNumber || '919899592588';
    var lines = ['Hi Marketify AI, I would like a quote for Website Development in Delhi.'];

    if (data) {
      if (data.fullName) lines.push('Name: ' + data.fullName);
      if (data.businessName) lines.push('Business: ' + data.businessName);
      if (data.phone) lines.push('Phone: ' + data.phone);
      if (data.workEmail) lines.push('Email: ' + data.workEmail);
      if (data.businessLocation) lines.push('Location: ' + data.businessLocation);
      if (data.websiteType) lines.push('Website Type: ' + data.websiteType);
      if (data.websiteUrl) lines.push('Existing URL: ' + data.websiteUrl);
      if (data.budget) lines.push('Budget: ' + data.budget);
      if (data.requiredFeatures) lines.push('Features: ' + data.requiredFeatures);
      if (data.message) lines.push('Details: ' + data.message);
    }

    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(lines.join('\n'));
  }

  function initMobileMenu() {
    var toggle = document.getElementById('mobile-menu-toggle');
    var menu = document.getElementById('mobile-menu');
    if (!toggle || !menu) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      if (open) {
        menu.removeAttribute('hidden');
        menu.classList.add('is-open');
      } else {
        menu.setAttribute('hidden', '');
        menu.classList.remove('is-open');
      }
    }

    toggle.addEventListener('click', function () {
      var currentlyOpen = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!currentlyOpen);
    });

    menu.querySelectorAll('.js-mobile-link').forEach(function (link) {
      link.addEventListener('click', function () {
        setOpen(false);
      });
    });
  }

  function initDevicePreview() {
    var tabs = document.querySelectorAll('.device-tab');
    var frame = document.getElementById('responsive-device-frame');
    if (!tabs.length || !frame) return;

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var mode = tab.getAttribute('data-device') || 'desktop';
        frame.setAttribute('data-mode', mode);
        tabs.forEach(function (btn) {
          var active = btn === tab;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-selected', String(active));
        });
      });
    });
  }

  function initFaqAccordion() {
    var triggers = document.querySelectorAll('.faq-trigger');
    triggers.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('aria-controls');
        var panel = targetId ? document.getElementById(targetId) : null;
        if (!panel) return;

        var isExpanded = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!isExpanded));
        if (isExpanded) {
          panel.setAttribute('hidden', '');
        } else {
          panel.removeAttribute('hidden');
        }
      });
    });
  }

  function initClickTracking() {
    var cfg = getTrackingConfig();

    document.querySelectorAll('.js-track-cta').forEach(function (el) {
      el.addEventListener('click', function () {
        pushDataLayer({
          event: (cfg.events && cfg.events.ctaClick) || 'cta_click',
          cta_name: el.getAttribute('data-cta-name') || el.textContent.trim(),
        });
      });
    });

    document.querySelectorAll('.js-track-phone').forEach(function (el) {
      el.addEventListener('click', function () {
        pushDataLayer({
          event: (cfg.events && cfg.events.phoneClick) || 'phone_click',
          phone_number: (el.getAttribute('href') || '').replace('tel:', ''),
        });
      });
    });

    document.querySelectorAll('.js-track-whatsapp').forEach(function (el) {
      el.addEventListener('click', function () {
        trackWhatsAppClick(el.getAttribute('data-wa-source') || 'floating_or_contact', null);
      });
    });

    document.querySelectorAll('.js-focus-hero-form').forEach(function (el) {
      el.addEventListener('click', function () {
        var nameInput = document.getElementById('hero-full-name');
        if (nameInput) {
          setTimeout(function () {
            nameInput.focus({ preventScroll: true });
          }, 350);
        }
      });
    });

    document.querySelectorAll('.js-select-service').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var service = btn.getAttribute('data-service') || '';
        document.querySelectorAll('.js-website-type-select').forEach(function (select) {
          select.value = service;
        });

        var heroSection = document.getElementById('hero-enquiry');
        var heroName = document.getElementById('hero-full-name');
        if (heroSection) {
          heroSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        if (heroName) {
          setTimeout(function () {
            heroName.focus({ preventScroll: true });
          }, 400);
        }
      });
    });
  }

  function readFormPayload(form) {
    var getVal = function (name) {
      var el = form.querySelector('[name="' + name + '"]');
      return el ? el.value.trim() : '';
    };
    var consentEl = form.querySelector('[name="privacyConsent"]');

    return {
      fullName: getVal('fullName'),
      businessName: getVal('businessName'),
      workEmail: getVal('workEmail'),
      phone: getVal('phone'),
      websiteUrl: getVal('websiteUrl'),
      businessLocation: getVal('businessLocation'),
      websiteType: getVal('websiteType'),
      budget: getVal('budget'),
      requiredFeatures: getVal('requiredFeatures'),
      message: getVal('message'),
      privacyConsent: Boolean(consentEl && consentEl.checked),
      companyFax: getVal('companyFax'),
      formLoadedAt: pageLoadedAt,
      formSource: form.getAttribute('data-form-source') || 'landing-page',
      pageUrl: window.location.href,
    };
  }

  function clearFormErrors(form) {
    form.querySelectorAll('.field-error').forEach(function (el) {
      el.textContent = '';
      el.classList.remove('visible');
    });
    form.querySelectorAll('.form-control').forEach(function (input) {
      input.classList.remove('is-invalid');
    });
    var statusEl = form.querySelector('.form-status');
    if (statusEl) {
      statusEl.textContent = '';
      statusEl.className = 'form-status';
    }
  }

  function showFieldError(form, fieldName, message) {
    var errorEl = form.querySelector('[data-error-for="' + fieldName + '"]');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.add('visible');
    }
    var input = form.querySelector('[name="' + fieldName + '"]');
    if (input && input.classList.contains('form-control')) {
      input.classList.add('is-invalid');
    }
  }

  function showFormStatus(form, type, message, whatsappPayload) {
    var statusEl = form.querySelector('.form-status');
    if (!statusEl) return;
    statusEl.textContent = '';

    var msgSpan = document.createElement('span');
    msgSpan.textContent = message;
    statusEl.appendChild(msgSpan);

    if (whatsappPayload) {
      var waBtn = document.createElement('a');
      waBtn.href = buildWhatsAppQuoteUrl(whatsappPayload);
      waBtn.target = '_blank';
      waBtn.rel = 'noopener noreferrer';
      waBtn.className = 'btn btn-whatsapp btn-sm';
      waBtn.textContent = 'Send Details on WhatsApp Now';
      waBtn.addEventListener('click', function () {
        trackWhatsAppClick('form_fallback_cta', whatsappPayload);
      });
      statusEl.appendChild(waBtn);
    }

    statusEl.className = 'form-status is-visible ' + (type === 'success' ? 'is-success' : 'is-error');
  }

  function validatePayload(data) {
    var errors = {};
    if (!data.fullName || data.fullName.length < 2) {
      errors.fullName = 'Please enter your full name.';
    }
    if (!data.businessName || data.businessName.length < 2) {
      errors.businessName = 'Please enter your business name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.workEmail)) {
      errors.workEmail = 'Please enter a valid work email address.';
    }
    var phoneDigits = data.phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      errors.phone = 'Please enter a valid phone number.';
    }
    if (!data.businessLocation || data.businessLocation.length < 2) {
      errors.businessLocation = 'Please enter your business location.';
    }
    if (!data.websiteType) {
      errors.websiteType = 'Please select a website type.';
    }
    if (data.websiteUrl) {
      var candidate = /^https?:\/\//i.test(data.websiteUrl)
        ? data.websiteUrl
        : 'https://' + data.websiteUrl;
      try {
        var parsed = new URL(candidate);
        if (!parsed.hostname.includes('.')) {
          errors.websiteUrl = 'Please enter a valid website URL.';
        }
      } catch (e) {
        errors.websiteUrl = 'Please enter a valid website URL.';
      }
    }
    if (!data.privacyConsent) {
      errors.privacyConsent = 'Please confirm consent before submitting.';
    }
    return errors;
  }

  function initForms() {
    var forms = document.querySelectorAll('.js-enquiry-form');
    forms.forEach(function (form) {
      // Direct WhatsApp quote button inside each form
      var waFormBtn = form.querySelector('.js-whatsapp-form-submit');
      if (waFormBtn) {
        waFormBtn.addEventListener('click', function () {
          var payload = readFormPayload(form);
          trackWhatsAppClick('form_direct_whatsapp_button', payload);
          window.open(buildWhatsAppQuoteUrl(payload), '_blank', 'noopener,noreferrer');
        });
      }

      form.addEventListener('submit', async function (evt) {
        evt.preventDefault();
        if (inFlightForms.has(form)) return;

        clearFormErrors(form);
        var payload = readFormPayload(form);

        var errors = validatePayload(payload);
        var errorKeys = Object.keys(errors);
        if (errorKeys.length > 0) {
          errorKeys.forEach(function (key) {
            showFieldError(form, key, errors[key]);
          });
          showFormStatus(form, 'error', 'Please fill in all required fields accurately.');
          var firstInvalid = form.querySelector('.is-invalid, [name="' + errorKeys[0] + '"]');
          if (firstInvalid) firstInvalid.focus();
          return;
        }

        var fingerprint = [
          payload.workEmail.toLowerCase(),
          payload.phone.replace(/\D/g, ''),
          payload.websiteType,
        ].join('|');

        if (submittedFingerprints.has(fingerprint)) {
          showFormStatus(
            form,
            'error',
            'Your enquiry was already submitted. You can also connect instantly on WhatsApp below.',
            payload
          );
          return;
        }

        if (window.location.protocol === 'file:') {
          showFormStatus(
            form,
            'error',
            'Opened as a local file: email submission requires Vercel (/api/enquiry). You can send these details directly on WhatsApp now:',
            payload
          );
          return;
        }

        var submitBtn = form.querySelector('.js-submit-btn');
        var originalBtnText = submitBtn ? submitBtn.textContent : 'Get My Website Quote';

        inFlightForms.add(form);
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Submitting...';
        }

        try {
          var response = await fetch('/api/enquiry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

          var result = await response.json().catch(function () {
            return { ok: false, error: 'Unexpected server response.' };
          });

          if (!response.ok || !result.ok) {
            if (result.fieldErrors) {
              Object.keys(result.fieldErrors).forEach(function (key) {
                showFieldError(form, key, result.fieldErrors[key]);
              });
            }
            showFormStatus(
              form,
              'error',
              result.error ||
                'Email delivery is not ready right now. Send your filled details instantly on WhatsApp below:',
              payload
            );
            return;
          }

          submittedFingerprints.add(fingerprint);
          fireVerifiedLeadConversion(result.submissionId, payload);
          showFormStatus(
            form,
            'success',
            (result.message || 'Thank you! Your enquiry has been received.') +
              (result.submissionId ? ' Reference: ' + result.submissionId : '')
          );
          form.reset();
        } catch (err) {
          showFormStatus(
            form,
            'error',
            'Network error while submitting your enquiry. Please send your enquiry directly on WhatsApp below:',
            payload
          );
        } finally {
          inFlightForms.delete(form);
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalBtnText;
          }
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMobileMenu();
    initDevicePreview();
    initFaqAccordion();
    initClickTracking();
    initForms();
  });
})();
