import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowUpRight, Camera, Check, Loader2, LogOut, Trash2 } from 'lucide-react';
import {
  CAMPUS_ZONES,
  USER_ROLES,
  type ActiveView,
  type CatalogItem,
  type ItemMatch,
  type UserProfile,
  type UserRole,
} from '../types';
import {
  formatCampusDateTime,
  formatMemberSince,
  resizeImageToDataUrl,
  updateUserPassword,
  updateUserProfile,
} from '../services/aiService';
import { ItemMedia } from './ItemMedia';

interface ProfileViewProps {
  user: UserProfile | null;
  authToken: string | null;
  items: CatalogItem[];
  matches: ItemMatch[];
  onProfileUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onSelectItem: (item: CatalogItem) => void;
  onNavigate: (view: ActiveView) => void;
}

type ProfileTab = 'reports' | 'settings' | 'security';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileView({
  user,
  authToken,
  items,
  matches,
  onProfileUpdated,
  onLogout,
  onSelectItem,
  onNavigate,
}: ProfileViewProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('reports');
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [role, setRole] = useState<UserRole>(user?.role ?? 'Student');
  const [department, setDepartment] = useState(user?.department ?? '');
  const [campusZone, setCampusZone] = useState(user?.campusZone ?? CAMPUS_ZONES[0]);
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatarUrl ?? null);
  const [pendingAvatarDataUrl, setPendingAvatarDataUrl] = useState<string | null>(null);
  const [removeAvatarFlag, setRemoveAvatarFlag] = useState(false);

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setRole(user.role);
    setDepartment(user.department);
    setCampusZone(user.campusZone);
    setPhone(user.phone);
    setBio(user.bio);
    setAvatarPreview(user.avatarUrl);
    setPendingAvatarDataUrl(null);
    setRemoveAvatarFlag(false);
  }, [user]);

  const userItems = useMemo(() => {
    if (!user) return [];
    const emailLower = user.email.toLowerCase();
    return items
      .filter(
        (item) =>
          item.ownerUserId === user.id || item.contactInfo.trim().toLowerCase() === emailLower
      )
      .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
  }, [items, user]);

  const stats = useMemo(() => {
    const activeLost = userItems.filter((i) => i.type === 'lost' && i.status === 'open').length;
    const activeFound = userItems.filter((i) => i.type === 'found' && i.status === 'open').length;
    const reunited = userItems.filter((i) => i.status === 'reunited').length;
    return { activeLost, activeFound, reunited };
  }, [userItems]);

  const pendingMatchCountsByItem = useMemo(() => {
    const map = new Map<string, number>();
    for (const match of matches) {
      if (match.status !== 'pending') continue;
      map.set(match.lostItemId, (map.get(match.lostItemId) ?? 0) + 1);
      map.set(match.foundItemId, (map.get(match.foundItemId) ?? 0) + 1);
    }
    return map;
  }, [matches]);

  if (!user || !authToken) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-[#E5E1D8] bg-white px-6 py-14 text-center">
        <p className="font-mono text-xs text-[#6B655D]">Member Profile</p>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917]">
          Sign in to view your profile
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#57534E]">
          Access your personal lost-and-found report history, saved campus contact details, and
          account settings.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="cursor-pointer rounded-lg bg-[#B45309] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#92400E]"
          >
            Sign In or Create Account
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="cursor-pointer rounded-lg border border-[#D6CFC2] bg-white px-4 py-2.5 text-sm font-medium text-[#1C1917] hover:border-[#1C1917]"
          >
            Browse Catalog
          </button>
        </div>
      </div>
    );
  }

  const handleAvatarFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileError(null);
    if (!file.type.startsWith('image/')) {
      setProfileError('Please choose a JPG, PNG, or WebP image for your avatar.');
      return;
    }
    try {
      const resized = await resizeImageToDataUrl(file, 512);
      setAvatarPreview(resized);
      setPendingAvatarDataUrl(resized);
      setRemoveAvatarFlag(false);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileMessage(null);

    if (fullName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const result = await updateUserProfile(authToken, {
        fullName: fullName.trim(),
        role,
        department: department.trim(),
        campusZone,
        phone: phone.trim(),
        bio: bio.trim(),
        avatarDataUrl: pendingAvatarDataUrl,
        removeAvatar: removeAvatarFlag,
      });
      onProfileUpdated(result.user);
      setPendingAvatarDataUrl(null);
      setRemoveAvatarFlag(false);
      setProfileMessage('Profile details saved.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordMessage(null);

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      await updateUserPassword(authToken, {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordMessage('Your password has been updated.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial Profile Header */}
      <section className="flex flex-col gap-6 border-b border-[#E5E1D8] pb-7 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-5">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="h-18 w-18 rounded-xl border border-[#E5E1D8] object-cover shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-18 w-18 items-center justify-center rounded-xl border border-[#E5E1D8] bg-[#F3F1EC] font-serif text-2xl font-medium text-[#1C1917] shrink-0"
            >
              {getInitials(user.fullName)}
            </div>
          )}

          <div className="min-w-0 space-y-1.5">
            <h1 className="font-serif text-3xl font-medium tracking-tight text-[#1C1917]">
              {user.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B655D]">
              <span className="font-medium text-[#1C1917]">{user.role}</span>
              {user.department && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{user.department}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono">{user.email}</span>
              <span aria-hidden="true">·</span>
              <span>Member since {formatMemberSince(user.createdAt)}</span>
            </div>
            {user.bio && (
              <p className="max-w-2xl text-sm leading-relaxed text-[#57534E]">{user.bio}</p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg border border-[#D6CFC2] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#B91C1C] hover:text-[#B91C1C] sm:self-center whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </section>

      {/* Hairline-Divided 3-Column Personal Summary */}
      <section
        aria-label="Personal report totals"
        className="grid grid-cols-3 divide-x divide-[#E5E1D8] border-b border-[#E5E1D8] pb-6"
      >
        <div className="pr-4">
          <p className="text-xs font-medium text-[#6B655D]">My Active Lost</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
            {stats.activeLost}
          </p>
        </div>
        <div className="px-4 sm:px-6">
          <p className="text-xs font-medium text-[#6B655D]">My Active Found</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
            {stats.activeFound}
          </p>
        </div>
        <div className="pl-4 sm:pl-6">
          <p className="text-xs font-medium text-[#6B655D]">My Reunited</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#15803D] tabular-nums">
            {stats.reunited}
          </p>
        </div>
      </section>

      {/* Segmented Profile Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Profile sections"
          className="inline-flex items-center gap-1 rounded-lg bg-[#F3F1EC] p-1"
        >
          {(
            [
              { id: 'reports', label: 'My Reports', count: userItems.length },
              { id: 'settings', label: 'Profile Settings', count: null },
              { id: 'security', label: 'Password & Security', count: null },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#6B655D] hover:text-[#1C1917]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-75">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#6B655D]">
          Default building: <span className="font-medium text-[#1C1917]">{user.campusZone}</span>
        </p>
      </div>

      {/* Tab 1: My Reports */}
      {activeTab === 'reports' && (
        <section aria-label="User submitted reports">
          {userItems.length === 0 ? (
            <div className="rounded-xl border border-[#E5E1D8] bg-white px-6 py-14 text-center">
              <p className="font-serif text-xl font-medium text-[#1C1917]">
                No reports linked to your account yet
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#6B655D]">
                Any lost or found item you file while signed in—or matching your campus email—will
                appear here for easy tracking.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('report-lost')}
                  className="cursor-pointer rounded-lg bg-[#B45309] px-4 py-2 text-sm font-medium text-white hover:bg-[#92400E]"
                >
                  Report Lost Item
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('report-found')}
                  className="cursor-pointer rounded-lg border border-[#D6CFC2] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:border-[#1C1917]"
                >
                  Report Found Item
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {userItems.map((item) => {
                const matchCount = pendingMatchCountsByItem.get(item.id) ?? 0;
                const statusLabel =
                  item.status === 'reunited'
                    ? 'Reunited'
                    : item.type === 'lost'
                      ? 'Lost'
                      : 'Found';
                const statusColor =
                  item.status === 'reunited'
                    ? 'text-[#15803D]'
                    : item.type === 'lost'
                      ? 'text-[#B91C1C]'
                      : 'text-[#15803D]';

                return (
                  <article
                    key={item.id}
                    onClick={() => onSelectItem(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectItem(item);
                      }
                    }}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#E5E1D8] bg-white transition-colors hover:border-[#C7BFA9]"
                  >
                    <ItemMedia item={item} aspectClass="aspect-[4/3]" />
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-center gap-1.5 text-xs text-[#6B655D]">
                        <span className={`font-semibold ${statusColor}`}>{statusLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.accessionCode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.category}</span>
                      </div>
                      <h2 className="mt-2 font-serif text-lg font-medium leading-snug text-[#1C1917] group-hover:text-[#B45309]">
                        {item.title}
                      </h2>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#57534E]">
                        {item.description}
                      </p>
                      <div className="mt-auto border-t border-[#F0ECE3] pt-4 mt-5 flex items-center justify-between gap-3 text-xs text-[#6B655D]">
                        <span className="truncate">{item.campusZone}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatCampusDateTime(item.dateTime)}
                        </span>
                      </div>
                      {matchCount > 0 && item.status === 'open' && (
                        <div className="mt-2.5 flex items-center justify-between text-xs font-medium text-[#B45309]">
                          <span>
                            {matchCount === 1
                              ? '1 potential AI match available'
                              : `${matchCount} potential AI matches available`}
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Profile Settings */}
      {activeTab === 'settings' && (
        <section className="max-w-2xl rounded-xl border border-[#E5E1D8] bg-white p-6 sm:p-8">
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">Profile Information</h2>
          <p className="mt-1 text-xs text-[#6B655D]">
            These details prefill automatically when you report a lost or found item on campus.
          </p>

          <form onSubmit={handleSaveProfile} className="mt-6 space-y-5">
            {/* Avatar Upload */}
            <div className="flex flex-wrap items-center gap-4 border-b border-[#F0ECE3] pb-5">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Profile avatar preview"
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-xl border border-[#E5E1D8] object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[#E5E1D8] bg-[#F3F1EC] font-serif text-xl font-medium text-[#1C1917]">
                  {getInitials(fullName || user.fullName)}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D6CFC2] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:border-[#B45309] hover:text-[#B45309]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Upload Photo</span>
                </button>
                {avatarPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarPreview(null);
                      setPendingAvatarDataUrl(null);
                      setRemoveAvatarFlag(true);
                      if (avatarInputRef.current) avatarInputRef.current.value = '';
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#6B655D] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarFileChange}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-fullname"
                  className="block text-sm font-semibold text-[#1C1917]"
                >
                  Full Name
                </label>
                <input
                  id="profile-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="profile-role" className="block text-sm font-semibold text-[#1C1917]">
                  Campus Role
                </label>
                <select
                  id="profile-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="mt-1.5 h-10 w-full cursor-pointer rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
                >
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-department"
                  className="block text-sm font-semibold text-[#1C1917]"
                >
                  Department or Major
                </label>
                <input
                  id="profile-department"
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Architecture & Urban Studies"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="profile-zone" className="block text-sm font-semibold text-[#1C1917]">
                  Primary Campus Building
                </label>
                <select
                  id="profile-zone"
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

            <div>
              <label htmlFor="profile-phone" className="block text-sm font-semibold text-[#1C1917]">
                Campus Phone or Extension (Optional)
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. (555) 234-8910"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="profile-bio" className="block text-sm font-semibold text-[#1C1917]">
                Pickup Note or Short Bio (Optional)
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="e.g. Usually studying in Science Library 3F weekday afternoons."
                className="mt-1.5 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
              />
            </div>

            {profileError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {profileError}
              </p>
            )}
            {profileMessage && (
              <p role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                <Check className="h-3.5 w-3.5" />
                <span>{profileMessage}</span>
              </p>
            )}

            <div>
              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#B45309] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#92400E] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isSavingProfile ? 'Saving Changes...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tab 3: Password & Security */}
      {activeTab === 'security' && (
        <section className="max-w-xl rounded-xl border border-[#E5E1D8] bg-white p-6 sm:p-8">
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">Change Password</h2>
          <p className="mt-1 text-xs text-[#6B655D]">
            Use a strong password of at least 8 characters to protect your campus account.
          </p>

          <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="sec-current-password"
                className="block text-sm font-semibold text-[#1C1917]"
              >
                Current Password
              </label>
              <input
                id="sec-current-password"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="sec-new-password"
                className="block text-sm font-semibold text-[#1C1917]"
              >
                New Password
              </label>
              <input
                id="sec-new-password"
                type="password"
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] placeholder:text-[#9C958B] focus:border-[#B45309] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="sec-confirm-password"
                className="block text-sm font-semibold text-[#1C1917]"
              >
                Confirm New Password
              </label>
              <input
                id="sec-confirm-password"
                type="password"
                required
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E1D8] bg-white px-3 text-sm text-[#1C1917] focus:border-[#B45309] focus:outline-none"
              />
            </div>

            {passwordError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {passwordError}
              </p>
            )}
            {passwordMessage && (
              <p role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                <Check className="h-3.5 w-3.5" />
                <span>{passwordMessage}</span>
              </p>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C1917] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUpdatingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isUpdatingPassword ? 'Updating...' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
