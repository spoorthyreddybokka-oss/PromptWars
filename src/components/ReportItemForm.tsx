import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { ArrowLeft, Check, Loader2, Sparkles, Upload, X } from 'lucide-react';
import {
  CAMPUS_ZONES,
  ITEM_CATEGORIES,
  type ActiveView,
  type CatalogItem,
  type ItemCategory,
  type ItemType,
  type SpecimenKind,
  type UserProfile,
} from '../types';
import {
  analyzeItemPhoto,
  formatCampusDateTime,
  resizeImageToDataUrl,
} from '../services/aiService';
import { ItemMedia } from './ItemMedia';

interface ReportItemFormProps {
  mode: ItemType;
  currentUser: UserProfile | null;
  onSubmitItem: (newItem: Omit<CatalogItem, 'id' | 'accessionCode' | 'status'>) => Promise<void>;
  onNavigate: (view: ActiveView) => void;
}

function getDefaultLocalDateTime(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

function inferSpecimenKind(category: ItemCategory, title: string): SpecimenKind {
  const lower = title.toLowerCase();
  if (lower.includes('laptop') || lower.includes('macbook')) return 'laptop';
  if (lower.includes('headphone') || lower.includes('airpod') || lower.includes('earbud')) return 'headphones';
  if (lower.includes('glass') || lower.includes('eyewear')) return 'glasses';
  if (lower.includes('bottle') || lower.includes('flask') || lower.includes('tumbler')) return 'bottle';
  if (lower.includes('key') || lower.includes('fob') || lower.includes('id')) return 'keys';
  if (lower.includes('calc')) return 'calculator';
  if (category === 'Eyewear') return 'glasses';
  if (category === 'Drinkware') return 'bottle';
  if (category === 'Keys & IDs') return 'keys';
  if (category === 'Study Gear') return 'calculator';
  return 'generic';
}

export function ReportItemForm({
  mode,
  currentUser,
  onSubmitItem,
  onNavigate,
}: ReportItemFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [dateTime, setDateTime] = useState(getDefaultLocalDateTime);
  const [campusZone, setCampusZone] = useState<string>(
    currentUser?.campusZone || CAMPUS_ZONES[0]
  );
  const [locationDetail, setLocationDetail] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [distinctiveFeature, setDistinctiveFeature] = useState('');
  const [contactName, setContactName] = useState(currentUser?.fullName ?? '');
  const [contactInfo, setContactInfo] = useState(currentUser?.email ?? '');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalyzed, setAiAnalyzed] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLost = mode === 'lost';

  const processFile = async (file: File) => {
    setAiError(null);
    setFormError(null);
    if (!file.type.startsWith('image/')) {
      setAiError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    try {
      const resized = await resizeImageToDataUrl(file, 1024);
      setPhotoUrl(resized);
      setAiAnalyzed(false);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleAnalyzePhoto = async () => {
    if (!photoUrl) return;
    setIsAnalyzing(true);
    setAiError(null);
    try {
      const analysis = await analyzeItemPhoto(photoUrl, mode);
      setTitle(analysis.title);
      setDescription(analysis.description);
      setCategory(analysis.category);
      setTagsInput(analysis.tags.join(', '));
      setDistinctiveFeature(analysis.distinctiveFeatures);
      setAiAnalyzed(true);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Photo analysis failed. You can enter details manually.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedSpot = locationDetail.trim();
    const fullLocation = trimmedSpot ? `${campusZone}, ${trimmedSpot}` : campusZone;

    if (!trimmedTitle) {
      setFormError('Please enter a concise title describing the item.');
      return;
    }
    if (!trimmedDesc) {
      setFormError('Please provide a description including color, brand, or distinguishing details.');
      return;
    }
    if (!dateTime) {
      setFormError(`Please choose the date and time the item was ${isLost ? 'last seen' : 'found'}.`);
      return;
    }

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 6);

    setIsSubmitting(true);
    try {
      await onSubmitItem({
        type: mode,
        title: trimmedTitle,
        description: trimmedDesc,
        category,
        location: fullLocation,
        campusZone,
        dateTime,
        photoUrl,
        specimenKind: inferSpecimenKind(category, trimmedTitle),
        tags: parsedTags,
        distinctiveFeature: distinctiveFeature.trim() || undefined,
        contactName: contactName.trim() || (isLost ? 'Campus Student' : 'Campus Desk Staff'),
        contactInfo: contactInfo.trim() || 'desk@campus.edu',
        aiAnalyzed,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewTags = tagsInput
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  return (
    <div className="space-y-8">
      {/* Header & Quick Switch */}
      <div className="flex flex-col gap-4 border-b border-[#E5E1D8] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#6B655D] transition-colors hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Catalog</span>
          </button>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-[#1C1917]">
            {isLost ? 'Report a Lost Item' : 'Report a Found Item'}
          </h1>
          <p className="max-w-2xl text-[15px] text-[#57534E]">
            {isLost
              ? 'Upload a reference photo if you have one and share where you last saw your item on campus. Gemini AI will check all active found reports immediately.'
              : 'Upload a photo of the turned-in item so Gemini AI can draft catalog details automatically and match it against active lost reports.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate(isLost ? 'report-found' : 'report-lost')}
          className="cursor-pointer self-start text-sm font-medium text-[#B45309] underline-offset-4 hover:underline sm:self-end whitespace-nowrap shrink-0"
        >
          {isLost ? 'Found someone else’s item instead?' : 'Need to report a lost item instead?'}
        </button>
      </div>

      {/* Two-Column Editorial Form & Live Preview */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="space-y-6 lg:col-span-7">
          {/* 1. Photo Upload & Gemini AI Photo Tagging */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-[#1C1917]">
                Item Photo {isLost ? '(Optional)' : '(Recommended)'}
              </label>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoUrl(null);
                    setAiAnalyzed(false);
                    setAiError(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#6B655D] hover:text-[#B91C1C]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Remove photo</span>
                </button>
              )}
            </div>

            {!photoUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors ${
                  isDragging
                    ? 'border-[#B45309] bg-[#FEF3C7]/40'
                    : 'border-[#CFC8BA] bg-white hover:border-[#B45309]'
                }`}
              >
                <Upload className="h-6 w-6 text-[#6B655D]" />
                <p className="mt-3 text-sm font-medium text-[#1C1917]">
                  Drop an item photo here or click to browse
                </p>
                <p className="mt-1 text-xs text-[#6B655D]">
                  JPG, PNG, or WebP · Gemini AI can inspect your photo to auto-fill description &amp; tags
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#E5E1D8] bg-white">
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#F3F1EC]">
                  <img
                    src={photoUrl}
                    alt="Uploaded item preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-col gap-3 border-t border-[#E5E1D8] bg-[#FAF9F6] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-[#57534E]">
                    {aiAnalyzed ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
                        <Check className="h-3.5 w-3.5" />
                        Gemini AI drafted the catalog details below — review or edit anytime.
                      </span>
                    ) : (
                      <span>Use Gemini AI to detect brand, color, category, and identifying marks.</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAnalyzePhoto}
                    disabled={isAnalyzing}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1C1917] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Analyzing photo...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                        <span>{aiAnalyzed ? 'Re-analyze with AI' : 'Analyze Photo with AI'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            {aiError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {aiError}
              </p>
            )}
          </div>

          {/* 2. Title & Category */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="item-title" className="block text-sm font-semibold text-[#1C1917]">
                Item Title
              </label>
              <input
                id="item-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isLost
                    ? 'e.g. Silver 14-inch MacBook Pro with Leaf Stickers'
                    : 'e.g. Matte Black Wireless Headphones in Fabric Case'
                }
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-category" className="block text-sm font-semibold text-[#1C1917]">
                Category
              </label>
              <select
                id="item-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="mt-1.5 h-10 w-full cursor-pointer rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 3. Description */}
          <div>
            <label htmlFor="item-description" className="block text-sm font-semibold text-[#1C1917]">
              Description
            </label>
            <textarea
              id="item-description"
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isLost
                  ? 'Describe brand, color, case, stickers, wear marks, or anything stored inside...'
                  : 'Describe visible condition, markings, accessories, and where it is currently held...'
              }
              className="mt-1.5 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 py-2.5 text-sm leading-relaxed text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
            />
          </div>

          {/* 4. Date/Time & Campus Zone */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="item-datetime" className="block text-sm font-semibold text-[#1C1917]">
                {isLost ? 'Date & Time Last Seen' : 'Date & Time Found'}
              </label>
              <input
                id="item-datetime"
                type="datetime-local"
                required
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 font-mono text-sm text-[#1C1917] tabular-nums focus:border-[#B45309] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-zone" className="block text-sm font-semibold text-[#1C1917]">
                Campus Building / Zone
              </label>
              <select
                id="item-zone"
                value={campusZone}
                onChange={(e) => setCampusZone(e.target.value)}
                className="mt-1.5 h-10 w-full cursor-pointer rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
              >
                {CAMPUS_ZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5. Specific Location */}
          <div>
            <label htmlFor="item-location" className="block text-sm font-semibold text-[#1C1917]">
              Specific Room, Floor, or Landmark
            </label>
            <input
              id="item-location"
              type="text"
              value={locationDetail}
              onChange={(e) => setLocationDetail(e.target.value)}
              placeholder={
                isLost
                  ? 'e.g. 3rd Floor Quiet Study Wing, Table near North Windows'
                  : 'e.g. Circulation Front Desk (found at Carrel 14)'
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
            />
          </div>

          {/* 6. Distinctive Marker & Tags */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="item-feature" className="block text-sm font-semibold text-[#1C1917]">
                Distinctive Identifier (Optional)
              </label>
              <input
                id="item-feature"
                type="text"
                value={distinctiveFeature}
                onChange={(e) => setDistinctiveFeature(e.target.value)}
                placeholder="e.g. Initials on back, green fern decal"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-tags" className="block text-sm font-semibold text-[#1C1917]">
                Descriptive Tags (Comma-separated)
              </label>
              <input
                id="item-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="e.g. silver, leather case, 14-inch"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
              />
            </div>
          </div>

          {/* 7. Contact Info */}
          <div className="grid grid-cols-1 gap-4 border-t border-[#E5E1D8] pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-name" className="block text-sm font-semibold text-[#1C1917]">
                {isLost ? 'Your Name' : 'Finder or Desk Name'}
              </label>
              <input
                id="contact-name"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder={isLost ? 'e.g. Jordan Morales' : 'e.g. Library Circulation Desk'}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-info" className="block text-sm font-semibold text-[#1C1917]">
                Campus Email or Pickup Contact
              </label>
              <input
                id="contact-info"
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="e.g. j.morales@campus.edu"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-sm font-medium text-[#B91C1C]">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#B45309] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#92400E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {isSubmitting
                  ? 'Saving & Running AI Match Check...'
                  : isLost
                    ? 'Submit Lost Item Report'
                    : 'Submit Found Item Report'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="cursor-pointer rounded-lg border border-[#D6CFC2] bg-white px-4 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1C1917]"
            >
              Cancel
            </button>
          </div>
        </form>

        {/* Right Column: Live Editorial Catalog Preview */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="lg:sticky lg:top-24 space-y-6">
            <div className="space-y-3">
              <p className="font-mono text-xs text-[#6B655D]">Live Catalog Preview</p>
              <div className="overflow-hidden rounded-xl border border-[#E5E1D8] bg-white">
                <ItemMedia
                  item={{
                    title: title.trim() || (isLost ? 'Untitled Lost Item' : 'Untitled Found Item'),
                    photoUrl,
                    accessionCode: isLost ? 'LST-NEW' : 'FND-NEW',
                    category,
                    specimenKind: inferSpecimenKind(category, title),
                    type: mode,
                  }}
                />
                <div className="p-5">
                  <div className="flex items-center gap-1.5 text-xs text-[#6B655D]">
                    <span className={`font-semibold ${isLost ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
                      {isLost ? 'Lost' : 'Found'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{isLost ? 'LST-NEW' : 'FND-NEW'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{category}</span>
                  </div>
                  <h2 className="mt-2 font-serif text-lg font-medium text-[#1C1917]">
                    {title.trim() || (isLost ? 'Your lost item title' : 'Your found item title')}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#57534E]">
                    {description.trim() ||
                      'Add a clear description or click "Analyze Photo with AI" to auto-populate visual attributes.'}
                  </p>
                  {previewTags.length > 0 && (
                    <p className="mt-3 text-xs text-[#6B655D]">
                      {previewTags.join(' · ')}
                    </p>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-[#F0ECE3] pt-3 text-xs text-[#6B655D]">
                    <span className="truncate">
                      {locationDetail.trim() ? `${campusZone}, ${locationDetail.trim()}` : campusZone}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatCampusDateTime(dateTime)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-[#E5E1D8] pt-5 space-y-2.5 text-xs leading-relaxed text-[#57534E]">
              <p className="font-semibold text-[#1C1917]">What improves Gemini AI match accuracy</p>
              <p>
                1. Include decals, cases, initials, or minor wear marks that distinguish your item
                from similar campus gear.
              </p>
              <p>
                2. Select the exact campus building or library wing and approximate hour—Gemini
                weights spatial proximity and chronological overlap.
              </p>
              <p>
                3. After submission, Lost and Find automatically compares your entry against all open{' '}
                {isLost ? 'Found' : 'Lost'} records.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
