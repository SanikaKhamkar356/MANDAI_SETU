import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CreditCard,
  FileCheck2,
  Globe,
  Loader2,
  LogOut,
  MapPin,
  Phone,
  Save,
  Send,
  Sprout,
  User,
} from 'lucide-react';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { Badge, Card } from '../components/ui/Primitives';
import { useApp } from '../context/AppContext';
import {
  listMyComplaints,
  submitPlatformComplaint,
} from '../services/adminGovernanceService';
import type { ComplaintCategory, PlatformComplaint } from '../types/mandisetu';

export function ProfileScreen() {
  const { t, profile, updateProfile, role, logout, pushToast } = useApp();

  const [name, setName] = useState(profile.name);
  const [village, setVillage] = useState(profile.village);
  const [district, setDistrict] = useState(profile.district);
  const [stateName, setStateName] = useState(profile.state);
  const [acreage, setAcreage] = useState(String(profile.acreage));
  const [saving, setSaving] = useState(false);

  // Complaints State
  const [myComplaints, setMyComplaints] = useState<PlatformComplaint[]>([]);
  const [cmpCategory, setCmpCategory] = useState<ComplaintCategory>('price_manipulation');
  const [cmpSubject, setCmpSubject] = useState('');
  const [cmpDesc, setCmpDesc] = useState('');
  const [cmpSubmitting, setCmpSubmitting] = useState(false);

  const loadComplaints = useCallback(async () => {
    if (!profile.uid) return;
    try {
      const list = await listMyComplaints(profile.uid);
      setMyComplaints(list);
    } catch {
      // ignore
    }
  }, [profile.uid]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  useEffect(() => {
    setName(profile.name);
    setVillage(profile.village);
    setDistrict(profile.district);
    setStateName(profile.state);
    setAcreage(String(profile.acreage));
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim() || profile.name,
        village: village.trim(),
        district: district.trim(),
        state: stateName.trim(),
        acreage: Number(acreage) || 0,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-up max-w-4xl">
      {/* Identity Header Card */}
      <Card
        className="bg-gradient-to-br from-[#0B3B24] to-[#14532D] text-white border-none"
        padding="p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-14 w-14 rounded-2xl bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center text-emerald-200 shrink-0">
              <User className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold">{profile.name}</h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-500/25 text-emerald-200 px-2 py-0.5 rounded-full border border-emerald-400/30">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {profile.verificationStatus === 'pending'
                    ? 'KYC Pending Review'
                    : 'Authenticated Account'}
                </span>
              </div>
              <p className="text-xs text-emerald-100/85 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" /> {profile.phone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {profile.village}, {profile.district}
                </span>
              </p>
            </div>
          </div>

          <Badge
            tone="forest"
            className="bg-white/10 border-white/20 text-white self-start sm:self-center"
          >
            {t.roles[role]}
          </Badge>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Editable Details Form */}
        <Card className="md:col-span-7 space-y-4">
          <h2 className="text-base font-extrabold text-[#0B3B24]">
            {t.profileUi.editHeading}
          </h2>
          <form onSubmit={handleSave} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-[#11241A] mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#11241A] mb-1">Village / Hub</label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#11241A] mb-1">District</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#11241A] mb-1">State</label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                />
              </div>
              {role === 'farmer' && (
                <div>
                  <label className="block text-xs font-bold text-[#11241A] mb-1">
                    Land Area ({t.common.acres})
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={acreage}
                    onChange={(e) => setAcreage(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>{t.common.saveChanges}</span>
            </button>
          </form>
        </Card>

        {/* Role Metadata & Session Actions */}
        <div className="md:col-span-5 space-y-4">
          <Card className="space-y-3">
            <h2 className="text-sm font-extrabold text-[#0B3B24] flex items-center gap-2">
              <Building2 className="h-4 w-4 text-emerald-700" />
              {role === 'buyer'
                ? 'Verified Buyer Credentials'
                : role === 'fpo'
                  ? 'FPO Organization Record'
                  : 'FPO & Commodity Link'}
            </h2>
            {role === 'buyer' ? (
              <div className="space-y-1.5 text-xs text-[#354E40]">
                <p className="font-bold text-[#11241A]">{profile.businessName || profile.fpoName}</p>
                <p>GSTIN: {profile.gstNumber || 'N/A'}</p>
                <p>APMC License: {profile.apmcLicenseNumber || 'N/A'}</p>
                {profile.verificationDocName && (
                  <p className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                    <FileCheck2 className="h-3.5 w-3.5" /> {profile.verificationDocName}
                  </p>
                )}
              </div>
            ) : role === 'fpo' ? (
              <div className="space-y-1.5 text-xs text-[#354E40]">
                <p className="font-bold text-[#11241A]">
                  {profile.organizationName || profile.fpoName}
                </p>
                <p>Reg ID: {profile.fpoRegistrationNumber || 'N/A'}</p>
                <p>Members: {profile.memberCount ?? 0} farmers</p>
              </div>
            ) : (
              <>
                <p className="text-xs font-bold text-[#11241A]">{profile.fpoName}</p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.primaryCrops.map((crop) => (
                    <Badge key={crop} tone="emerald">
                      <Sprout className="h-3 w-3" /> {crop}
                    </Badge>
                  ))}
                </div>
              </>
            )}
          </Card>

          <Card className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-[#0B3B24] flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-emerald-700" />
              Settlement Account
            </h2>
            <p className="text-xs font-semibold text-[#354E40] tabular-nums">{profile.upiMasked}</p>
            <p className="text-[11px] text-[#5A7264]">
              UID: <code>{profile.uid ?? 'local'}</code>
            </p>
          </Card>

          <Card className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-[#0B3B24] flex items-center gap-2">
              <Globe className="h-4 w-4 text-emerald-700" />
              <span>{t.profileUi.savedLanguage}</span>
            </h2>
            <LanguageSwitcher />
          </Card>

          <Card className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-[#0B3B24]">Session Security</h2>
            <button
              type="button"
              onClick={logout}
              className="w-full min-h-[42px] px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.common.signOut}</span>
            </button>
          </Card>
        </div>
      </div>

      {/* Platform Complaint / Grievance Filing Card */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-extrabold text-[#0B3B24] flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-700" />
            <span>{t.profileUi.complaintHeading}</span>
          </h2>
          <p className="text-xs text-[#4A6355] mt-0.5">{t.profileUi.complaintDesc}</p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setCmpSubmitting(true);
            try {
              await submitPlatformComplaint(profile, {
                category: cmpCategory,
                subject: cmpSubject,
                description: cmpDesc,
              });
              setCmpSubject('');
              setCmpDesc('');
              pushToast('Complaint Submitted', 'Sent to Admin Governance queue.');
              await loadComplaints();
            } catch (err) {
              pushToast(
                'Submission Error',
                err instanceof Error ? err.message : t.errorsUi.genericLoad,
                'warning'
              );
            } finally {
              setCmpSubmitting(false);
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-bold text-[#11241A] mb-1">
              {t.profileUi.complaintCategory}
            </label>
            <select
              value={cmpCategory}
              onChange={(e) => setCmpCategory(e.target.value as ComplaintCategory)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-bold"
            >
              <option value="price_manipulation">Price Manipulation / False Quote</option>
              <option value="buyer_payment_delay">Buyer Settlement / Payment Delay</option>
              <option value="fpo_governance">FPO Governance / Weight Issue</option>
              <option value="quality_dispute">Quality / Grading Dispute</option>
              <option value="fake_listing">Fake or Spam Listing</option>
              <option value="other">Other Issue</option>
            </select>
          </div>
          <div className="sm:col-span-8">
            <label className="block text-xs font-bold text-[#11241A] mb-1">
              {t.profileUi.complaintSubject}
            </label>
            <input
              type="text"
              required
              value={cmpSubject}
              onChange={(e) => setCmpSubject(e.target.value)}
              placeholder="e.g. Delayed weighment receipt at Lasalgaon lot"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>
          <div className="sm:col-span-12">
            <label className="block text-xs font-bold text-[#11241A] mb-1">
              {t.profileUi.complaintDetails}
            </label>
            <textarea
              rows={2}
              required
              value={cmpDesc}
              onChange={(e) => setCmpDesc(e.target.value)}
              placeholder="Mention Order ID, buyer/seller name, or lot details..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
            />
          </div>
          <div className="sm:col-span-12">
            <button
              type="submit"
              disabled={cmpSubmitting}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B3B24] hover:bg-[#14532D] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t.profileUi.submitComplaint}</span>
            </button>
          </div>
        </form>

        {myComplaints.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#EAE5D7]">
            <h3 className="text-xs font-extrabold text-[#0B3B24]">
              {t.profileUi.myComplaints} ({myComplaints.length})
            </h3>
            {myComplaints.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[#EAE5D7] bg-[#FAF9F5] p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#11241A]">
                    {c.ticketCode} · {c.subject}
                  </span>
                  <Badge
                    tone={
                      c.status === 'resolved'
                        ? 'emerald'
                        : c.status === 'dismissed'
                          ? 'neutral'
                          : 'amber'
                    }
                  >
                    {c.status.replace('_', ' ')}
                  </Badge>
                </div>
                {c.resolutionNote && (
                  <p className="text-emerald-800 font-semibold">Admin: {c.resolutionNote}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
