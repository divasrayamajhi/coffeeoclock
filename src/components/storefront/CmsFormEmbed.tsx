import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Paperclip,
  Upload,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { FormDefinition, FormSubmissionAttachment } from '../../types/cms';
import { submitPublicFormApi, uploadSubmissionAttachmentApi } from '../../utils/apiClient';
import { compressAttachmentFile, formatBytes } from '../../utils/mediaOptimizer';
import { buildMailtoHref, createId } from '../../utils/mediaUtils';
import { ScrollReveal } from '../ScrollMotion';

interface CmsFormEmbedProps {
  formId?: string;
  customForm?: FormDefinition;
  sectionId?: string;
  eyebrow?: string;
  heading?: string;
  contextTitle?: string; // e.g., individual Event title auto-attached to submission
  isDark?: boolean;
  panelStyle?: React.CSSProperties;
  panelClassName?: string;
}

const DEFAULT_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx';

export function CmsFormEmbed({
  formId,
  customForm,
  sectionId,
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
    customForm || activeForms.find((f) => f.id === formId) || activeForms[0] || null;
  const [selectedId, setSelectedId] = useState<string>(initialForm?.id || '');
  const [values, setValues] = useState<Record<string, string>>({});
  const [selectedFiles, setSelectedFiles] = useState<
    Record<string, { file: File; note?: string }>
  >({});
  const [compressingField, setCompressingField] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<{
    form: FormDefinition;
    mailtoHref: string;
    note: string;
    smtpSent?: boolean;
    payload: Record<string, string>;
    attachments: FormSubmissionAttachment[];
  } | null>(null);

  useEffect(() => {
    if (!customForm && formId) {
      setSelectedId(formId);
      setReceipt(null);
      setFormError(null);
    }
  }, [customForm, formId]);

  const form = customForm || activeForms.find((f) => f.id === selectedId) || initialForm;
  if (!form || !form.active) return null;

  const showSwitcher = !customForm && (!formId || formId === 'form-general');

  const handleFileChange = async (
    fieldName: string,
    maxSizeMb: number | undefined,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setFormError(null);
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    // Allow slightly larger raw camera photos before client-side compression shrinks them
    const limitMb = Math.min(10, Math.max(1, maxSizeMb || 10));
    const isImage = /^image\/(jpeg|jpg|png|webp)$/i.test(rawFile.type);
    if (!isImage && rawFile.size > limitMb * 1024 * 1024) {
      setFormError(`"${rawFile.name}" is larger than the ${limitMb} MB limit.`);
      return;
    }
    if (rawFile.size > 25 * 1024 * 1024) {
      setFormError(`"${rawFile.name}" exceeds the 25 MB maximum file size.`);
      return;
    }

    setCompressingField(fieldName);
    try {
      const result = await compressAttachmentFile(rawFile);
      if (result.file.size > limitMb * 1024 * 1024) {
        setFormError(`"${rawFile.name}" is larger than the ${limitMb} MB limit.`);
        return;
      }
      setSelectedFiles((prev) => ({
        ...prev,
        [fieldName]: {
          file: result.file,
          note: result.compressed ? result.summary : undefined,
        },
      }));
    } finally {
      setCompressingField(null);
    }
  };

  const handleRemoveFile = (fieldName: string) => {
    setSelectedFiles((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Validate required file fields explicitly
    for (const f of form.fields) {
      if (f.type === 'file' && f.required && !selectedFiles[f.name]) {
        setFormError(`Please attach a file for "${f.label}".`);
        return;
      }
    }

    setSubmitting(true);

    const payload: Record<string, string> = {};
    if (contextTitle) {
      payload.eventPage = contextTitle;
    }

    const uploadedAttachments: FormSubmissionAttachment[] = [];

    for (const f of form.fields) {
      if (f.type === 'file') {
        const picked = selectedFiles[f.name];
        const file = picked?.file;
        if (file) {
          const uploadRes = await uploadSubmissionAttachmentApi(file);
          if (!uploadRes.ok || !uploadRes.url) {
            setFormError(uploadRes.error || `Could not upload "${file.name}". Please try again.`);
            setSubmitting(false);
            return;
          }
          const att: FormSubmissionAttachment = {
            id: createId('att'),
            fieldName: f.name,
            label: f.label,
            fileName: uploadRes.fileName || file.name,
            mimeType: uploadRes.mimeType || file.type || 'application/octet-stream',
            sizeBytes: uploadRes.sizeBytes ?? file.size,
            url: uploadRes.url,
          };
          uploadedAttachments.push(att);
          payload[f.name] = `${att.fileName} (${formatBytes(att.sizeBytes)})`;
        } else {
          payload[f.name] = '';
        }
      } else {
        payload[f.name] = (values[f.name] || '').trim();
      }
    }

    const mailtoHref = buildMailtoHref(form, payload);
    let note =
      uploadedAttachments.length > 0
        ? `Saved in Admin Inbox with ${uploadedAttachments.length} attachment${
            uploadedAttachments.length > 1 ? 's' : ''
          } and routed to ${form.targetEmail}.`
        : `Saved in Admin Inbox and routed to ${form.targetEmail}.`;
    let smtpSent = false;

    const submissionBase = {
      id: createId('sub'),
      formId: form.id,
      formName: contextTitle ? `${form.name} (${contextTitle})` : form.name,
      targetEmail: form.targetEmail,
      submittedAt: new Date().toISOString(),
      status: 'new' as const,
      deliveryMethod: form.deliveryMode,
      deliveryNote: note,
      payload,
      ...(uploadedAttachments.length > 0 ? { attachments: uploadedAttachments } : {}),
    };

    try {
      if (form.deliveryMode === 'smtp') {
        const res = await submitPublicFormApi({
          ...submissionBase,
          ccEmail: form.ccEmail,
          subjectPrefix: form.subjectPrefix,
        });
        if (!res.ok) {
          setFormError(res.error || 'Could not submit form right now. Please try again.');
          setSubmitting(false);
          return;
        }
        smtpSent = Boolean(res.smtpSent);
        note =
          res.submission?.deliveryNote ||
          (smtpSent
            ? `Email sent via SMTP to ${form.targetEmail}.`
            : `Saved in Admin Inbox for ${form.targetEmail}.`);
        addSubmission(
          {
            ...submissionBase,
            ...(res.submission || {}),
            deliveryNote: note,
          },
          { skipRemote: true }
        );
      } else if (form.deliveryMode === 'formsubmit') {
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
          : `Saved in Admin Inbox. Email relay returned ${res.status}; use the direct email link below.`;
        addSubmission({ ...submissionBase, deliveryNote: note });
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
            attachments: uploadedAttachments.map((a) => ({
              label: a.label,
              fileName: a.fileName,
              sizeBytes: a.sizeBytes,
            })),
          }),
        });
        note = res.ok
          ? `Delivered to custom webhook & logged for ${form.targetEmail}.`
          : `Saved in Admin Inbox (webhook status ${res.status}).`;
        addSubmission({ ...submissionBase, deliveryNote: note });
      } else {
        if (uploadedAttachments.length === 0) {
          const a = document.createElement('a');
          a.href = mailtoHref;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
        addSubmission({ ...submissionBase, deliveryNote: note });
      }
    } catch {
      note = `Saved in Admin Inbox. Click "Open Email Client" below to send directly to ${form.targetEmail}.`;
      addSubmission({ ...submissionBase, deliveryNote: note }, { skipRemote: form.deliveryMode === 'smtp' });
    }

    setReceipt({
      form,
      mailtoHref,
      note,
      smtpSent,
      payload,
      attachments: uploadedAttachments,
    });
    setValues({});
    setSelectedFiles({});
    setSubmitting(false);
  };

  const inputBase = isDark
    ? 'w-full px-4 py-3 text-sm rounded-[12px] bg-white/5 border border-white/15 text-white placeholder:text-white/45 focus:outline-none focus:border-white/50'
    : 'w-full px-4 py-3 text-sm rounded-[12px] bg-black/[0.03] border border-black/15 focus:outline-none focus:bg-white';

  return (
    <section id={sectionId} className={panelClassName} style={panelStyle}>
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
            <span
              className="font-mono font-medium"
              style={{ color: isDark ? '#FFFFFF' : theme.textColor }}
            >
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
                      setFormError(null);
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
                  <h3 className="font-editorial text-2xl font-medium">Registration Received</h3>
                  <p
                    className="text-sm mt-1"
                    style={{ color: isDark ? 'rgba(255,255,255,0.78)' : theme.mutedTextColor }}
                  >
                    {receipt.form.successMessage}
                  </p>
                  <p className="text-xs opacity-75 mt-2">{receipt.note}</p>
                  {receipt.attachments.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {receipt.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="inline-flex items-center gap-1.5 text-xs font-mono opacity-80 mr-3"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>
                            {att.fileName} ({formatBytes(att.sizeBytes)})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {!receipt.smtpSent && (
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
                )}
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
                  <span>{copied ? 'Copied' : 'Copy Details'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="text-xs underline underline-offset-4 opacity-75 hover:opacity-100 cursor-pointer"
                >
                  Submit Another
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {formError && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-[12px] text-xs bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {form.fields.map((field) => {
                  const full =
                    field.type === 'textarea' ||
                    field.type === 'select' ||
                    field.type === 'file';
                    const pickedEntry = field.type === 'file' ? selectedFiles[field.name] : undefined;
                    const pickedFile = pickedEntry?.file;
                    const maxMb = Math.min(10, Math.max(1, field.maxSizeMb || 10));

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
                      ) : field.type === 'file' ? (
                        <div
                          className={`rounded-[12px] border border-dashed p-4 transition-colors ${
                            isDark
                              ? 'border-white/25 bg-white/5'
                              : 'border-black/20 bg-black/[0.02]'
                          }`}
                        >
                          {compressingField === field.name ? (
                            <div className="text-xs opacity-80 py-1">
                              Compressing image for faster upload...
                            </div>
                          ) : pickedFile ? (
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Paperclip
                                  className="w-4 h-4 shrink-0"
                                  style={{ color: isDark ? '#B7D8C9' : theme.accentColor }}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-medium truncate">
                                    {pickedFile.name}
                                  </div>
                                  <div className="text-[11px] font-mono opacity-65">
                                    {pickedEntry?.note || formatBytes(pickedFile.size)}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveFile(field.name)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-full border border-current/20 hover:opacity-80 cursor-pointer shrink-0"
                              >
                                <X className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            </div>
                          ) : (
                            <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer">
                              <div className="flex items-start gap-3">
                                <Upload
                                  className="w-4 h-4 shrink-0 mt-0.5"
                                  style={{ color: isDark ? '#B7D8C9' : theme.accentColor }}
                                />
                                <div>
                                  <div className="text-xs font-medium">
                                    {field.placeholder ||
                                      'Attach file (payment receipt, ID, or document)'}
                                  </div>
                                  <div className="text-[11px] opacity-65 mt-0.5">
                                    PDF, JPG, PNG, WebP, GIF, or Word · Photos auto-compressed · Max {maxMb} MB
                                  </div>
                                </div>
                              </div>
                              <span
                                className="inline-flex items-center justify-center px-3.5 py-1.5 text-xs font-semibold rounded-full shrink-0"
                                style={{
                                  backgroundColor: isDark ? '#FFFFFF' : theme.accentColor,
                                  color: isDark ? '#131509' : '#FFFFFF',
                                }}
                              >
                                Choose File
                              </span>
                              <input
                                type="file"
                                accept={field.accept || DEFAULT_ACCEPT}
                                onChange={(e) => void handleFileChange(field.name, field.maxSizeMb, e)}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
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
                  className="px-7 py-3 text-xs font-semibold rounded-full transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  style={{
                    backgroundColor: isDark ? '#FFFFFF' : theme.accentColor,
                    color: isDark ? '#131509' : '#FFFFFF',
                  }}
                >
                  {submitting ? 'Submitting...' : form.submitLabel}
                </button>
              </div>
            </form>
          )}
        </div>
      </ScrollReveal>
    </section>
  );
}
