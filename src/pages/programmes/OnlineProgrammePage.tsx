import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, WifiOff } from 'lucide-react';
import { createPortal } from 'react-dom';
import { SEO } from '../../components/SEO';
import { CourseSchema } from '../../components/schema/CourseSchema';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { submitForm as submitLeadForm } from '../../services/formService';
import { fetchProgramSeoMeta } from '../../services/programService';
import { useProgramHeadDedupe } from '../../hooks/useProgramHeadDedupe';
import { shouldVerifyOtp } from '../../hooks/usePhoneOtp';
import { PhoneOtpInline } from '../../components/PhoneOtpInline';
import { redirectToThankYou } from '../../utils/thankYou';
import { validateEmail, validatePhone, validateRequired } from '../../utils/validation';
import { rawHtmlBody } from './rawHtml';
import '../../index.css';
import '../../pages/programmes/online-programme.css';
import { BATCH_SCHEDULE } from '../../data/batchSchedule';
import BatchScheduleOnline from "../../components/BatchScheduleOnline";


const ONLINE_PROGRAMME_SLUG = 'business-digital-marketing-with-ai-6-months-online';

const ONLINE_PROGRAMME_FALLBACK_SEO = {
  title: 'Best Business Digital Marketing With AI - Online Course Pune',
  description:
    'Upskill with Teonox AI automation and Business digital marketing online courses in Pune. Assured placement support for students, graduates and career switchers. Enrol today!',
};

function navigateTo(path: string) {
  if (path.startsWith('#')) {
    const el = document.querySelector(path);
    if (el) (el as HTMLElement).scrollIntoView({ behavior: 'smooth' });
  } else {
    window.location.href = path;
  }
}

function getField(form: HTMLFormElement, selector: string): string {
  const el = form.querySelector(selector) as HTMLInputElement | HTMLSelectElement | null;
  return el?.value?.trim() || '';
}

function removeError(form: HTMLFormElement): void {
  const existing = document.getElementById('teonox-online-form-error');
  if (existing) existing.textContent = '';
}

function injectError(form: HTMLFormElement, message: string, selector?: string): void {
  const existing = document.getElementById('teonox-online-form-error');
  if (existing) existing.textContent = message;
  if (selector) {
    const el = form.querySelector(selector) as HTMLElement | null;
    if (el) el.focus();
  }
}

function injectRealtimeError(input: HTMLInputElement, form: HTMLFormElement, message: string, key: string): void {
  const slot = document.getElementById(`teonox-${key}-error-slot`);
  if (slot) slot.textContent = message;
}

function clearRealtimeError(input: HTMLInputElement, form: HTMLFormElement, key: string): void {
  const slot = document.getElementById(`teonox-${key}-error-slot`);
  if (slot) slot.textContent = '';
}

function showSubmitting(form: HTMLFormElement, label = 'Submitting…'): void {
  const btn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
  if (btn) {
    btn.disabled = true;
    btn.dataset.originalText = btn.dataset.originalText || btn.innerHTML;
    btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${label}`;
    btn.style.opacity = '0.7';
    btn.style.pointerEvents = 'none';
  }
}

function resetSubmit(form: HTMLFormElement, success: boolean): void {
  const btn = form.querySelector('button[type="submit"]') as HTMLButtonElement | null;
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.originalText || '<i class="fas fa-paper-plane"></i> Submit Application';
    btn.style.opacity = '1';
    btn.style.pointerEvents = '';
  }
}

function showSuccessMessage(form: HTMLFormElement): void {
  const formContainer = form.closest('.teonox-online-apply-modal-form');
  if (!formContainer) return;
  formContainer.innerHTML = `
    <div style="text-align:center;padding:40px 20px;">
      <div style="width:80px;height:80px;border-radius:50%;background:#FF8A50;display:flex;align-items:center;justify-content:center;margin:0 auto 24px;">
        <i class="fas fa-check" style="font-size:36px;color:#FFFFFF;"></i>
      </div>
      <h3 style="font-family:Sora,sans-serif;font-size:24px;font-weight:800;color:#EDE4DB;margin-bottom:12px;">Application Received!</h3>
      <p style="font-family:Inter,sans-serif;font-size:15px;color:#9E9082;line-height:1.6;margin-bottom:24px;">Thank you for your interest. Our team will reach out to you within 24 hours with the perfect batch timing.</p>
      <button type="button" class="teonox-online-btn teonox-online-btn-primary" style="padding:14px 32px;font-size:15px;cursor:pointer;" onclick="closeApplyModal()">
        <i class="fas fa-arrow-right"></i> Close
      </button>
    </div>
  `;
}

// --- Phone OTP is handled by the shared <PhoneOtpModal/> (see
// src/hooks/usePhoneOtp.ts), which owns the singleton invisible reCAPTCHA.
// The legacy inline OTP helpers were removed when the modal replaced them.

// Strip spaces/dashes/etc so Firebase only ever receives exactly 10 digits
// (the +91 prefix is visual only — the user types just their mobile number).
function normalizePhone(raw: string): string {
  return (raw || '').replace(/\D/g, '');
}

// Dedicated error slot under the phone row (always visible, never cramped
// inside the input). Reuses the .teonox-online-rt-phone class so the submit
// gate still detects outstanding phone errors.
function showPhoneSlotError(message: string): void {
  const slot = document.getElementById('teonox-phone-error-slot');
  if (slot) slot.textContent = message;
}

function clearPhoneSlotError(): void {
  const slot = document.getElementById('teonox-phone-error-slot');
  if (slot) slot.textContent = '';
}

// --- Inline OTP DOM helpers (scoped to the Apply modal form) ---
function getApplyForm(): HTMLFormElement | null {
  return document.querySelector('.teonox-online-apply-modal-form form[onsubmit="submitForm(event)"]') as HTMLFormElement | null;
}

// Runs after the phone is verified inline. Re-queries the live form so
// success/error UI always targets the current DOM.
async function completeApplySubmit(fields: Record<string, string>): Promise<void> {
  const form = getApplyForm();
  if (!form) return;
  showSubmitting(form);
  const verifiedFields = { ...fields, otpVerified: 'true', phoneVerified: 'true' };
  try {
    await submitLeadForm('Online Programme Apply', verifiedFields);
    redirectToThankYou('Online Programme Apply', 'teonox-online-applyModal');
  } catch {
    resetSubmit(form, false);
    injectError(form, 'Something went wrong. Please try again.');
  }
}

function OnlineProgrammeOtpGate() {
  const [phone, setPhone] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState<string | null>(null);
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null);
  const phoneVerified = verifiedPhone !== null && verifiedPhone === phone;

  useEffect(() => {
    const slot = document.getElementById('teonox-otp-slot');
    setSlotEl(slot);
    const form = getApplyForm();
    const input = form?.querySelector('input[type="tel"]') as HTMLInputElement | null;
    if (!input) return;
    const sync = () => setPhone(normalizePhone(input.value));
    sync();
    input.addEventListener('input', sync);
    input.addEventListener('blur', sync);
    return () => {
      input.removeEventListener('input', sync);
      input.removeEventListener('blur', sync);
    };
  }, []);

  useEffect(() => {
    (window as unknown as { teonoxOnlinePhoneVerified?: string }).teonoxOnlinePhoneVerified =
      phoneVerified ? phone : '';
    const form = getApplyForm();
    const btn = form?.querySelector('button[type="submit"]') as HTMLButtonElement | null;
    if (btn) {
      btn.disabled = !phoneVerified;
      btn.style.opacity = phoneVerified ? '1' : '0.7';
      btn.style.pointerEvents = phoneVerified ? '' : 'none';
    }
    if (form) {
      const note = document.getElementById('teonox-online-otp-gate-note') as HTMLParagraphElement | null;
      if (note) {
        note.textContent = phoneVerified ? '' : 'Please verify your phone number with OTP to submit.';
        note.style.display = phoneVerified ? 'none' : 'block';
      }
    }
  }, [phone, phoneVerified]);

  if (!slotEl) return null;
  return createPortal(<PhoneOtpInline phone={phone} onVerifiedChange={setVerifiedPhone} />, slotEl);
}

export function OnlineProgrammePage() {
  // Helmet is deliberately withheld until CMS SEO settles so the server-injected
  // tags stay authoritative on first paint (no stale-title flash / duplicates).
  const [programSeo, setProgramSeo] = useState<{ title: string; description: string } | null>(null);
  const landingRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchProgramSeoMeta(ONLINE_PROGRAMME_SLUG)
      .then((meta) => {
        if (cancelled) return;
        setProgramSeo({
          title: meta.title || ONLINE_PROGRAMME_FALLBACK_SEO.title,
          description: meta.description || ONLINE_PROGRAMME_FALLBACK_SEO.description,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setProgramSeo(ONLINE_PROGRAMME_FALLBACK_SEO);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // <SEO> mounts as soon as the CMS/fallback title is known; clear the
  // server-injected head tags in that same commit to avoid duplicate tags.
  useProgramHeadDedupe(Boolean(programSeo));

  useEffect(() => {
    // --- Global Window Handlers ---
    (window as any).openApplyModal = () => {
      const modal = document.getElementById('teonox-online-applyModal') || document.querySelector('.teonox-online-apply-modal');
      if (modal) { modal.classList.add('teonox-online-active'); document.body.style.overflow = 'hidden'; }
    };
    (window as any).closeApplyModal = () => {
      const modal = document.getElementById('teonox-online-applyModal') || document.querySelector('.teonox-online-apply-modal');
      if (modal) { modal.classList.remove('teonox-online-active'); document.body.style.overflow = ''; }
      const form = getApplyForm();
      if (form) {
        removeError(form);
        clearPhoneSlotError();
        const emailSlot = document.getElementById('teonox-email-error-slot');
        if (emailSlot) emailSlot.textContent = '';
        form.reset();
        (window as unknown as { teonoxOnlinePhoneVerified?: string }).teonoxOnlinePhoneVerified = '';
        const phoneInput = form.querySelector('input[type="tel"]') as HTMLInputElement | null;
        phoneInput?.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    (window as any).toggleFaq = (btn: HTMLElement) => {
      const item = btn.closest('.teonox-online-faq-item');
      if (!item) return;
      const answer = item.querySelector('.teonox-online-faq-answer') as HTMLElement;
      const isActive = item.classList.contains('teonox-online-active');
      document.querySelectorAll('.teonox-online-faq-item').forEach(i => {
        i.classList.remove('teonox-online-active');
        const a = i.querySelector('.teonox-online-faq-answer') as HTMLElement;
        if (a) a.style.maxHeight = null;
      });
      if (!isActive && answer) {
        item.classList.add('teonox-online-active');
        answer.style.maxHeight = answer.scrollHeight + 'px';
      }
    };
    // Final submit: validates the lead, then hands off to the shared
    // <PhoneOtpModal/> for number verification. Direct submission happens
    // only after the modal confirms the code (see completeApplySubmit).
    (window as any).submitForm = async (e: Event) => {
      e.preventDefault();
      const form = e.target as HTMLFormElement;
      const fullName = getField(form, 'input[type="text"]');
      const phone = normalizePhone(getField(form, 'input[type="tel"]'));
      const email = getField(form, 'input[type="email"]');
      const profile = getField(form, 'select');
      const batchTiming = form.querySelectorAll('select')[1]?.value?.trim() || '';

      removeError(form);

      if (!validateRequired(fullName)) { injectError(form, 'Full Name is required.', 'input[type="text"]'); return; }
      if (!validateRequired(email) || !validateEmail(email)) { injectError(form, 'Please enter a valid email address containing \'@\'.', 'input[type="email"]'); return; }
      if (!validatePhone(phone)) { injectError(form, 'Please enter a valid 10-digit mobile number.', 'input[type="tel"]'); return; }

      // Block submission if real-time validation errors exist
      const phoneErrorSlot = document.getElementById('teonox-phone-error-slot');
      const emailErrorSlot = document.getElementById('teonox-email-error-slot');
      const hasPhoneError = (phoneErrorSlot?.textContent || '').trim();
      const hasEmailError = (emailErrorSlot?.textContent || '').trim();
      if (hasPhoneError || hasEmailError) {
        if (hasPhoneError) {
          const phoneInput = form.querySelector('input[type="tel"]') as HTMLInputElement | null;
          phoneInput?.focus();
        } else if (hasEmailError) {
          const emailInput = form.querySelector('input[type="email"]') as HTMLInputElement | null;
          emailInput?.focus();
        }
        return;
      }

      // Number is valid — submission is gated on the inline OTP having
      // verified this exact number before the main submit button enables.
      const fields: Record<string, string> = {
        'Full Name': fullName,
        'Email Address': email,
        'Phone Number': phone,
        'Profile': profile,
        'Preferred Batch Timing': batchTiming,
        fullName,
        name: fullName,
        email,
        phone,
        profile,
        batchTiming,
        preferredBatch: batchTiming,
        source: 'business-digital-marketing-with-ai-6-months-online',
        otpVerified: 'false',
        phoneVerified: 'false',
        page_url: window.location.href,
        form_type: 'Online Programme Apply',
        section_name: 'Online Programme Apply',
      };

      if (shouldVerifyOtp('Online Programme Apply', phone)) {
        const verified = (window as unknown as { teonoxOnlinePhoneVerified?: string }).teonoxOnlinePhoneVerified;
        if (!verified || verified !== phone) {
          injectError(form, 'Please verify your phone number with OTP to submit.', 'input[type="tel"]');
          return;
        }
      }
      await completeApplySubmit(fields);
    };
    (window as any).downloadBrochure = () => {
      // Static (dangerouslySetInnerHTML) markup can't reach React state, so it
      // signals App.tsx to open the shared <BrochureModal/> used everywhere else.
      window.dispatchEvent(new CustomEvent('teonox:open-brochure', {
        detail: 'Business Digital Marketing with AI (Online)',
      }));
    };
    // --- OTP lifecycle: verification state is owned by the shared
    // usePhoneOtp hook (MagicText backend) — nothing to initialize per page.

    // --- Real-time Input Validation Listeners ---
    const form = document.querySelector('form[onsubmit="submitForm(event)"]') as HTMLFormElement | null;
    if (form) {
      const phoneInput = form.querySelector('input[type="tel"]') as HTMLInputElement | null;
      const emailInput = form.querySelector('input[type="email"]') as HTMLInputElement | null;

      if (phoneInput) {
        phoneInput.addEventListener('input', () => {
          phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 10);
          const phone = normalizePhone(phoneInput.value);
          if (phoneInput.value.trim() && (!validatePhone(phone))) {
            showPhoneSlotError('Must be a valid 10-digit number starting with 6-9.');
          } else {
            clearPhoneSlotError();
          }
        });
        phoneInput.addEventListener('blur', () => {
          const phone = normalizePhone(phoneInput.value);
          if (phoneInput.value.trim() && (!validatePhone(phone))) {
            showPhoneSlotError('Must be a valid 10-digit number starting with 6-9.');
          } else {
            clearPhoneSlotError();
          }
        });
      }

      if (emailInput) {
        emailInput.addEventListener('input', () => {
          const email = emailInput.value.trim();
          if (email && (!validateEmail(email))) {
            injectRealtimeError(emailInput, form, "Please enter a valid email address with '@' and domain.", 'email');
          } else {
            clearRealtimeError(emailInput, form, 'email');
          }
        });
        emailInput.addEventListener('blur', () => {
          const email = emailInput.value.trim();
          if (email && (!validateEmail(email))) {
            injectRealtimeError(emailInput, form, "Please enter a valid email address with '@' and domain.", 'email');
          } else {
            clearRealtimeError(emailInput, form, 'email');
          }
        });
      }
    }

    (window as any).playReel = (overlay: HTMLElement) => {
      const card = overlay.closest('.teonox-online-reel-card');
      const video = card?.querySelector('video') as HTMLVideoElement | null;
      if (!video) return;
      document.querySelectorAll('.teonox-online-reel-card video').forEach((v: Element) => {
        if (v !== video) { (v as HTMLVideoElement).pause(); (v as HTMLVideoElement).currentTime = 0; }
      });
      video.muted = false;
      video.play();
      overlay.style.display = 'none';
    };
    (window as any).togglePause = (btn: HTMLElement) => {
      const card = btn.closest('.teonox-online-reel-card');
      const video = card?.querySelector('video') as HTMLVideoElement | null;
      const icon = btn.querySelector('i');
      if (!video) return;
      if (video.paused) { video.play(); if (icon) icon.className = 'fas fa-pause'; btn.classList.remove('teonox-online-active'); }
      else { video.pause(); if (icon) icon.className = 'fas fa-play'; btn.classList.add('teonox-online-active'); }
    };
    (window as any).toggleMute = (btn: HTMLElement) => {
      const card = btn.closest('.teonox-online-reel-card');
      const video = card?.querySelector('video') as HTMLVideoElement | null;
      const icon = btn.querySelector('i');
      if (!video) return;
      video.muted = !video.muted;
      if (video.muted) { if (icon) icon.className = 'fas fa-volume-xmark'; btn.classList.add('teonox-online-active'); }
      else { if (icon) icon.className = 'fas fa-volume-high'; btn.classList.remove('teonox-online-active'); }
    };
    (window as any).slideScroll = (id: string, dir: number) => {
      const viewport = document.getElementById(id);
      if (!viewport) return;
      stopAutoScroll(id);
      const scrollAmount = viewport.offsetWidth * 0.6;
      const currentOffset = (scrollOffsets as any)[id] || 0;
      applyOffset(id, currentOffset + dir * scrollAmount);
      setTimeout(() => startAutoScroll(id, 0.4), 1000);
    };

    // --- Smooth Scroll: ONLY intercept # hash links inside .tl-landing-page ---
    document.querySelectorAll('.tl-landing-page a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e: Event) {
        const target = e.target as HTMLElement;
        const href = target.getAttribute('href');
        if (href === '#' || !href || !href.startsWith('#')) return;
        e.preventDefault();
        const el = document.querySelector(href);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // --- Auto-scroll sliders ---
    const scrollOffsets: Record<string, number> = {};
    const scrollAnimations: Record<string, number> = {};
    function getSliderTrack(id: string) {
      const viewport = document.getElementById(id);
      return viewport?.querySelector('.teonox-online-slider-track') as HTMLElement | null;
    }
    function applyOffset(id: string, offset: number) {
      const track = getSliderTrack(id);
      if (!track) return;
      const half = track.scrollWidth / 2;
      if (half > 0) { offset = offset % half; if (offset < 0) offset += half; }
      scrollOffsets[id] = offset;
      track.style.transform = 'translateX(-' + offset + 'px)';
    }
    function startAutoScroll(id: string, speed: number) {
      speed = speed || 0.4;
      const track = getSliderTrack(id);
      if (!track) return;
      stopAutoScroll(id);
      function tick() { applyOffset(id, (scrollOffsets[id] || 0) + speed); scrollAnimations[id] = requestAnimationFrame(tick); }
      scrollAnimations[id] = requestAnimationFrame(tick);
    }
    function stopAutoScroll(id: string) {
      if (scrollAnimations[id]) { cancelAnimationFrame(scrollAnimations[id]); delete scrollAnimations[id]; }
    }
    document.querySelectorAll('.teonox-online-slider-wrap').forEach(wrap => {
      const viewport = wrap.querySelector('.teonox-online-slider-viewport') as HTMLElement | null;
      const id = viewport?.id;
      if (!id) return;
      scrollOffsets[id] = 0;
      startAutoScroll(id, 0.4);
      wrap.addEventListener('mouseenter', () => stopAutoScroll(id));
      wrap.addEventListener('mouseleave', () => startAutoScroll(id, 0.4));
    });

    // --- Touch/Swipe support ---
    document.querySelectorAll('.teonox-online-slider-viewport').forEach((viewport: Element) => {
      let startX = 0, startOffset = 0, isDragging = false;
      const viewportId = viewport.id;
      function dragStart(x: number) { isDragging = true; stopAutoScroll(viewportId); startX = x; startOffset = scrollOffsets[viewportId] || 0; (viewport as HTMLElement).style.cursor = 'grabbing'; }
      function dragMove(x: number) { if (!isDragging) return; const walk = (startX - x) * 1.2; applyOffset(viewportId, startOffset + walk); }
      function dragEnd(resumeSpeed: number) { if (!isDragging) return; isDragging = false; (viewport as HTMLElement).style.cursor = 'grab'; startAutoScroll(viewportId, resumeSpeed || 0.4); }
      viewport.addEventListener('mousedown', (e: MouseEvent) => { dragStart(e.pageX); e.preventDefault(); });
      viewport.addEventListener('mousemove', (e: MouseEvent) => { if (!isDragging) return; dragMove(e.pageX); e.preventDefault(); });
      viewport.addEventListener('mouseup', () => dragEnd(1.0));
      viewport.addEventListener('mouseleave', () => dragEnd(0.4));
      viewport.addEventListener('touchstart', (e: TouchEvent) => { dragStart(e.touches[0].pageX); });
      viewport.addEventListener('touchmove', (e: TouchEvent) => { if (!isDragging) return; dragMove(e.touches[0].pageX); e.preventDefault(); });
      viewport.addEventListener('touchend', () => dragEnd(0.4));
    });

    // --- Reel card hover pause/resume ---
    document.querySelectorAll('.teonox-online-reel-card').forEach(card => {
      const viewport = card.closest('.teonox-online-slider-viewport');
      if (!viewport) return;
      card.addEventListener('mouseenter', () => stopAutoScroll(viewport.id));
      card.addEventListener('mouseleave', () => startAutoScroll(viewport.id, 0.4));
    });

    // --- Modal backdrop click ---
    document.addEventListener('click', (e: Event) => {
      const modal = document.querySelector('.teonox-online-apply-modal');
      if (modal && e.target === modal) (window as any).closeApplyModal();
    });

    // --- Cleanup ---
    return () => {
      document.body.style.overflow = '';
      const w = window as any;
      ['openApplyModal', 'closeApplyModal', 'toggleFaq', 'submitForm', 'downloadBrochure', 'playReel', 'togglePause', 'toggleMute', 'slideScroll'].forEach((key) => {
        if (w[key]) delete w[key];
      });
      document.querySelectorAll('.teonox-online-slider-viewport').forEach(v => {
        (v as HTMLElement).style.cursor = '';
      });
      Object.keys(scrollAnimations).forEach(k => cancelAnimationFrame(scrollAnimations[k]));
    };
  }, []);

  // Scroll reveal is intentionally separate from the mount effect above.
  // React replaces the two `dangerouslySetInnerHTML` containers when the async
  // SEO state settles, which detaches every reveal node observed at mount. If
  // the observer keeps watching those orphaned nodes, no card ever receives
  // `.teonox-online-visible` and the CSS leaves it at opacity:0. Re-scan on
  // DOM mutations so the nodes actually in the document are observed.
  useEffect(() => {
    const root = landingRef.current;
    if (!root) return;

    const getCards = () => root.querySelectorAll<HTMLElement>('.teonox-online-reveal');
    const revealAll = () => {
      getCards().forEach((el) => el.classList.add('teonox-online-visible'));
    };

    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      revealAll();
      return;
    }

    const observed = new WeakSet<Element>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('teonox-online-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    let frame = 0;
    const observeNewCards = () => {
      frame = 0;
      getCards().forEach((el) => {
        if (observed.has(el)) return;
        observed.add(el);
        observer.observe(el);
      });
    };
    const scheduleScan = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(observeNewCards);
    };

    // Only hide un-revealed cards once the observer is wired up; if this
    // effect never runs, the CSS default keeps the content visible.
    root.classList.add('teonox-online-reveal-ready');
    observeNewCards();

    // Keep observing cards created by later innerHTML swaps.
    const mutations = new MutationObserver(scheduleScan);
    mutations.observe(root, { childList: true, subtree: true });

    // Last-resort guard: content must never stay permanently invisible.
    const guard = window.setTimeout(revealAll, 10000);

    return () => {
      window.clearTimeout(guard);
      if (frame) window.cancelAnimationFrame(frame);
      mutations.disconnect();
      observer.disconnect();
      root.classList.remove('teonox-online-reveal-ready');
    };
  }, []);

  return (
    <>
      {programSeo && (
        <SEO
          title={programSeo.title}
          description={programSeo.description}
          canonical={`/programmes/${ONLINE_PROGRAMME_SLUG}`}
        />
      )}
      <CourseSchema slug={ONLINE_PROGRAMME_SLUG} />
      <Navbar onEnquireClick={() => { if (typeof window !== 'undefined' && (window as any).openApplyModal) (window as any).openApplyModal(); }} activeSection="programmes" onNavigate={(path, label) => navigateTo(path)} />
      <div className="tl-landing-page" ref={landingRef}>
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="preload" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@400;500;600;700;800&display=swap" as="style" onLoad={() => { const l = document.querySelector('link[rel="preload"]') as HTMLLinkElement | null; if (l) l.rel = 'stylesheet'; }} />
        <div dangerouslySetInnerHTML={{ __html: rawHtmlBody.split('<!-- BATCH_SCHEDULE_SLOT -->')[0] }} />
        <section className="bg-[#FAF8F5] pt-16 pb-32">
          <BatchScheduleOnline />
        </section>
        <div dangerouslySetInnerHTML={{ __html: rawHtmlBody.split('<!-- BATCH_SCHEDULE_SLOT -->')[1] ?? '' }} />
      </div>
      <Footer onEnquireClick={() => { if (typeof window !== 'undefined' && (window as any).openApplyModal) (window as any).openApplyModal(); }} onNavigate={(path, label) => navigateTo(path)} />
      <OnlineProgrammeOtpGate />
    </>
  );
}






