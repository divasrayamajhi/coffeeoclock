import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  Paperclip,
  Plus,
  Send,
  Server,
  Trash2,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import {
  FormDefinition,
  FormDeliveryMode,
  FormFieldConfig,
  FormFieldType,
  FormSubmission,
} from '../../types/cms';
import {
  downloadSubmissionAttachmentApi,
  fetchSmtpStatusApi,
  sendSmtpTestEmailApi,
  SmtpStatusResponse,
} from '../../utils/apiClient';
import { formatBytes } from '../../utils/mediaOptimizer';
import { buildMailtoHref, createId } from '../../utils/mediaUtils';

export function FormsManager() {
  const { data, upsertForm, deleteForm, updateSubmissionStatus, deleteSubmission } = useCms();
  const [subTab, setSubTab] = useState<'builder' | 'inbox'>('builder');
  const [editingForm, setEditingForm] = useState<FormDefinition | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | FormSubmission['status']>('all');
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [smtpStatus, setSmtpStatus] = useState<SmtpStatusResponse | null>(null);
  const [testEmailTo, setTestEmailTo] = useState('info@coffeeoclocknepal.com');
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetchSmtpStatusApi().then((res) => {
      if (!active || !res) return;
      setSmtpStatus(res);
      if (res.user) setTestEmailTo(res.user);
    });
    return () => {
      active = false;
    };
  }, []);

  const unreadCount = data.submissions.filter((s) => s.status === 'new').length;
  const nonSmtpCount = data.forms.filter((f) => f.deliveryMode !== 'smtp').length;

  const handleSwitchAllToSmtp = () => {
    for (const f of data.forms) {
      if (f.deliveryMode !== 'smtp') {
        upsertForm({ ...f, deliveryMode: 'smtp' });
      }
    }
    setTestResult({
      ok: true,
      text: 'All forms are now configured to send via SMTP (mail.coffeeoclocknepal.com:465 SSL).',
    });
  };

  const handleSendTestEmail = async () => {
    setTestSending(true);
    setTestResult(null);
    const res = await sendSmtpTestEmailApi(testEmailTo.trim() || undefined);
    setTestSending(false);
    setTestResult({
      ok: res.ok,
      text: res.ok
        ? res.message || `Test email sent to ${testEmailTo}.`
        : res.error || 'Could not send test email.',
    });
  };

  const filteredSubmissions = useMemo(() => {
    return data.submissions.filter((s) =>
      statusFilter === 'all' ? true : s.status === statusFilter
    );
  }, [data.submissions, statusFilter]);

  const handleNewForm = () => {
    setEditingForm({
      id: createId('form'),
      name: 'New Custom Form',
      heading: 'Custom Inquiry Form',
      description: 'Submissions route directly to the target email address configured below.',
      targetEmail: data.settings.primaryEmail,
      ccEmail: '',
      subjectPrefix: '[Coffee O’Clock]',
      submitLabel: 'Submit Form',
      successMessage: 'Thank you. Your inquiry has been sent to our team.',
      deliveryMode: 'smtp',
      webhookUrl: '',
      active: true,
      fields: [
        {
          id: createId('fld'),
          name: 'fullName',
          label: 'Full Name',
          type: 'text',
          required: true,
          placeholder: 'Your name',
        },
        {
          id: createId('fld'),
          name: 'email',
          label: 'Email Address',
          type: 'email',
          required: true,
          placeholder: 'you@example.com',
        },
        {
          id: createId('fld'),
          name: 'message',
          label: 'Message',
          type: 'textarea',
          required: true,
          placeholder: 'Write your message...',
        },
      ],
    });
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingForm) return;
    upsertForm(editingForm);
    setEditingForm(null);
  };

  const handleAddField = () => {
    if (!editingForm) return;
    const idx = editingForm.fields.length + 1;
    const newField: FormFieldConfig = {
      id: createId('fld'),
      name: `field${idx}`,
      label: `Field ${idx}`,
      type: 'text',
      required: false,
      placeholder: '',
    };
    setEditingForm({ ...editingForm, fields: [...editingForm.fields, newField] });
  };

  const handleUpdateField = (id: string, patch: Partial<FormFieldConfig>) => {
    if (!editingForm) return;
    setEditingForm({
      ...editingForm,
      fields: editingForm.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  };

  const handleRemoveField = (id: string) => {
    if (!editingForm) return;
    setEditingForm({
      ...editingForm,
      fields: editingForm.fields.filter((f) => f.id !== id),
    });
  };

  const handleExportCsv = () => {
    const headers = ['Submitted At', 'Form', 'Target Email', 'Status', 'Payload'];
    const rows = data.submissions.map((sub) => [
      sub.submittedAt,
      sub.formName,
      sub.targetEmail,
      sub.status,
      Object.entries(sub.payload)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | '),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coffee-oclock-inquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">Forms &amp; Email Routing</h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Build custom inquiry forms, set the exact destination email for each form, and review incoming submissions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setSubTab('builder');
                setEditingForm(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                subTab === 'builder' ? 'bg-white text-[#171412] shadow-xs' : 'text-[#5C554E]'
              }`}
            >
              Form Builder ({data.forms.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('inbox')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                subTab === 'inbox' ? 'bg-white text-[#171412] shadow-xs' : 'text-[#5C554E]'
              }`}
            >
              Submissions Inbox ({unreadCount} new)
            </button>
          </div>

          {subTab === 'builder' && !editingForm && (
            <button
              type="button"
              onClick={handleNewForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#8C5327] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Form</span>
            </button>
          )}

          {subTab === 'inbox' && data.submissions.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] bg-white rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* SMTP Mail Server Configuration & Diagnostics */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#07503F]" />
            <div>
              <h3 className="text-sm font-semibold text-[#171412]">
                SMTP Mail Server (All Website Forms)
              </h3>
              <p className="text-[11px] text-[#6B635B]">
                Server-side email dispatch with automatic attachment delivery via SSL/TLS.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {nonSmtpCount > 0 && (
              <button
                type="button"
                onClick={handleSwitchAllToSmtp}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#07503F] hover:opacity-90 rounded-md cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Switch All Forms to SMTP ({nonSmtpCount})</span>
              </button>
            )}
            <span
              className={`text-[11px] font-mono px-2.5 py-1 rounded ${
                smtpStatus?.configured
                  ? 'bg-[#E6EEE5] text-[#07503F]'
                  : 'bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              {smtpStatus?.configured
                ? 'SMTP Ready'
                : 'Set SMTP_PASS in server .env'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Username / From</div>
            <div className="font-mono font-semibold text-[#171412] mt-1 break-all">
              {smtpStatus?.user || 'info@coffeeoclocknepal.com'}
            </div>
          </div>
          <div className="p-3 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Outgoing Server (SMTP)</div>
            <div className="font-mono font-semibold text-[#171412] mt-1">
              {smtpStatus?.host || 'mail.coffeeoclocknepal.com'} : {smtpStatus?.port || 465} (SSL)
            </div>
          </div>
          <div className="p-3 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Incoming Reference</div>
            <div className="font-mono font-semibold text-[#171412] mt-1">
              IMAP {smtpStatus?.imapPort || 993} · POP3 {smtpStatus?.pop3Port || 995}
            </div>
          </div>
          <div className="p-3 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Email Password</div>
            <div className="font-mono font-semibold text-[#07503F] mt-1">
              {smtpStatus?.configured
                ? 'Loaded from SMTP_PASS'
                : 'Missing SMTP_PASS env'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="email"
            value={testEmailTo}
            onChange={(e) => setTestEmailTo(e.target.value)}
            placeholder="info@coffeeoclocknepal.com"
            className="w-64 px-3 py-1.5 text-xs font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#07503F]"
          />
          <button
            type="button"
            disabled={testSending}
            onClick={handleSendTestEmail}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] disabled:opacity-60 rounded-md cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testSending ? 'Sending Test...' : 'Send SMTP Test Email'}</span>
          </button>
          <span className="text-[11px] text-[#6B635B]">
            Password is stored securely in server <span className="font-mono">.env</span> (<span className="font-mono">SMTP_PASS</span>), never in browser code.
          </span>
        </div>

        {testResult && (
          <p
            className={`text-xs px-3 py-2 rounded-md border ${
              testResult.ok
                ? 'bg-[#E6EEE5]/70 text-[#07503F] border-[#07503F]/20'
                : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
            }`}
          >
            {testResult.text}
          </p>
        )}
      </div>

      {subTab === 'builder' ? (
        editingForm ? (
          <form
            onSubmit={handleSaveForm}
            className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#EFECE6]">
              <h3 className="text-sm font-semibold text-[#171412]">
                {data.forms.some((f) => f.id === editingForm.id) ? 'Edit Form & Email Redirect' : 'Create New Form'}
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171412] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingForm.active}
                  onChange={(e) => setEditingForm({ ...editingForm, active: e.target.checked })}
                  className="accent-[#8C5327]"
                />
                <span>Active on website</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Tab / Form Name</label>
                <input
                  type="text"
                  required
                  value={editingForm.name}
                  onChange={(e) => setEditingForm({ ...editingForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#8C5327]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Redirect Destination Email
                </label>
                <input
                  type="email"
                  required
                  value={editingForm.targetEmail}
                  onChange={(e) => setEditingForm({ ...editingForm, targetEmail: e.target.value })}
                  placeholder="department@coffeeoclocknepal.com"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#8C5327]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  CC Email (optional)
                </label>
                <input
                  type="email"
                  value={editingForm.ccEmail || ''}
                  onChange={(e) => setEditingForm({ ...editingForm, ccEmail: e.target.value })}
                  placeholder="info@coffeeoclocknepal.com"
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#8C5327]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Email Delivery Method
                </label>
                <select
                  value={editingForm.deliveryMode}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      deliveryMode: e.target.value as FormDeliveryMode,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                >
                  <option value="smtp">SMTP Mail Server (mail.coffeeoclocknepal.com:465 SSL)</option>
                  <option value="mailto">Direct Email Client Redirect (mailto:)</option>
                  <option value="formsubmit">FormSubmit.co Direct Email Relay</option>
                  <option value="webhook">Custom Webhook POST (Zapier / Make / API)</option>
                </select>
              </div>

              {editingForm.deliveryMode === 'webhook' && (
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#2A2521] mb-1">Webhook Endpoint URL</label>
                  <input
                    type="url"
                    required
                    value={editingForm.webhookUrl || ''}
                    onChange={(e) => setEditingForm({ ...editingForm, webhookUrl: e.target.value })}
                    placeholder="https://hooks.zapier.com/..."
                    className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#8C5327]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Form Heading</label>
                <input
                  type="text"
                  required
                  value={editingForm.heading}
                  onChange={(e) => setEditingForm({ ...editingForm, heading: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#8C5327]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Submit Button Label</label>
                <input
                  type="text"
                  required
                  value={editingForm.submitLabel}
                  onChange={(e) => setEditingForm({ ...editingForm, submitLabel: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#8C5327]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Form Description</label>
                <textarea
                  rows={2}
                  value={editingForm.description}
                  onChange={(e) => setEditingForm({ ...editingForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#8C5327]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Post-Submit Confirmation Copy</label>
                <input
                  type="text"
                  value={editingForm.successMessage}
                  onChange={(e) => setEditingForm({ ...editingForm, successMessage: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#8C5327]"
                />
              </div>
            </div>

            {/* Dynamic Form Fields Editor */}
            <div className="pt-5 border-t border-[#EFECE6] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#171412]">
                  Form Fields ({editingForm.fields.length})
                </h4>
                <button
                  type="button"
                  onClick={handleAddField}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Field</span>
                </button>
              </div>

              <div className="divide-y divide-[#EFECE6] border border-[#E6E2DA] rounded-md">
                {editingForm.fields.map((field) => (
                  <div key={field.id} className="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-[#FAFAF8]">
                    <div className="md:col-span-3">
                      <label className="block text-[11px] text-[#6B635B] mb-0.5">Label</label>
                      <input
                        type="text"
                        required
                        value={field.label}
                        onChange={(e) => handleUpdateField(field.id, { label: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] text-[#6B635B] mb-0.5">Field Key</label>
                      <input
                        type="text"
                        required
                        value={field.name}
                        onChange={(e) => handleUpdateField(field.id, { name: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#DCD6CC] rounded"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] text-[#6B635B] mb-0.5">Type</label>
                      <select
                        value={field.type}
                        onChange={(e) =>
                          handleUpdateField(field.id, { type: e.target.value as FormFieldType })
                        }
                        className="w-full px-2 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                      >
                        <option value="text">Text</option>
                        <option value="email">Email</option>
                        <option value="tel">Phone</option>
                        <option value="select">Dropdown</option>
                        <option value="date">Date</option>
                        <option value="textarea">Long Text</option>
                        <option value="file">File Attachment</option>
                      </select>
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-[11px] text-[#6B635B] mb-0.5">
                        {field.type === 'select'
                          ? 'Options (comma-separated)'
                          : field.type === 'file'
                          ? 'Attachment Prompt (PDF/Image/Doc, max 10 MB)'
                          : 'Placeholder'}
                      </label>
                      {field.type === 'select' ? (
                        <input
                          type="text"
                          value={(field.options || []).join(', ')}
                          onChange={(e) =>
                            handleUpdateField(field.id, {
                              options: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="Option A, Option B"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                        />
                      ) : (
                        <input
                          type="text"
                          value={field.placeholder}
                          onChange={(e) => handleUpdateField(field.id, { placeholder: e.target.value })}
                          placeholder={
                            field.type === 'file' ? 'Upload payment receipt, ID, or PDF...' : ''
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                        />
                      )}
                    </div>
                    <div className="md:col-span-2 flex items-center justify-end gap-3 pt-4">
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#2A2521] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) => handleUpdateField(field.id, { required: e.target.checked })}
                          className="accent-[#8C5327]"
                        />
                        <span>Req.</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveField(field.id)}
                        aria-label="Remove field"
                        className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#EFECE6]">
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                className="px-4 py-2 text-xs font-medium text-[#5C554E] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#8C5327] rounded-md cursor-pointer"
              >
                Save Form
              </button>
            </div>
          </form>
        ) : (
          <div className="bg-white border border-[#E6E2DA] rounded-lg divide-y divide-[#EFECE6]">
            {data.forms.map((form) => (
              <div
                key={form.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FAFAF8] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B635B]">
                    <span className={form.active ? 'text-[#1F3A2E] font-medium' : 'text-[#9B9186]'}>
                      {form.active ? 'Active' : 'Inactive'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{form.fields.length} fields</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">
                      {form.deliveryMode === 'smtp'
                        ? 'SMTP (mail.coffeeoclocknepal.com:465)'
                        : form.deliveryMode === 'mailto'
                        ? 'Direct Email Redirect'
                        : form.deliveryMode === 'formsubmit'
                        ? 'FormSubmit Relay'
                        : 'Webhook POST'}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#171412] mt-1">{form.name}</h3>
                  <p className="text-xs text-[#5C554E] mt-0.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#8C5327]" />
                    <span>Routes to </span>
                    <span className="font-mono text-[#171412]">{form.targetEmail}</span>
                    {form.ccEmail && <span className="font-mono text-[#6B635B]">(CC: {form.ccEmail})</span>}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => upsertForm({ ...form, active: !form.active })}
                    className="px-3 py-1.5 text-xs font-medium text-[#5C554E] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer"
                  >
                    {form.active ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingForm(form)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer"
                  >
                    Configure
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteForm(form.id)}
                    aria-label="Delete form"
                    className="p-1.5 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Submissions Inbox */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg w-fit">
            {(['all', 'new', 'read', 'replied', 'archived'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white text-[#171412] shadow-xs'
                    : 'text-[#5C554E] hover:text-[#171412]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="bg-white border border-[#E6E2DA] rounded-lg p-12 text-center">
              <p className="text-sm text-[#5C554E]">No form submissions in this view yet.</p>
            </div>
          ) : (
            <div className="bg-white border border-[#E6E2DA] rounded-lg divide-y divide-[#EFECE6]">
              {filteredSubmissions.map((sub) => {
                const senderEmail = sub.payload.email || '';
                const replyHref = senderEmail
                  ? `mailto:${encodeURIComponent(senderEmail)}?subject=${encodeURIComponent(
                      `Re: ${sub.formName} — Coffee O'Clock Nepal`
                    )}`
                  : buildMailtoHref(
                      {
                        name: sub.formName,
                        targetEmail: sub.targetEmail,
                        subjectPrefix: '[Forward]',
                      },
                      sub.payload
                    );

                return (
                  <div key={sub.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[#171412]">{sub.formName}</span>
                        <span aria-hidden="true" className="text-[#9B9186]">·</span>
                        <span className="font-mono text-[#5C554E]">{sub.targetEmail}</span>
                        <span aria-hidden="true" className="text-[#9B9186]">·</span>
                        <span className="font-mono tabular-nums text-[#6B635B]">
                          {new Date(sub.submittedAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Submission status"
                          value={sub.status}
                          onChange={(e) =>
                            updateSubmissionStatus(
                              sub.id,
                              e.target.value as FormSubmission['status']
                            )
                          }
                          className="px-2.5 py-1 text-xs border border-[#DCD6CC] rounded bg-[#FAFAF8] text-[#171412]"
                        >
                          <option value="new">New</option>
                          <option value="read">Read</option>
                          <option value="replied">Replied</option>
                          <option value="archived">Archived</option>
                        </select>

                        <a
                          href={replyHref}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#8C5327] hover:text-[#8C5327] rounded"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{senderEmail ? 'Reply' : 'Email'}</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => deleteSubmission(sub.id)}
                          aria-label="Delete submission"
                          className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs bg-[#FAFAF8] border border-[#EFECE6] rounded-md p-3.5">
                      {Object.entries(sub.payload).map(([key, val]) => (
                        <div key={key} className="sm:last:col-span-2">
                          <span className="text-[#6B635B] capitalize">{key}: </span>
                          <span className="text-[#171412]">{val || '—'}</span>
                        </div>
                      ))}
                    </div>

                    {sub.attachments && sub.attachments.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {sub.attachments.map((att) => (
                          <button
                            key={att.id}
                            type="button"
                            disabled={downloadingId === att.id}
                            onClick={async () => {
                              setDownloadError(null);
                              setDownloadingId(att.id);
                              const res = await downloadSubmissionAttachmentApi(
                                att.url,
                                att.fileName
                              );
                              setDownloadingId(null);
                              if (!res.ok) {
                                setDownloadError(res.error || 'Could not download attachment.');
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#07503F] bg-[#E6EEE5]/70 hover:bg-[#E6EEE5] border border-[#07503F]/20 rounded-md cursor-pointer disabled:opacity-60"
                          >
                            <Paperclip className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[220px]">{att.fileName}</span>
                            <span className="font-mono text-[10px] opacity-75">
                              ({formatBytes(att.sizeBytes)})
                            </span>
                            <Download className="w-3 h-3 shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}

                    <p className="text-[11px] text-[#6B635B]">{sub.deliveryNote}</p>
                  </div>
                );
              })}
            </div>
          )}

          {downloadError && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-md">
              {downloadError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
