import { useState } from 'react';
import { Loader2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { errorMessage, useToast } from '../../context/ToastContext';
import { isValidEmail } from '../../lib/domain';
import { dataService } from '../../lib/service';
import { useAsync } from '../../lib/useAsync';
import { ErrorBanner, Field, Loading, PageTitle } from '../../components/ui';

export default function Contact() {
  const toast = useToast();
  const {
    data: settings,
    loading: settingsLoading,
    error: settingsError,
    reload: reloadSettings,
  } = useAsync(() => dataService.getSettings(), []);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);

    const nextErrors = {};
    if (!name.trim()) nextErrors.name = 'Please enter your name.';
    if (!email.trim()) nextErrors.email = 'Please enter your email address.';
    else if (!isValidEmail(email)) nextErrors.email = 'Please enter a valid email address.';
    if (!subject.trim()) nextErrors.subject = 'Please enter a subject.';
    if (!message.trim()) nextErrors.message = 'Please enter your message.';
    else if (message.trim().length < 10)
      nextErrors.message = 'Please write a little more detail (at least 10 characters).';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await dataService.sendContactMessage({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      toast.success('Thank you — your message has been sent to the MediConnect team.');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setErrors({});
    } catch (err) {
      const text = errorMessage(err);
      setFormError(text);
      toast.error(text);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <PageTitle
        title="Contact Us"
        subtitle="Connecting Patients, Doctors & Better Healthcare. Send us a message and the MediConnect team will get back to you."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-6 sm:p-8 lg:col-span-2" aria-labelledby="contact-info-heading">
          <h2 id="contact-info-heading" className="text-lg font-bold text-heading">
            Contact Information
          </h2>

          {settingsLoading && <Loading label="Loading contact details…" />}

          {!settingsLoading && settingsError && (
            <div>
              <ErrorBanner message={`Could not load contact details. ${settingsError}`} />
              <button type="button" className="btn-outline" onClick={reloadSettings}>
                Try Again
              </button>
            </div>
          )}

          {!settingsLoading && settings && (
            <ul className="mt-5 space-y-5 text-sm">
              <li className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-table-head text-primary">
                  <Mail className="h-5 w-5" aria-hidden />
                </div>
                <span>
                  <span className="block font-semibold text-heading">Email</span>
                  <a href={`mailto:${settings.contactEmail}`} className="break-all text-primary hover:underline">
                    {settings.contactEmail}
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-table-head text-primary">
                  <Phone className="h-5 w-5" aria-hidden />
                </div>
                <span>
                  <span className="block font-semibold text-heading">Phone</span>
                  <a href={`tel:${settings.contactPhone}`} className="text-primary hover:underline">
                    {settings.contactPhone}
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-table-head text-primary">
                  <MapPin className="h-5 w-5" aria-hidden />
                </div>
                <span>
                  <span className="block font-semibold text-heading">Address</span>
                  <span className="text-body/90">{settings.address}</span>
                </span>
              </li>
            </ul>
          )}

          <p className="mt-6 rounded-xl bg-table-head p-4 text-sm leading-relaxed text-body/90">
            Messages sent through this form are stored for the MediConnect admin team to read and
            follow up. Please do not include sensitive medical details in your message — for
            anything about a specific appointment or record, sign in to your account first.
          </p>
        </section>

        <section className="card p-6 sm:p-8 lg:col-span-3" aria-labelledby="contact-form-heading">
          <h2 id="contact-form-heading" className="text-lg font-bold text-heading">
            Send a Message
          </h2>
          <p className="mt-1 text-sm text-body/80">
            Fill in the form below. Fields marked with * are required.
          </p>

          {formError && (
            <div className="mt-4">
              <ErrorBanner message={formError} />
            </div>
          )}

          <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Your Name *" htmlFor="contact-name" error={errors.name}>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  className="input"
                  placeholder="e.g. Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                />
              </Field>
              <Field label="Email Address *" htmlFor="contact-email" error={errors.email}>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className="input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                />
              </Field>
            </div>

            <Field label="Subject *" htmlFor="contact-subject" error={errors.subject}>
              <input
                id="contact-subject"
                name="subject"
                type="text"
                className="input"
                placeholder="What is your message about?"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={submitting}
              />
            </Field>

            <Field label="Message *" htmlFor="contact-message" error={errors.message}>
              <textarea
                id="contact-message"
                name="message"
                rows={6}
                className="input resize-y"
                placeholder="Write your message here…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={submitting}
              />
            </Field>

            <button
              type="submit"
              className="btn-primary inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-55"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Sending…
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden />
                  Send Message
                </>
              )}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
