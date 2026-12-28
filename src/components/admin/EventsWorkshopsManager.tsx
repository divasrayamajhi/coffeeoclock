import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ClipboardList,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import {
  EventPageSection,
  EventSectionType,
  FormDefinition,
  FormDeliveryMode,
  FormFieldConfig,
  FormFieldType,
  WorkshopEvent,
} from '../../types/cms';
import { createId, formatNpr } from '../../utils/mediaUtils';
import { optimizeImageFile, optimizePdfFile } from '../../utils/mediaOptimizer';
import { MediaRenderer } from '../MediaRenderer';

interface EventsWorkshopsManagerProps {
  onPreviewEvent: (slug: string) => void;
}

const SECTION_LABELS: Record<EventSectionType, string> = {
  'text-media': 'Text & Photo/Video Spread',
  'editorial-prose': 'Editorial Overview',
  highlights: 'Agenda / Highlights List',
  'pdf-document': 'PDF File Downloads & Viewer',
  gallery: 'Photo / Video Gallery',
  'form-embed': 'Registration Form',
};

export function EventsWorkshopsManager({ onPreviewEvent }: EventsWorkshopsManagerProps) {
  const { data, upsertEvent, deleteEvent, setEvents } = useCms();
  const [editing, setEditing] = useState<WorkshopEvent | null>(null);
  const [uploadNote, setUploadNote] = useState('');

  const sortedEvents = [...data.events].sort((a, b) => a.order - b.order);

  const createDefaultEventForm = (
    eventTitle: string,
    targetEmail: string,
    includeAttachment = true
  ): FormDefinition => ({
    id: createId('evform'),
    name: `${eventTitle || 'Event'} Registration`,
    heading: `Register for ${eventTitle || 'This Event'}`,
    description:
      'Complete the online registration form below to reserve your seat. You can also attach payment receipts, IDs, or supporting documents.',
    targetEmail: targetEmail || 'events@coffeeoclocknepal.com',
    ccEmail: '',
    subjectPrefix: '[Event Registration]',
    submitLabel: 'Complete Registration',
    successMessage: 'Thank you! Your registration has been received by our events team.',
    deliveryMode: 'mailto',
    webhookUrl: '',
    active: true,
    fields: [
      {
        id: createId('fld'),
        name: 'fullName',
        label: 'Full Name',
        type: 'text',
        required: true,
        placeholder: 'Your full name',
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
        name: 'phone',
        label: 'Phone / WhatsApp',
        type: 'tel',
        required: true,
        placeholder: '+977 98XXXXXXXX',
      },
      {
        id: createId('fld'),
        name: 'seats',
        label: 'Number of Seats',
        type: 'select',
        required: true,
        placeholder: 'Select seats',
        options: ['1 Seat', '2 Seats', '3 Seats', '4+ Group Booking'],
      },
      ...(includeAttachment
        ? [
            {
              id: createId('fld'),
              name: 'attachment',
              label: 'Attachment (Payment Slip / ID / Document)',
              type: 'file' as FormFieldType,
              required: false,
              placeholder: 'Upload payment receipt, ID, or supporting document',
              accept: '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx',
              maxSizeMb: 10,
            },
          ]
        : []),
      {
        id: createId('fld'),
        name: 'notes',
        label: 'Notes or Questions',
        type: 'textarea',
        required: false,
        placeholder: 'Any dietary notes, experience level, or questions...',
      },
    ],
  });

  const handleNewEvent = () => {
    setUploadNote('');
    const defaultCover =
      data.media.find((m) => m.category === 'events' && m.type === 'photo')?.url ||
      data.media.find((m) => m.type === 'photo')?.url ||
      '';
    const initialTitle = 'New Coffee & Craft Workshop';
    const defaultEmail =
      data.forms.find((f) => f.id === 'form-events')?.targetEmail || data.settings.primaryEmail;

    setEditing({
      id: createId('evt'),
      slug: 'new-coffee-workshop',
      title: initialTitle,
      categoryLabel: 'Weekend Workshop',
      dateLabel: 'Saturday · 10:00 AM – 1:00 PM',
      locationLabel: 'Coffee O’Clock Studio, Kshetrapur-2',
      priceNpr: 1500,
      seatsLabel: '10 Seats Available',
      summary: 'A tactile hands-on craft session hosted at our Bharatpur roastery studio.',
      coverImageUrl: defaultCover,
      heroMediaType: 'image',
      published: true,
      featured: false,
      order: sortedEvents.length + 1,
      sections: [
        {
          id: createId('evsec'),
          type: 'text-media',
          eyebrow: 'About This Workshop',
          heading: 'Hands-on session overview',
          body: 'Describe what participants will learn, taste, and take home.',
          mediaType: 'image',
          mediaUrl: defaultCover,
          alignment: 'right',
        },
        {
          id: createId('evsec'),
          type: 'pdf-document',
          eyebrow: 'Workshop Handout',
          heading: 'Downloadable Syllabus & Guide (PDF)',
          body: 'Upload your PDF brochure, schedule, or recipe sheet below.',
          pdfDocuments: [],
        },
        {
          id: createId('evsec'),
          type: 'gallery',
          eyebrow: 'Visual Preview',
          heading: 'Workshop Gallery',
          galleryItems: defaultCover
            ? [{ id: createId('gal'), url: defaultCover, caption: 'Inside our Bharatpur workshop studio.' }]
            : [],
        },
        {
          id: createId('evsec'),
          type: 'form-embed',
          eyebrow: 'Online Registration',
          heading: 'Register Online & Upload Documents',
          customForm: createDefaultEventForm(initialTitle, defaultEmail, true),
        },
      ],
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    upsertEvent({
      ...editing,
      priceNpr: Math.max(0, Number(editing.priceNpr) || 0),
    });
    setEditing(null);
    setUploadNote('');
  };

  const handleMoveEvent = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= sortedEvents.length) return;
    const copy = [...sortedEvents];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    setEvents(copy);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadNote('Compressing cover photo...');
    try {
      const res = await optimizeImageFile(file, 'card');
      setEditing({ ...editing, coverImageUrl: res.url });
      setUploadNote(`Cover photo: ${res.summary}`);
    } catch {
      setUploadNote('Could not optimize cover image.');
    }
    e.target.value = '';
  };

  const handleAddSection = (type: EventSectionType) => {
    if (!editing) return;
    const defaultImg = editing.coverImageUrl || data.media.find((m) => m.type === 'photo')?.url || '';
    const section: EventPageSection = {
      id: createId('evsec'),
      type,
      eyebrow:
        type === 'pdf-document'
          ? 'Documents & Syllabus'
          : type === 'gallery'
          ? 'Photo Gallery'
          : type === 'form-embed'
          ? 'Registration'
          : type === 'highlights'
          ? 'Session Schedule'
          : 'Workshop Section',
      heading:
        type === 'pdf-document'
          ? 'Workshop Materials (PDF)'
          : type === 'gallery'
          ? 'Event Photo Gallery'
          : type === 'form-embed'
          ? 'Register for This Event'
          : type === 'highlights'
          ? 'Agenda & Highlights'
          : 'Section Heading',
      body:
        type === 'text-media' || type === 'editorial-prose' || type === 'pdf-document'
          ? 'Add helpful context for participants.'
          : undefined,
      mediaType: type === 'text-media' ? 'image' : undefined,
      mediaUrl: type === 'text-media' ? defaultImg : undefined,
      alignment: type === 'text-media' ? 'right' : undefined,
      highlights:
        type === 'highlights'
          ? [{ id: createId('hl'), label: 'Session Part 1', detail: 'Describe this part of the schedule.' }]
          : undefined,
      pdfDocuments: type === 'pdf-document' ? [] : undefined,
      galleryItems:
        type === 'gallery'
          ? defaultImg
            ? [{ id: createId('gal'), url: defaultImg, caption: 'Workshop highlight photo' }]
            : []
          : undefined,
      formId:
        type === 'form-embed'
          ? data.forms.find((f) => f.id === 'form-events')?.id || data.forms[0]?.id
          : undefined,
      customForm:
        type === 'form-embed'
          ? createDefaultEventForm(
              editing.title,
              data.forms.find((f) => f.id === 'form-events')?.targetEmail ||
                data.settings.primaryEmail,
              true
            )
          : undefined,
    };
    setEditing({ ...editing, sections: [...editing.sections, section] });
  };

  const updateSection = (id: string, patch: Partial<EventPageSection>) => {
    if (!editing) return;
    setEditing({
      ...editing,
      sections: editing.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    if (!editing) return;
    const next = index + dir;
    if (next < 0 || next >= editing.sections.length) return;
    const copy = [...editing.sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    setEditing({ ...editing, sections: copy });
  };

  const removeSection = (id: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      sections: editing.sections.filter((s) => s.id !== id),
    });
  };

  const handleUploadPdf = async (
    e: React.ChangeEvent<HTMLInputElement>,
    sectionId: string
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadNote(`Saving PDF "${file.name}"...`);
    try {
      const res = await optimizePdfFile(file);
      const target = editing.sections.find((s) => s.id === sectionId);
      const currentDocs = target?.pdfDocuments || [];
      updateSection(sectionId, {
        pdfDocuments: [
          ...currentDocs,
          {
            id: createId('pdf'),
            title: file.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' '),
            description: 'Uploaded workshop PDF document.',
            fileName: file.name,
            fileUrl: res.url,
            fileSizeLabel: `${res.sizeLabel} · PDF`,
          },
        ],
      });
      setUploadNote(`PDF "${file.name}": ${res.summary}`);
    } catch {
      setUploadNote('Could not save uploaded PDF file.');
    }
    e.target.value = '';
  };

  const handleUploadGalleryImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    sectionId: string
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadNote('Compressing gallery photo...');
    try {
      const res = await optimizeImageFile(file, 'card');
      const target = editing.sections.find((s) => s.id === sectionId);
      const current = target?.galleryItems || [];
      updateSection(sectionId, {
        galleryItems: [
          ...current,
          {
            id: createId('gal'),
            url: res.url,
            caption: file.name.replace(/\.[^.]+$/, ''),
          },
        ],
      });
      setUploadNote(`Gallery photo: ${res.summary}`);
    } catch {
      setUploadNote('Could not optimize gallery photo.');
    }
    e.target.value = '';
  };

  const getPrimaryFormSection = (ev: WorkshopEvent): EventPageSection | undefined =>
    ev.sections.find((s) => s.type === 'form-embed');

  const updateInlineForm = (sectionId: string, updater: (form: FormDefinition) => FormDefinition) => {
    if (!editing) return;
    const sec = editing.sections.find((s) => s.id === sectionId);
    if (!sec) return;
    const defaultEmail =
      data.forms.find((f) => f.id === 'form-events')?.targetEmail || data.settings.primaryEmail;
    const baseForm =
      sec.customForm || createDefaultEventForm(editing.title, defaultEmail, true);
    updateSection(sectionId, { customForm: updater(baseForm), formId: undefined });
  };

  const toggleEventRegistrationForm = (enabled: boolean) => {
    if (!editing) return;
    const existing = getPrimaryFormSection(editing);
    if (enabled) {
      if (existing) {
        if (existing.customForm) {
          updateInlineForm(existing.id, (f) => ({ ...f, active: true }));
        }
        return;
      }
      const defaultEmail =
        data.forms.find((f) => f.id === 'form-events')?.targetEmail || data.settings.primaryEmail;
      const newSection: EventPageSection = {
        id: createId('evsec'),
        type: 'form-embed',
        eyebrow: 'Online Registration',
        heading: `Register for ${editing.title || 'This Event'}`,
        customForm: createDefaultEventForm(editing.title, defaultEmail, true),
      };
      setEditing({ ...editing, sections: [...editing.sections, newSection] });
    } else if (existing) {
      setEditing({
        ...editing,
        sections: editing.sections.filter((s) => s.type !== 'form-embed'),
      });
    }
  };

  const renderInlineFormEditor = (section: EventPageSection) => {
    if (!editing) return null;
    const isCustom = Boolean(section.customForm);
    const defaultEmail =
      data.forms.find((f) => f.id === 'form-events')?.targetEmail || data.settings.primaryEmail;
    const cf = section.customForm;
    const attachmentField = cf?.fields.find((f) => f.type === 'file');

    return (
      <div className="md:col-span-2 space-y-4 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6E2DA]">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE6] rounded-md">
            <button
              type="button"
              onClick={() => {
                if (!section.customForm) {
                  updateSection(section.id, {
                    customForm: createDefaultEventForm(editing.title, defaultEmail, true),
                    formId: undefined,
                  });
                }
              }}
              className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                isCustom ? 'bg-white text-[#171412] shadow-xs' : 'text-[#5C554E]'
              }`}
            >
              Event-Specific Online Form
            </button>
            <button
              type="button"
              onClick={() => {
                updateSection(section.id, {
                  customForm: undefined,
                  formId:
                    section.formId ||
                    data.forms.find((f) => f.id === 'form-events')?.id ||
                    data.forms[0]?.id,
                });
              }}
              className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                !isCustom ? 'bg-white text-[#171412] shadow-xs' : 'text-[#5C554E]'
              }`}
            >
              Shared CMS Form
            </button>
          </div>

          {isCustom && cf && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#07503F] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(attachmentField)}
                onChange={(e) => {
                  const wantAttachment = e.target.checked;
                  updateInlineForm(section.id, (form) => {
                    const hasFile = form.fields.some((f) => f.type === 'file');
                    if (wantAttachment && !hasFile) {
                      return {
                        ...form,
                        fields: [
                          ...form.fields,
                          {
                            id: createId('fld'),
                            name: 'attachment',
                            label: 'Attachment (Payment Slip / ID / Document)',
                            type: 'file',
                            required: false,
                            placeholder: 'Upload payment receipt, ID, or supporting document',
                            accept: '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx',
                            maxSizeMb: 10,
                          },
                        ],
                      };
                    }
                    if (!wantAttachment && hasFile) {
                      return {
                        ...form,
                        fields: form.fields.filter((f) => f.type !== 'file'),
                      };
                    }
                    return form;
                  });
                }}
                className="accent-[#07503F]"
              />
              <Paperclip className="w-3.5 h-3.5" />
              <span>Allow File Attachment Upload</span>
            </label>
          )}
        </div>

        {!isCustom ? (
          <div>
            <label className="block text-[11px] text-[#6B635B] mb-0.5">
              Select Shared Form from Forms &amp; Inbox
            </label>
            <select
              value={section.formId || ''}
              onChange={(e) => updateSection(section.id, { formId: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
            >
              {data.forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} → {f.targetEmail}
                </option>
              ))}
            </select>
          </div>
        ) : (
          cf && (
            <div className="space-y-4 bg-white border border-[#E6E2DA] rounded-md p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#6B635B] mb-0.5">
                    Destination Email
                  </label>
                  <input
                    type="email"
                    required
                    value={cf.targetEmail}
                    onChange={(e) =>
                      updateInlineForm(section.id, (f) => ({ ...f, targetEmail: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#DCD6CC] rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6B635B] mb-0.5">
                    Delivery Method
                  </label>
                  <select
                    value={cf.deliveryMode}
                    onChange={(e) =>
                      updateInlineForm(section.id, (f) => ({
                        ...f,
                        deliveryMode: e.target.value as FormDeliveryMode,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-[#DCD6CC] rounded"
                  >
                    <option value="mailto">Admin Inbox + Email Client</option>
                    <option value="formsubmit">Admin Inbox + FormSubmit Relay</option>
                    <option value="webhook">Admin Inbox + Webhook POST</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#6B635B] mb-0.5">
                    Submit Button Label
                  </label>
                  <input
                    type="text"
                    value={cf.submitLabel}
                    onChange={(e) =>
                      updateInlineForm(section.id, (f) => ({ ...f, submitLabel: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-[#DCD6CC] rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6B635B] mb-0.5">
                    Confirmation Message
                  </label>
                  <input
                    type="text"
                    value={cf.successMessage}
                    onChange={(e) =>
                      updateInlineForm(section.id, (f) => ({
                        ...f,
                        successMessage: e.target.value,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-[#DCD6CC] rounded"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-[#6B635B] mb-0.5">
                    Registration Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={cf.description}
                    onChange={(e) =>
                      updateInlineForm(section.id, (f) => ({ ...f, description: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-[#DCD6CC] rounded"
                  />
                </div>
              </div>

              {/* Fields Builder */}
              <div className="space-y-2 pt-2 border-t border-[#EFECE6]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#171412]">
                    Registration Fields ({cf.fields.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateInlineForm(section.id, (f) => ({
                          ...f,
                          fields: [
                            ...f.fields,
                            {
                              id: createId('fld'),
                              name: `field${f.fields.length + 1}`,
                              label: `Custom Field ${f.fields.length + 1}`,
                              type: 'text',
                              required: false,
                              placeholder: '',
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#DCD6CC] hover:border-[#171412] rounded cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Field</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateInlineForm(section.id, (f) => ({
                          ...f,
                          fields: [
                            ...f.fields,
                            {
                              id: createId('fld'),
                              name: `attachment${f.fields.filter((x) => x.type === 'file').length + 1}`,
                              label: 'Supporting File Attachment',
                              type: 'file',
                              required: false,
                              placeholder: 'Upload PDF, image, or Word document',
                              accept: '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx',
                              maxSizeMb: 10,
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#07503F] border border-[#07503F]/30 hover:border-[#07503F] rounded cursor-pointer"
                    >
                      <Paperclip className="w-3 h-3" />
                      <span>+ Attachment Field</span>
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[#EFECE6] border border-[#E6E2DA] rounded">
                  {cf.fields.map((field) => {
                    const updateField = (patch: Partial<FormFieldConfig>) =>
                      updateInlineForm(section.id, (f) => ({
                        ...f,
                        fields: f.fields.map((item) =>
                          item.id === field.id ? { ...item, ...patch } : item
                        ),
                      }));

                    return (
                      <div
                        key={field.id}
                        className="p-2.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#FAFAF8]"
                      >
                        <div className="md:col-span-3">
                          <label className="block text-[10px] text-[#6B635B]">Label</label>
                          <input
                            type="text"
                            required
                            value={field.label}
                            onChange={(e) => updateField({ label: e.target.value })}
                            className="w-full px-2 py-1 text-xs bg-white border border-[#DCD6CC] rounded"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[10px] text-[#6B635B]">Type</label>
                          <select
                            value={field.type}
                            onChange={(e) =>
                              updateField({ type: e.target.value as FormFieldType })
                            }
                            className="w-full px-2 py-1 text-xs bg-white border border-[#DCD6CC] rounded"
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
                        <div className="md:col-span-5">
                          <label className="block text-[10px] text-[#6B635B]">
                            {field.type === 'select'
                              ? 'Options (comma-separated)'
                              : field.type === 'file'
                              ? 'Upload Hint (PDF/Image/Doc · max 10 MB)'
                              : 'Placeholder'}
                          </label>
                          {field.type === 'select' ? (
                            <input
                              type="text"
                              value={(field.options || []).join(', ')}
                              onChange={(e) =>
                                updateField({
                                  options: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="w-full px-2 py-1 text-xs bg-white border border-[#DCD6CC] rounded"
                            />
                          ) : (
                            <input
                              type="text"
                              value={field.placeholder}
                              onChange={(e) => updateField({ placeholder: e.target.value })}
                              className="w-full px-2 py-1 text-xs bg-white border border-[#DCD6CC] rounded"
                            />
                          )}
                        </div>
                        <div className="md:col-span-2 flex items-center justify-end gap-2 pt-3">
                          <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={field.required}
                              onChange={(e) => updateField({ required: e.target.checked })}
                              className="accent-[#07503F]"
                            />
                            <span>Req.</span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              updateInlineForm(section.id, (f) => ({
                                ...f,
                                fields: f.fields.filter((item) => item.id !== field.id),
                              }))
                            }
                            aria-label="Remove field"
                            className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#6B635B]">
                  All registrations and uploaded attachments are saved securely inside{' '}
                  <strong>Forms &amp; Inbox</strong> (Admin-only download).
                </p>
              </div>
            </div>
          )
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">
            Events &amp; Workshops (Individual Cards &amp; Pages)
          </h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Each event appears as its own interactive card on /events-workshops and opens an individual detail page with PDF files, galleries, and embedded forms.
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={handleNewEvent}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event / Workshop</span>
          </button>
        )}
      </div>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFECE6]">
            <div>
              <h3 className="text-sm font-semibold text-[#171412]">
                {data.events.some((ev) => ev.id === editing.id)
                  ? `Edit Event: ${editing.title}`
                  : 'Create New Event / Workshop'}
              </h3>
              <p className="text-[11px] font-mono text-[#07503F] mt-0.5">
                Page URL: /events-workshops/{editing.slug}
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={editing.published}
                onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                className="accent-[#07503F]"
              />
              <span>Published</span>
            </label>
          </div>

          {/* Event Card & Header Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Event Title</label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Event URL Slug (e.g. friday-cupping)
              </label>
              <input
                type="text"
                required
                value={editing.slug}
                onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Category Label</label>
              <input
                type="text"
                value={editing.categoryLabel}
                onChange={(e) => setEditing({ ...editing, categoryLabel: e.target.value })}
                placeholder="Weekly Tasting, Saturday Workshop..."
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Date &amp; Time</label>
              <input
                type="text"
                required
                value={editing.dateLabel}
                onChange={(e) => setEditing({ ...editing, dateLabel: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Location</label>
              <input
                type="text"
                value={editing.locationLabel}
                onChange={(e) => setEditing({ ...editing, locationLabel: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Fee (NPR)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.priceNpr}
                  onChange={(e) => setEditing({ ...editing, priceNpr: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Capacity / Seats</label>
                <input
                  type="text"
                  value={editing.seatsLabel}
                  onChange={(e) => setEditing({ ...editing, seatsLabel: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Short Card Summary
              </label>
              <textarea
                rows={2}
                required
                value={editing.summary}
                onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Card Cover Photo URL or Upload
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={editing.coverImageUrl}
                  onChange={(e) => setEditing({ ...editing, coverImageUrl: e.target.value })}
                  className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DCD6CC] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Cover</span>
                  <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          {/* QUICK ONLINE REGISTRATION & ATTACHMENT SETUP */}
          {(() => {
            const formSection = getPrimaryFormSection(editing);
            const hasRegistration = Boolean(formSection);
            return (
              <div className="p-4 border border-[#07503F]/25 rounded-lg bg-[#E6EEE5]/35 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <ClipboardList className="w-4 h-4 text-[#07503F] mt-0.5 shrink-0" />
                    <div>
                      <h4 className="text-xs font-semibold text-[#171412]">
                        Online Registration Form &amp; Attachment Options
                      </h4>
                      <p className="text-[11px] text-[#5C554E] mt-0.5">
                        Adds a “Register Online” button on the event card and embeds the registration form with file attachments right on this event’s page.
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#07503F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasRegistration}
                      onChange={(e) => toggleEventRegistrationForm(e.target.checked)}
                      className="accent-[#07503F]"
                    />
                    <span>{hasRegistration ? 'Registration Enabled' : 'Enable Online Registration'}</span>
                  </label>
                </div>

                {formSection && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {renderInlineFormEditor(formSection)}
                  </div>
                )}
              </div>
            );
          })()}

          {/* MODULAR EVENT DETAIL PAGE SECTIONS */}
          <div className="pt-5 border-t border-[#EFECE6] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-semibold text-[#171412]">
                  Individual Event Page Sections ({editing.sections.length})
                </h4>
                <p className="text-[11px] text-[#6B635B]">
                  Compose rich sections inside this event’s page: Text &amp; Media, Agenda Highlights, PDF Documents, Photo Galleries, and Registration Forms.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(SECTION_LABELS) as EventSectionType[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleAddSection(st)}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#07503F] hover:text-[#07503F] rounded cursor-pointer"
                  >
                    + {SECTION_LABELS[st]}
                  </button>
                ))}
              </div>
            </div>

            {uploadNote && (
              <p className="text-xs font-medium text-[#07503F] bg-[#E6EEE5] px-3 py-2 rounded-md">
                {uploadNote}
              </p>
            )}

            <div className="space-y-4">
              {editing.sections.map((section, idx) => (
                <div
                  key={section.id}
                  className="p-4 border border-[#E6E2DA] rounded-md bg-[#FAFAF8] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E6E2DA]">
                    <div className="text-xs font-semibold text-[#171412]">
                      <span className="font-mono text-[#07503F] mr-2">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {SECTION_LABELS[section.type]}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, -1)}
                        className="p-1 text-[#5C554E] disabled:opacity-30 cursor-pointer"
                        aria-label="Move section up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === editing.sections.length - 1}
                        onClick={() => moveSection(idx, 1)}
                        className="p-1 text-[#5C554E] disabled:opacity-30 cursor-pointer"
                        aria-label="Move section down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSection(section.id)}
                        className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                        aria-label="Remove section"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#6B635B] mb-0.5">Eyebrow</label>
                      <input
                        type="text"
                        value={section.eyebrow || ''}
                        onChange={(e) => updateSection(section.id, { eyebrow: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6B635B] mb-0.5">Section Heading</label>
                      <input
                        type="text"
                        value={section.heading}
                        onChange={(e) => updateSection(section.id, { heading: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                      />
                    </div>

                    {(section.type === 'text-media' ||
                      section.type === 'editorial-prose' ||
                      section.type === 'pdf-document') && (
                      <div className="md:col-span-2">
                        <label className="block text-[11px] text-[#6B635B] mb-0.5">Body Copy</label>
                        <textarea
                          rows={2}
                          value={section.body || ''}
                          onChange={(e) => updateSection(section.id, { body: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                        />
                      </div>
                    )}

                    {/* TEXT-MEDIA CONTROLS */}
                    {section.type === 'text-media' && (
                      <>
                        <div>
                          <label className="block text-[11px] text-[#6B635B] mb-0.5">Alignment</label>
                          <select
                            value={section.alignment || 'right'}
                            onChange={(e) =>
                              updateSection(section.id, {
                                alignment: e.target.value as 'left' | 'right' | 'full',
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                          >
                            <option value="right">Media Right</option>
                            <option value="left">Media Left</option>
                            <option value="full">Full-Width Panoramic</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#6B635B] mb-0.5">Media URL</label>
                          <input
                            type="text"
                            value={section.mediaUrl || ''}
                            onChange={(e) => updateSection(section.id, { mediaUrl: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                          />
                        </div>
                      </>
                    )}

                    {/* HIGHLIGHTS / AGENDA CONTROLS */}
                    {section.type === 'highlights' && (
                      <div className="md:col-span-2 space-y-2">
                        {(section.highlights || []).map((hl) => (
                          <div key={hl.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={hl.label}
                              onChange={(e) =>
                                updateSection(section.id, {
                                  highlights: (section.highlights || []).map((item) =>
                                    item.id === hl.id ? { ...item, label: e.target.value } : item
                                  ),
                                })
                              }
                              placeholder="Time / Item title"
                              className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                            />
                            <input
                              type="text"
                              value={hl.detail}
                              onChange={(e) =>
                                updateSection(section.id, {
                                  highlights: (section.highlights || []).map((item) =>
                                    item.id === hl.id ? { ...item, detail: e.target.value } : item
                                  ),
                                })
                              }
                              placeholder="Details..."
                              className="sm:col-span-7 px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateSection(section.id, {
                                  highlights: (section.highlights || []).filter(
                                    (item) => item.id !== hl.id
                                  ),
                                })
                              }
                              className="sm:col-span-1 text-[#6B635B] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                              aria-label="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(section.id, {
                              highlights: [
                                ...(section.highlights || []),
                                { id: createId('hl'), label: 'New Step', detail: 'Add agenda detail...' },
                              ],
                            })
                          }
                          className="text-xs font-medium text-[#07503F] hover:underline cursor-pointer"
                        >
                          + Add Schedule / Highlight Row
                        </button>
                      </div>
                    )}

                    {/* PDF DOCUMENT CONTROLS */}
                    {section.type === 'pdf-document' && (
                      <div className="md:col-span-2 space-y-3 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#07503F] hover:bg-[#171412] rounded cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload PDF File (.pdf)</span>
                            <input
                              type="file"
                              accept="application/pdf,.pdf"
                              onChange={(e) => handleUploadPdf(e, section.id)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              updateSection(section.id, {
                                pdfDocuments: [
                                  ...(section.pdfDocuments || []),
                                  {
                                    id: createId('pdf'),
                                    title: 'Workshop PDF Brochure',
                                    description: 'External PDF document link.',
                                    fileName: 'workshop-guide.pdf',
                                    fileUrl: '',
                                    fileSizeLabel: 'PDF Link',
                                  },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#DCD6CC] bg-white rounded cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>+ Add PDF by URL</span>
                          </button>
                        </div>

                        {(section.pdfDocuments || []).map((doc) => (
                          <div
                            key={doc.id}
                            className="p-3 bg-white border border-[#DCD6CC] rounded space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-mono text-[#07503F]">
                                {doc.fileName} {doc.fileSizeLabel ? `(${doc.fileSizeLabel})` : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSection(section.id, {
                                    pdfDocuments: (section.pdfDocuments || []).filter(
                                      (d) => d.id !== doc.id
                                    ),
                                  })
                                }
                                className="text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                                aria-label="Remove PDF"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={doc.title}
                                onChange={(e) =>
                                  updateSection(section.id, {
                                    pdfDocuments: (section.pdfDocuments || []).map((d) =>
                                      d.id === doc.id ? { ...d, title: e.target.value } : d
                                    ),
                                  })
                                }
                                placeholder="PDF Title"
                                className="px-2.5 py-1.5 text-xs border border-[#DCD6CC] rounded"
                              />
                              <input
                                type="text"
                                value={doc.fileName}
                                onChange={(e) =>
                                  updateSection(section.id, {
                                    pdfDocuments: (section.pdfDocuments || []).map((d) =>
                                      d.id === doc.id ? { ...d, fileName: e.target.value } : d
                                    ),
                                  })
                                }
                                placeholder="filename.pdf"
                                className="px-2.5 py-1.5 text-xs font-mono border border-[#DCD6CC] rounded"
                              />
                              <input
                                type="text"
                                value={doc.description}
                                onChange={(e) =>
                                  updateSection(section.id, {
                                    pdfDocuments: (section.pdfDocuments || []).map((d) =>
                                      d.id === doc.id ? { ...d, description: e.target.value } : d
                                    ),
                                  })
                                }
                                placeholder="Short description of PDF contents"
                                className="sm:col-span-2 px-2.5 py-1.5 text-xs border border-[#DCD6CC] rounded"
                              />
                              {!doc.fileUrl.startsWith('data:application/pdf') &&
                                !doc.fileUrl.startsWith('idb://') && (
                                  <input
                                    type="text"
                                    value={doc.fileUrl}
                                    onChange={(e) =>
                                      updateSection(section.id, {
                                        pdfDocuments: (section.pdfDocuments || []).map((d) =>
                                          d.id === doc.id ? { ...d, fileUrl: e.target.value } : d
                                        ),
                                      })
                                    }
                                    placeholder="https://.../document.pdf"
                                    className="sm:col-span-2 px-2.5 py-1.5 text-xs font-mono border border-[#DCD6CC] rounded"
                                  />
                                )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* GALLERY CONTROLS */}
                    {section.type === 'gallery' && (
                      <div className="md:col-span-2 space-y-3 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded cursor-pointer">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Upload Gallery Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleUploadGalleryImage(e, section.id)}
                              className="hidden"
                            />
                          </label>
                          <select
                            value=""
                            onChange={(e) => {
                              const picked = data.media.find((m) => m.id === e.target.value);
                              if (!picked) return;
                              updateSection(section.id, {
                                galleryItems: [
                                  ...(section.galleryItems || []),
                                  {
                                    id: createId('gal'),
                                    url: picked.url,
                                    caption: picked.caption || picked.title,
                                    mediaType: picked.type === 'video' ? 'video' : 'image',
                                    posterUrl: picked.posterUrl,
                                  },
                                ],
                              });
                            }}
                            className="px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                          >
                            <option value="">+ Add from Media Library...</option>
                            {data.media.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.title} ({m.type})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {(section.galleryItems || []).map((item) => (
                            <div
                              key={item.id}
                              className="p-2.5 bg-white border border-[#DCD6CC] rounded flex items-center gap-3"
                            >
                              <div className="w-16 h-12 rounded overflow-hidden bg-[#131509] shrink-0">
                                <MediaRenderer
                                  src={item.mediaType === 'video' ? item.posterUrl || '' : item.url}
                                  alt={item.caption}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="flex-1 min-w-0 space-y-1">
                                <input
                                  type="text"
                                  value={item.caption}
                                  onChange={(e) =>
                                    updateSection(section.id, {
                                      galleryItems: (section.galleryItems || []).map((g) =>
                                        g.id === item.id ? { ...g, caption: e.target.value } : g
                                      ),
                                    })
                                  }
                                  placeholder="Photo caption..."
                                  className="w-full px-2 py-1 text-xs border border-[#E6E2DA] rounded"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSection(section.id, {
                                    galleryItems: (section.galleryItems || []).filter(
                                      (g) => g.id !== item.id
                                    ),
                                  })
                                }
                                className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                                aria-label="Remove gallery photo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* FORM EMBED CONTROLS */}
                    {section.type === 'form-embed' && renderInlineFormEditor(section)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 text-xs font-medium text-[#5C554E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
            >
              Save Event &amp; Page
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white border border-[#E6E2DA] rounded-lg divide-y divide-[#EFECE6]">
          {sortedEvents.map((ev, idx) => {
            const pdfCount = ev.sections.reduce(
              (acc, s) => acc + (s.pdfDocuments?.length || 0),
              0
            );
            const galleryCount = ev.sections.reduce(
              (acc, s) => acc + (s.galleryItems?.length || 0),
              0
            );
            const formSection = ev.sections.find((s) => s.type === 'form-embed');
            const hasForm = Boolean(formSection);
            const activeForm = formSection?.customForm
              ? formSection.customForm
              : data.forms.find((f) => f.id === formSection?.formId);
            const hasAttachments = Boolean(activeForm?.fields.some((f) => f.type === 'file'));

            return (
              <div
                key={ev.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#FAFAF8]"
              >
                <div className="w-full sm:w-32 aspect-[4/3] rounded overflow-hidden bg-[#131509] border border-[#E6E2DA] shrink-0">
                  <MediaRenderer
                    src={ev.coverImageUrl}
                    alt={ev.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B635B]">
                    <span className="font-medium text-[#07503F]">{ev.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatNpr(ev.priceNpr)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">/events-workshops/{ev.slug}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#171412] truncate mt-0.5">
                    {ev.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5C554E] mt-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {ev.dateLabel}
                    </span>
                    <span>
                      {ev.sections.length} sections · {pdfCount} PDF · {galleryCount} photos
                      {hasForm ? ' · Online Registration' : ''}
                      {hasAttachments ? ' (Attachments On)' : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveEvent(idx, -1)}
                    aria-label="Move up"
                    className="p-1.5 text-[#5C554E] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedEvents.length - 1}
                    onClick={() => handleMoveEvent(idx, 1)}
                    aria-label="Move down"
                    className="p-1.5 text-[#5C554E] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => upsertEvent({ ...ev, published: !ev.published })}
                    aria-label="Toggle published"
                    className="p-1.5 text-[#5C554E] hover:text-[#171412] cursor-pointer"
                  >
                    {ev.published ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onPreviewEvent(ev.slug)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#5C554E] hover:text-[#171412] border border-[#DCD6CC] rounded cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(ev)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded cursor-pointer"
                  >
                    Edit Page
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEvent(ev.id)}
                    aria-label="Delete event"
                    className="p-1.5 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
