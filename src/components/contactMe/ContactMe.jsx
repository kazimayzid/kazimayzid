"use client";

import { useRef, useState } from "react";
import Container from "../container/Container";
import { ArrowUpRight, Send } from "lucide-react";
import whatsApp from "../../assets/whatsapp.png";
import { contactInquiryTypes, contactSubmissionSchema } from "../../lib/contact/schema";
import { buildEmailUrl, buildTelephoneUrl, buildWhatsAppUrl, getPublicTelegramUrl, publicContactConfig } from "../../data/public-contact";
import AsyncActionContent from "../ui/AsyncActionContent";

const inquiryLabels = {
  JOB_OPPORTUNITY: "Job Opportunity",
  FREELANCE_PROJECT: "Freelance Project",
  COLLABORATION: "Collaboration",
  GENERAL_INQUIRY: "General Inquiry",
  OTHER: "Other",
};
const validationErrorMessage = "Please correct the highlighted fields and try again.";

function getValidationErrors(result) {
  if (result.success) return {};
  const errors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && field !== "website" && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

export default function ContactMe({ socialLinks = [] }) {
  const formRef = useRef(null);
  const honeypotRef = useRef(null);
  const submittingRef = useRef(false);
  const submissionKeyRef = useRef(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submissionState, setSubmissionState] = useState("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const whatsappUrl = buildWhatsAppUrl(publicContactConfig.whatsappNumber, publicContactConfig.whatsappPrefilledMessage);
  const telephoneUrl = buildTelephoneUrl(publicContactConfig.phoneNumber);
  const emailUrl = buildEmailUrl(publicContactConfig.emailAddress);
  const telegramUrl = getPublicTelegramUrl(socialLinks);

  const validateField = (event) => {
    const form = event.currentTarget.form;
    if (!form) return;
    const values = Object.fromEntries(new FormData(form).entries());
    values.website = honeypotRef.current?.value ?? "";
    const result = contactSubmissionSchema.safeParse(values);
    const errors = getValidationErrors(result);
    const fieldName = event.currentTarget.name;
    setFieldErrors((previous) => {
      if (result.success) return {};
      const next = { ...previous };
      if (errors[fieldName]) next[fieldName] = errors[fieldName];
      else delete next[fieldName];
      return next;
    });
    if (result.success && statusMessage === validationErrorMessage) {
      setSubmissionState("idle");
      setStatusMessage("");
    }
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current || !formRef.current) return;

    const form = formRef.current;
    const values = Object.fromEntries(new FormData(form).entries());
    values.website = honeypotRef.current?.value ?? "";
    const result = contactSubmissionSchema.safeParse(values);
    if (!result.success) {
      setFieldErrors(getValidationErrors(result));
      setSubmissionState("error");
      setStatusMessage(validationErrorMessage);
      return;
    }

    submittingRef.current = true;
    setSubmissionState("submitting");
    setStatusMessage("Sending your message…");

    try {
      submissionKeyRef.current ??= crypto.randomUUID();
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": submissionKeyRef.current },
        body: JSON.stringify(result.data),
      });
      const responseBody = await response.json().catch(() => null);

      if (response.status === 400 && responseBody?.fieldErrors && typeof responseBody.fieldErrors === "object") {
        setFieldErrors(responseBody.fieldErrors);
      }
      if (response.status !== 201 || responseBody?.success !== true) {
        setSubmissionState("error");
        setStatusMessage(responseBody?.error || "We couldn't send your message right now. Please try again later.");
        return;
      }

      form.reset();
      submissionKeyRef.current = null;
      setFieldErrors({});
      setSubmissionState("success");
      setStatusMessage(responseBody.message || "Thanks for reaching out. Your message has been received.");
    } catch {
      setSubmissionState("error");
      setStatusMessage("We couldn't reach the server. Your message is still here; please try again.");
    } finally {
      submittingRef.current = false;
    }
  }

  const fieldProps = (name) => ({
    "aria-invalid": Boolean(fieldErrors[name]),
    "aria-describedby": fieldErrors[name] ? `contact-error-${name}` : undefined,
    onBlur: validateField,
    onChange: validateField,
  });

  return (
    <Container>
      <section id="contact" data-aos="fade-up" className="portfolio-section contact-section">
        <header className="section-heading">
          <span className="section-kicker">Get in touch</span>
          <h2 className="section-title">Let's work together.</h2>
          <p className="section-subtitle">Have a project in mind, a job opportunity, or just want to connect? I'd love to hear from you.</p>
        </header>
        <div className="glass-card contact-panel">
          <div className="contact-details">
            <h3 className="contact-options-title">Choose how to connect</h3>
            <div className="contact-options">
              <div className="contact-option glass-surface">
                <div className="contact-option-icon"><img src={whatsApp.src} alt="" aria-hidden="true" /></div>
                <div className="contact-option-copy">
                  <h4>WhatsApp</h4>
                  <p>Start a direct chat with a prefilled introduction.</p>
                  {whatsappUrl ? (
                    <a className="contact-option-link" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Start a WhatsApp chat with Kazi Mayzid">
                      Chat on WhatsApp <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  ) : <span className="contact-option-unavailable">WhatsApp contact is not available yet.</span>}
                </div>
              </div>
              <div className="contact-option glass-surface">
                <div className="contact-option-icon contact-option-icon-telegram"><Send size={20} aria-hidden="true" /></div>
                <div className="contact-option-copy">
                  <h4>Telegram</h4>
                  <p>Send a message to my personal Telegram profile.</p>
                  {telegramUrl ? (
                    <a className="contact-option-link" href={telegramUrl} target="_blank" rel="noopener noreferrer" aria-label="Open Kazi Mayzid's Telegram profile">
                      Message on Telegram <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  ) : <span className="contact-option-unavailable">Telegram contact is not available yet.</span>}
                </div>
              </div>
            </div>
            <p className="contact-email-fallback">
              Prefer email or phone? {emailUrl && <a href={emailUrl}>{publicContactConfig.emailAddress}</a>}
              {telephoneUrl && <> · <a href={telephoneUrl}>Call {publicContactConfig.phoneDisplay}</a></>}
            </p>
          </div>
          <div className="contact-form" role="group" aria-labelledby="contact-form-title" aria-describedby="contact-form-status">
            <h3 id="contact-form-title" className="contact-options-title">Send a message</h3>
            <form ref={formRef} className="contact-fields" onSubmit={handleSubmit} onInput={() => { submissionKeyRef.current = null; }} noValidate>
              <div className="contact-honeypot" aria-hidden="true">
                <input ref={honeypotRef} id="contact-check" type="text" tabIndex={-1} autoComplete="new-password" />
              </div>
              <div className="contact-field">
                <label htmlFor="contact-name">Full name</label>
                <input {...fieldProps("name")} type="text" id="contact-name" name="name" className="glass-control" placeholder="Your name" autoComplete="name" minLength={2} maxLength={100} required />
                {fieldErrors.name && <span id="contact-error-name" className="contact-field-error" role="alert">{fieldErrors.name}</span>}
              </div>
              <div className="contact-field">
                <label htmlFor="contact-email">Email address</label>
                <input {...fieldProps("email")} type="email" id="contact-email" name="email" className="glass-control" placeholder="you@example.com" autoComplete="email" maxLength={254} required />
                {fieldErrors.email && <span id="contact-error-email" className="contact-field-error" role="alert">{fieldErrors.email}</span>}
              </div>
              <div className="contact-field">
                <label htmlFor="contact-inquiry">Inquiry type</label>
                <select {...fieldProps("inquiryType")} id="contact-inquiry" name="inquiryType" className="glass-control" required defaultValue="">
                  <option value="" disabled>Select an inquiry type</option>
                  {contactInquiryTypes.map((inquiryType) => <option key={inquiryType} value={inquiryType}>{inquiryLabels[inquiryType]}</option>)}
                </select>
                {fieldErrors.inquiryType && <span id="contact-error-inquiryType" className="contact-field-error" role="alert">{fieldErrors.inquiryType}</span>}
              </div>
              <div className="contact-field contact-field-message">
                <label htmlFor="contact-message">Message</label>
                <textarea {...fieldProps("message")} id="contact-message" name="message" rows="4" className="glass-control" placeholder="Tell me a little about what you have in mind." minLength={20} maxLength={5000} required />
                {fieldErrors.message && <span id="contact-error-message" className="contact-field-error" role="alert">{fieldErrors.message}</span>}
              </div>
              <button type="submit" className="glass-button glass-button-primary contact-submit" disabled={submissionState === "submitting"} aria-busy={submissionState === "submitting" || undefined}>
                <AsyncActionContent pending={submissionState === "submitting"} pendingLabel="Sending…">Send message</AsyncActionContent>
              </button>
            </form>
            <p id="contact-form-status" className={`contact-form-status contact-form-status-${submissionState}`} role={submissionState === "error" ? "alert" : "status"} aria-live={submissionState === "error" ? "assertive" : "polite"}>
              {statusMessage}
            </p>
          </div>
        </div>
      </section>
    </Container>
  );
}
