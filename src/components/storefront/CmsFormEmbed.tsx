import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, ExternalLink } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { FormDefinition } from '../../types/cms';
import { buildMailtoHref, createId } from '../../utils/mediaUtils';
import { ScrollReveal } from '../ScrollMotion';

interface CmsFormEmbedProps {
  formId?: string;
  eyebrow?: string;
  heading?: string;
  contextTitle?: string; // e.g., individual Event title auto-attached to submission
  isDark?: boolean;
  panelStyle?: React.CSSProperties;
  panelClassName?: string;
}

export function CmsFormEmbed({
  formId,
  eyebrow,
  heading,
  contextTitle,
  isDark = false,
  panelStyle,
  panelClassName = '',
}: CmsFormEmbedProps) {
  const { data, addSubmission } = useCms();
  const { theme } = data.settings;
  const activeForms = data.forms.filter((f) => f.active);

  const initialForm =
    activeForms.find((f) => f.id === formId) || activeForms[0] || null;
  const [selectedId, setSelectedId] = useState<string>(initialForm?.id || '');
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<{
    form: FormDefinition;
    mailtoHref: string;
    note: string;
    payload: Record<string, string>;
  } | null>(null);

  const form = activeForms.find((f) => f.id === selectedId) || initialForm;
  if (!form) return null;

  const showSwitcher = !formId || formId === 'form-general';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const payload: Record<string, string> = {};
    if (contextTitle) {
      payload.eventPage = contextTitle;
    }
    for (const f of form.fields) {
      payload[f.name] = (values[f.name] || '').trim();
    }

    const mailtoHref = buildMailtoHref(form, payload);
    let note = `Saved in CMS Inbox and redirected to ${form.targetEmail}`;

    try {
      if (form.deliveryMode === 'formsubmit') {
        const res = await fetch(
          `https://formsubmit.co/ajax/${encodeURIComponent(form.targetEmail.trim())}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              _subject: `${form.subjectPrefix} ${contextTitle || form.name}`,
              ...(form.ccEmail ? { _cc: form.ccEmail } : {}),
              ...payload,
            }),
          }
        );
        note = res.ok
          ? `Dispatched via FormSubmit email relay to ${form.targetEmail}.`
          : `Saved in CMS Inbox. Email relay returned ${res.status}; use the direct email link below.`;
      } else if (form.deliveryMode === 'webhook' && form.webhookUrl?.trim()) {
        const res = await fetch(form.webhookUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            formName: form.name,
            contextTitle,
            targetEmail: form.targetEmail,
            submittedAt: new Date().toISOString(),
            fields: payload,
          }),
        });
        note = res.ok
          ? `Delivered to custom webhook & logged for ${form.targetEmail}.`
          : `Saved in CMS Inbox (webhook status ${res.status}).`;
      } else {
        const a = document.createElement('a');
        a.href = mailtoHref;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    } catch {
      note = `Saved in CMS Inbox. Click "Open Email Client" below to send directly to ${form.targetEmail}.`;
    }

    addSubmission({
      id: createId('sub'),
      formId: form.id,
      formName: contextTitle ? `${form.name} (${contextTitle})` : form.name,
      targetEmail: form.targetEmail,
      submittedAt: new Date().toISOString(),
      status: 'new',
      deliveryMethod: form.deliveryMode,
      deliveryNote: note,
      payload,
    });

    setReceipt({ form, mailtoHref, note, payload });
    setValues({});
    setSubmitting(false);
  };

  const inputBase = isDark
    ? 'w-full px-4 py-3 text-sm rounded-[12px] bg-white/5 border border-white/15 text-white placeholder:text-white/45 focus:outline-none focus:border-white/50'
    : 'w-full px-4 py-3 text-sm rounded-[12px] bg-black/[0.03] border border-black/15 focus:outline-none focus:bg-white';

  return (
    <section className={panelClassName} style={panelStyle}>
      <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-5">
          {eyebrow && (
            <p
              className="text-xs font-medium tracking-[0.14em] mb-3"
              style={{ color: isDark ? '#B7D8C9' : theme.accentColor }}
            >
              {eyebrow}
            </p>
          )}
          <h2 className="font-editorial text-3xl lg:text-[2.65rem] font-medium leading-[1.06]">
            {heading || form.heading}
          </h2>
          <p
            className="mt-4 text-sm leading-relaxed"
            style={{ color: isDark ? 'rgba(255,255,255,0.72)' : theme.mutedTextColor }}
          >
            {form.description}
          </p>
          <p
            className="mt-5 text-xs"
            style={{ color: isDark ? 'rgba(255,255,255,0.58)' : theme.mutedTextColor }}
          >
            Directs to{' '}
            <span className="font-mono font-medium" style={{ color: isDark ? '#FFFFFF' : theme.textColor }}>
              {form.targetEmail}
            </span>
          </p>

          {showSwitcher && activeForms.length > 1 && (
            <div className="mt-7 pt-6 border-t border-current/12 flex flex-wrap gap-2">
              {activeForms.map((f) => {
                const isSelected = f.id === form.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(f.id);
                      setReceipt(null);
                    }}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors cursor-pointer"
                    style={
                      isSelected
                        ? {
                            borderColor: isDark ? '#FFFFFF' : theme.accentColor,
                            backgroundColor: isDark ? '#FFFFFF' : theme.accentColor,
                            color: isDark ? '#131509' : '#FFFFFF',
                          }
                        : {
                            borderColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)',
                            color: isDark ? 'rgba(255,255,255,0.78)' : theme.mutedTextColor,
                          }
                    }
                  >
                    {f.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {receipt ? (
            <div
              className={`p-8 rounded-[16px] border ${
                isDark ? 'border-white/20 bg-white/5' : 'border-black/10 bg-black/[0.02]'
              } space-y-5`}
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-5 h-5 mt-0.5 shrink-0"
                  style={{ color: isDark ? '#B7D8C9' : theme.accentColor }}
                />
                <div>
                  <h3 className="font-editorial text-2xl font-medium">Inquiry Recorded</h3>
                  <p
                    className="text-sm mt-1"
                    style={{ color: isDark ? 'rgba(255,255,255,0.78)' : theme.mutedTextColor }}
                  >
                    {receipt.form.successMessage}
                  </p>
                  <p className="text-xs opacity-75 mt-2">{receipt.note}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href={receipt.mailtoHref}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: isDark ? '#FFFFFF' : theme.accentColor,
                    color: isDark ? '#131509' : '#FFFFFF',
                  }}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Email Client</span>
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    const txt = Object.entries(receipt.payload)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join('\n');
                    try {
                      await navigator.clipboard.writeText(txt);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs rounded-full border border-current/25 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Message'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="text-xs underline underline-offset-4 opacity-75 hover:opacity-100 cursor-pointer"
                >
                  New Inquiry
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {form.fields.map((field) => {
                  const full = field.type === 'textarea' || field.type === 'select';
                  return (
                    <div key={field.id} className={full ? 'sm:col-span-2' : ''}>
                      <label className="block text-xs font-medium opacity-80 mb-1.5">
                        {field.label}
                        {field.required && (
                          <span className="ml-0.5" style={{ color: theme.accentColor }}>
                            *
                          </span>
                        )}
                      </label>
                      {field.type === 'textarea' ? (
                        <textarea
                          rows={4}
                          required={field.required}
                          placeholder={field.placeholder}
                          value={values[field.name] || ''}
                          onChange={(e) =>
                            setValues((p) => ({ ...p, [field.name]: e.target.value }))
                          }
                          className={inputBase}
                        />
                      ) : field.type === 'select' ? (
                        <select
                          required={field.required}
                          value={values[field.name] || ''}
                          onChange={(e) =>
                            setValues((p) => ({ ...p, [field.name]: e.target.value }))
                          }
                          className={`${inputBase} ${isDark ? '[&>option]:text-[#131509]' : ''}`}
                        >
                          <option value="">{field.placeholder || 'Select an option'}</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={field.type}
                          required={field.required}
                          placeholder={field.placeholder}
                          value={values[field.name] || ''}
                          onChange={(e) =>
                            setValues((p) => ({ ...p, [field.name]: e.target.value }))
                          }
                          className={inputBase}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-7 py-3 text-xs font-semibold rounded-full transition-opacity hover:opacity-90 cursor-pointer"
                  style={{
                    backgroundColor: isDark ? '#FFFFFF' : theme.accentColor,
                    color: isDark ? '#131509' : '#FFFFFF',
                  }}
                >
                  {submitting ? 'Sending...' : form.submitLabel}
                </button>
              </div>
            </form>
          )}
        </div>
      </ScrollReveal>
    </section>
  );
}
