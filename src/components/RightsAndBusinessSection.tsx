import React, { useState } from 'react';
import { Award, Briefcase, Calendar, CheckCircle2, Globe, Megaphone, Scale, ShieldCheck, Users } from 'lucide-react';
import {
  SA_HUB_CITIES,
  SEED_ACADEMY_MODULES,
  SEED_COLLABS,
  SEED_EVENTS,
  SEED_MARKETPLACE_SERVICES,
  SEED_NEWS,
} from '../data/seedCatalog';
import {
  calculateRoyaltySplits,
  formatZar,
  validateReleaseInput,
  type SplitContributor,
} from '../utils/studioLogic';
import type { DepartmentId } from './HomeSection';

interface RightsAndBusinessSectionProps {
  section: Extract<
    DepartmentId,
    | 'community'
    | 'distribution'
    | 'copyright'
    | 'licensing'
    | 'marketing'
    | 'academy'
    | 'events'
    | 'marketplace'
    | 'news'
    | 'dashboard'
  >;
  userName: string;
  userEmail: string;
  isSignedIn: boolean;
  onSubmitRelease: (payload: {
    title: string;
    releaseType: 'Single' | 'EP' | 'Album';
    isrc: string;
    upc: string;
    masterOwner: string;
    publisher: string;
    proAffiliation: 'SAMRO' | 'CAPASSO' | 'SAMPRA' | 'Independent';
  }) => Promise<void>;
}

export function RightsAndBusinessSection({
  section,
  userName,
  userEmail,
  isSignedIn,
  onSubmitRelease,
}: RightsAndBusinessSectionProps) {
  // Community state
  const [hubFilter, setHubFilter] = useState('All Hubs');
  const [collabs, setCollabs] = useState(SEED_COLLABS);
  const [collabTitle, setCollabTitle] = useState('');
  const [collabRole, setCollabRole] = useState('Vocalist');
  const [collabCity, setCollabCity] = useState('Soweto');

  // Distribution state
  const [relTitle, setRelTitle] = useState('');
  const [relType, setRelType] = useState<'Single' | 'EP' | 'Album'>('Single');
  const [relIsrc, setRelIsrc] = useState('ZA-PWR-26-00108');
  const [relUpc, setRelUpc] = useState('6009880142210');
  const [relMasterOwner, setRelMasterOwner] = useState(userName || 'Kabelo Motaung');
  const [relPro, setRelPro] = useState<'SAMRO' | 'CAPASSO' | 'SAMPRA' | 'Independent'>('SAMRO');
  const [relMsg, setRelMsg] = useState('');
  const [relErr, setRelErr] = useState('');
  const [submittedReleases, setSubmittedReleases] = useState<Array<{ title: string; isrc: string; pro: string; status: string }>>([
    { title: 'Orlando Towers Dusk', isrc: 'ZA-PWR-26-00104', pro: 'SAMRO', status: 'Metadata Ready (Awaiting DSP API)' },
  ]);

  // Royalty Split Calculator state
  const [grossZar, setGrossZar] = useState(24500);
  const [splits, setSplits] = useState<SplitContributor[]>([
    { name: userName || 'Kabelo Motaung', role: 'Producer / Master', percentage: 50 },
    { name: 'Thuli Nkosi', role: 'Vocalist / Songwriter', percentage: 35 },
    { name: 'Soweto Mix Lab', role: 'Mixing Engineer', percentage: 15 },
  ]);

  // Dashboard Role state
  const [dashboardRole, setDashboardRole] = useState('Artist');

  // Marketing campaign calculator
  const [campaignBudgetZar, setCampaignBudgetZar] = useState(1500);
  const [campaignChannel, setCampaignChannel] = useState('TikTok + Kasi Sound Challenges');

  const splitCalc = calculateRoyaltySplits(grossZar, splits);

  const handleReleaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRelErr('');
    setRelMsg('');
    const check = validateReleaseInput({
      title: relTitle,
      isrc: relIsrc,
      masterOwner: relMasterOwner,
      splits,
    });
    if (!check.valid) {
      setRelErr(check.error || 'Verify release details.');
      return;
    }

    await onSubmitRelease({
      title: relTitle.trim(),
      releaseType: relType,
      isrc: relIsrc.trim().toUpperCase(),
      upc: relUpc.trim(),
      masterOwner: relMasterOwner.trim(),
      publisher: 'Independent / Self-Published',
      proAffiliation: relPro,
    });

    setSubmittedReleases((prev) => [
      { title: relTitle.trim(), isrc: relIsrc.trim().toUpperCase(), pro: relPro, status: 'Saved to Catalog (DSP Connector Pending)' },
      ...prev,
    ]);
    setRelTitle('');
    setRelMsg('Release metadata and split record saved.');
  };

  if (section === 'community') {
    const visibleCollabs = collabs.filter(
      (c) => hubFilter === 'All Hubs' || c.city.toLowerCase() === hubFilter.toLowerCase(),
    );

    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">
            Kasi Talent <span aria-hidden="true">·</span> Pretoria Sounds <span aria-hidden="true">·</span> Durban Music <span aria-hidden="true">·</span> Soweto Culture
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
            South African Artist Community &amp; Collaborations
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-2xl">
            Connect across regional scenes, respond to paid session calls, and lock transparent split offers before entering the booth.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SA_HUB_CITIES.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setHubFilter(city)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                hubFilter === city
                  ? 'bg-[#F2B705] text-[#0A0B0E] border-[#F2B705] font-semibold'
                  : 'bg-[#12141A] border-[#242834] text-[#9CA3AF] hover:text-[#F4F3EE]'
              }`}
            >
              {city}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            {visibleCollabs.map((c) => (
              <article key={c.id} className="bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                  <span>{c.authorName} <span aria-hidden="true">·</span> {c.city}</span>
                  <span className="font-mono text-[#F2B705]">{c.neededRole}</span>
                </div>
                <h2 className="text-base font-semibold text-[#F4F3EE]">{c.title}</h2>
                <p className="text-xs text-[#D1D5DB]">Offer: {c.splitOffer}</p>
              </article>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (collabTitle.trim().length < 4) return;
              setCollabs((prev) => [
                {
                  id: `col-${Date.now()}`,
                  authorName: userName || 'Creator',
                  title: collabTitle.trim(),
                  neededRole: collabRole,
                  city: collabCity,
                  splitOffer: '50% Master Split Negotiable',
                  status: 'open',
                },
                ...prev,
              ]);
              setCollabTitle('');
            }}
            className="lg:col-span-5 bg-[#12141A] border border-[#242834] rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#F2B705]" />
              Post Collaboration Call
            </h2>
            <div>
              <label htmlFor="col-title" className="block text-xs text-[#9CA3AF] mb-1">Project Brief</label>
              <input
                id="col-title"
                type="text"
                value={collabTitle}
                onChange={(e) => setCollabTitle(e.target.value)}
                placeholder="e.g., Looking for Sepedi rapper for 96 BPM beat"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="col-role" className="block text-xs text-[#9CA3AF] mb-1">Role Needed</label>
                <input
                  id="col-role"
                  type="text"
                  value={collabRole}
                  onChange={(e) => setCollabRole(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                />
              </div>
              <div>
                <label htmlFor="col-city" className="block text-xs text-[#9CA3AF] mb-1">Hub City</label>
                <select
                  id="col-city"
                  value={collabCity}
                  onChange={(e) => setCollabCity(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                >
                  {SA_HUB_CITIES.filter((x) => x !== 'All Hubs').map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg cursor-pointer"
            >
              Publish Collab Request
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (section === 'distribution') {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">
            ISRC / UPC Readiness <span aria-hidden="true">·</span> Split-Sheet Records
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
            Music Distribution Preparation
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-3xl">
            Organize release metadata, ISRC/UPC identifiers, and contributor splits before submitting to third-party digital aggregators. Official DSP delivery connects via authorised distribution APIs.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleReleaseSubmit} className="lg:col-span-6 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE]">Prepare New Release</h2>
            {relErr && (
              <div role="alert" className="p-3 rounded-lg bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs text-[#FDA4AF]">
                {relErr}
              </div>
            )}
            {relMsg && (
              <div className="p-3 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/40 text-xs text-[#86EFAC]">
                {relMsg}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rel-title" className="block text-xs text-[#9CA3AF] mb-1">Release Title</label>
                <input
                  id="rel-title"
                  type="text"
                  value={relTitle}
                  onChange={(e) => setRelTitle(e.target.value)}
                  placeholder="e.g., Mamelodi Nights EP"
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                />
              </div>
              <div>
                <label htmlFor="rel-type" className="block text-xs text-[#9CA3AF] mb-1">Format</label>
                <select
                  id="rel-type"
                  value={relType}
                  onChange={(e) => setRelType(e.target.value as 'Single' | 'EP' | 'Album')}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                >
                  <option>Single</option>
                  <option>EP</option>
                  <option>Album</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rel-isrc" className="block text-xs text-[#9CA3AF] mb-1">ISRC (ZA-XXX-YY-NNNNN)</label>
                <input
                  id="rel-isrc"
                  type="text"
                  value={relIsrc}
                  onChange={(e) => setRelIsrc(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg font-mono text-xs text-[#F4F3EE]"
                />
              </div>
              <div>
                <label htmlFor="rel-upc" className="block text-xs text-[#9CA3AF] mb-1">UPC / EAN</label>
                <input
                  id="rel-upc"
                  type="text"
                  value={relUpc}
                  onChange={(e) => setRelUpc(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg font-mono text-xs text-[#F4F3EE]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rel-owner" className="block text-xs text-[#9CA3AF] mb-1">Master Rights Owner</label>
                <input
                  id="rel-owner"
                  type="text"
                  value={relMasterOwner}
                  onChange={(e) => setRelMasterOwner(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                />
              </div>
              <div>
                <label htmlFor="rel-pro" className="block text-xs text-[#9CA3AF] mb-1">SA Collection Society Reference</label>
                <select
                  id="rel-pro"
                  value={relPro}
                  onChange={(e) => setRelPro(e.target.value as typeof relPro)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                >
                  <option value="SAMRO">SAMRO (Performance)</option>
                  <option value="CAPASSO">CAPASSO (Mechanical)</option>
                  <option value="SAMPRA">SAMPRA (Needletime)</option>
                  <option value="Independent">Independent</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg cursor-pointer"
            >
              Validate &amp; Save Release Package
            </button>
          </form>

          <div className="lg:col-span-6 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE]">Release Queue</h2>
            <div className="divide-y divide-[#1E222D]">
              {submittedReleases.map((r, i) => (
                <div key={i} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#F4F3EE]">{r.title}</p>
                    <p className="font-mono text-xs text-[#9CA3AF]">{r.isrc} · {r.pro}</p>
                  </div>
                  <span className="text-xs text-[#F2B705]">{r.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'copyright' || section === 'licensing') {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">
            SA Copyright Act <span aria-hidden="true">·</span> SAMRO · CAPASSO · SAMPRA · RISA
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
            {section === 'licensing' ? 'Sync & Licensing Marketplace' : 'Copyright, IP Education & Royalties'}
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-3xl">
            Platform split sheets and royalty calculators help you organize ownership records. Official copyright protection, ISRC allocation, and statutory royalty collection require direct registration with SAMRO, CAPASSO, SAMPRA, or RISA.
          </p>
        </div>

        {/* Interactive Split Sheet & ZAR Earnings Calculator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#F2B705]" />
                ZAR Royalty &amp; Split Sheet Calculator
              </h2>
              <span className={`font-mono text-xs tabular-nums ${splitCalc.valid ? 'text-[#16A34A]' : 'text-[#E11D48]'}`}>
                Total: {splitCalc.totalPercentage}%
              </span>
            </div>

            <div>
              <label htmlFor="gross-zar" className="block text-xs text-[#9CA3AF] mb-1">
                Simulated Gross Period Earnings (ZAR)
              </label>
              <input
                id="gross-zar"
                type="number"
                min={0}
                step={500}
                value={grossZar}
                onChange={(e) => setGrossZar(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg font-mono text-sm text-[#F4F3EE]"
              />
            </div>

            <div className="space-y-3">
              {splits.map((s, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    aria-label={`Collaborator ${idx + 1} name`}
                    value={s.name}
                    onChange={(e) =>
                      setSplits((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                      )
                    }
                    className="col-span-5 px-2.5 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                  />
                  <input
                    type="text"
                    aria-label={`Collaborator ${idx + 1} role`}
                    value={s.role}
                    onChange={(e) =>
                      setSplits((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, role: e.target.value } : item)),
                      )
                    }
                    className="col-span-4 px-2.5 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#9CA3AF]"
                  />
                  <input
                    type="number"
                    aria-label={`Collaborator ${idx + 1} percentage`}
                    min={0}
                    max={100}
                    value={s.percentage}
                    onChange={(e) =>
                      setSplits((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, percentage: Number(e.target.value) } : item)),
                      )
                    }
                    className="col-span-3 px-2.5 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg font-mono text-xs text-[#F2B705]"
                  />
                </div>
              ))}
            </div>

            {!splitCalc.valid && (
              <p className="text-xs text-[#FDA4AF]">{splitCalc.error}</p>
            )}

            <div className="pt-3 border-t border-[#1E222D] space-y-2 text-xs">
              {splitCalc.payouts.map((p, i) => (
                <div key={i} className="flex justify-between">
                  <span className="text-[#D1D5DB]">{p.name} ({p.percentage}%)</span>
                  <span className="font-mono text-[#F4F3EE] tabular-nums">{formatZar(p.amountZar)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-semibold text-[#F4F3EE]">Revenue Stream Breakdown</h2>
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <p className="text-xs text-[#9CA3AF]">Digital Streaming (48%)</p>
                  <p className="font-mono text-lg font-semibold text-[#F4F3EE] tabular-nums">{formatZar(splitCalc.streamsZar)}</p>
                </div>
                <div>
                  <p className="text-xs text-[#9CA3AF]">SAMRO Performance (22%)</p>
                  <p className="font-mono text-lg font-semibold text-[#F4F3EE] tabular-nums">{formatZar(splitCalc.samroPerformanceZar)}</p>
                </div>
                <div>
                  <p className="text-xs text-[#9CA3AF]">CAPASSO Mechanical (16%)</p>
                  <p className="font-mono text-lg font-semibold text-[#F4F3EE] tabular-nums">{formatZar(splitCalc.capassoMechanicalZar)}</p>
                </div>
                <div>
                  <p className="text-xs text-[#9CA3AF]">Sync Licensing (14%)</p>
                  <p className="font-mono text-lg font-semibold text-[#F2B705] tabular-nums">{formatZar(splitCalc.syncLicensingZar)}</p>
                </div>
              </div>
            </div>

            <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F2B705]" />
                South African Collection Societies Guide
              </h2>
              <ul className="space-y-2 text-xs text-[#D1D5DB] leading-relaxed">
                <li><strong>SAMRO:</strong> Administers public performance and broadcast royalties for composers and lyricists.</li>
                <li><strong>CAPASSO:</strong> Licenses mechanical reproduction rights for digital streaming, downloads, and physical pressings.</li>
                <li><strong>SAMPRA:</strong> Collects needletime royalties on behalf of recording artists and record companies.</li>
                <li><strong>RISA:</strong> Issues official South African ISRC master codes and represents recording industry standards.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'academy') {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">Creative Industry Education</p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">PowerDev Learning Academy</h1>
          <p className="text-sm text-[#9CA3AF] max-w-3xl">
            Structured production, IP business, and cinematography tracks. Certificates shown below are PowerDev platform completion records and are distinct from formally accredited SAQA/NQF qualifications.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SEED_ACADEMY_MODULES.map((mod) => (
            <article key={mod.id} className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs text-[#F2B705]">{mod.track} <span aria-hidden="true">·</span> {mod.level}</p>
                <h2 className="text-lg font-semibold text-[#F4F3EE]">{mod.title}</h2>
                <p className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                  {mod.lessons} lessons <span aria-hidden="true">·</span> {mod.duration}
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#9CA3AF]">Progress</span>
                  <span className="font-mono text-[#F4F3EE] tabular-nums">{mod.progress}%</span>
                </div>
                <div className="h-1.5 bg-[#0A0B0E] rounded-full overflow-hidden">
                  <div className="h-full bg-[#F2B705]" style={{ width: `${mod.progress}%` }} />
                </div>
                <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5 pt-1">
                  <Award className="w-3.5 h-3.5 text-[#F2B705] shrink-0" />
                  {mod.certificateType}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'marketing') {
    const estReach = Math.round(campaignBudgetZar * 6.4);
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">Release Promotion &amp; Ad Packages</p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">Marketing &amp; Advertising Hub</h1>
          <p className="text-sm text-[#9CA3AF] max-w-2xl">
            Plan South African release budgets in ZAR across township radio promos, TikTok sound challenges, and creator influencer reels.
          </p>
        </div>

        <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#F2B705]" />
              Campaign Budget Estimator
            </h2>
            <div>
              <label htmlFor="camp-ch" className="block text-xs text-[#9CA3AF] mb-1">Campaign Focus</label>
              <select
                id="camp-ch"
                value={campaignChannel}
                onChange={(e) => setCampaignChannel(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
              >
                <option>TikTok + Kasi Sound Challenges</option>
                <option>Community Radio &amp; Campus Rotation</option>
                <option>YouTube Music Video Pre-Roll</option>
              </select>
            </div>
            <div>
              <label htmlFor="camp-bud" className="block text-xs text-[#9CA3AF] mb-1">
                Budget: {formatZar(campaignBudgetZar)}
              </label>
              <input
                id="camp-bud"
                type="range"
                min={500}
                max={25000}
                step={250}
                value={campaignBudgetZar}
                onChange={(e) => setCampaignBudgetZar(Number(e.target.value))}
                className="studio-fader w-full"
              />
            </div>
          </div>

          <div className="bg-[#0A0B0E] border border-[#242834] rounded-xl p-5 flex flex-col justify-center space-y-2">
            <p className="text-xs text-[#9CA3AF]">Selected Channel: {campaignChannel}</p>
            <p className="font-mono text-2xl font-bold text-[#F2B705] tabular-nums">
              ~{estReach.toLocaleString()} Listeners
            </p>
            <p className="text-xs text-[#9CA3AF]">
              Estimated regional impression range prior to third-party ad connector checkout.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'events') {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">Live Showcases <span aria-hidden="true">·</span> Kasi Festivals <span aria-hidden="true">·</span> Workshops</p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">Events &amp; Industry Networking</h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SEED_EVENTS.map((ev) => (
            <article key={ev.id} className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-3">
              <p className="text-xs text-[#F2B705] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {ev.date} <span aria-hidden="true">·</span> {ev.city}
              </p>
              <h2 className="text-lg font-semibold text-[#F4F3EE]">{ev.title}</h2>
              <p className="text-xs text-[#9CA3AF]">{ev.venue} <span aria-hidden="true">·</span> {ev.category}</p>
              <p className="text-xs text-[#D1D5DB]">{ev.lineup}</p>
              <p className="font-mono text-sm font-semibold text-[#F4F3EE] pt-2 border-t border-[#1E222D]">
                Ticket: {ev.ticketZar}
              </p>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'marketplace') {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">Producers <span aria-hidden="true">·</span> Engineers <span aria-hidden="true">·</span> Video Directors <span aria-hidden="true">·</span> Sync Briefs</p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">Entertainment Services Marketplace</h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SEED_MARKETPLACE_SERVICES.map((svc) => (
            <article key={svc.id} className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>{svc.provider} <span aria-hidden="true">·</span> {svc.city}</span>
                <span className="text-[#F2B705] font-medium">{svc.role}</span>
              </div>
              <h2 className="text-base font-semibold text-[#F4F3EE]">{svc.service}</h2>
              <div className="flex items-center justify-between pt-3 border-t border-[#1E222D] text-xs">
                <span className="font-mono font-semibold text-[#F4F3EE]">{svc.priceZar}</span>
                <span className="text-[#9CA3AF]">Turnaround: {svc.turnaround}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'news') {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">Daily Industry Dispatches</p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">Entertainment News &amp; Culture</h1>
        </div>
        <div className="space-y-4">
          {SEED_NEWS.map((item) => (
            <article key={item.id} className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-2">
              <p className="text-xs text-[#F2B705] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                {item.category} <span aria-hidden="true">·</span> {item.date}
              </p>
              <h2 className="text-xl font-semibold text-[#F4F3EE]">{item.title}</h2>
              <p className="text-sm text-[#D1D5DB] leading-relaxed">{item.summary}</p>
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
        <p className="text-xs font-medium text-[#F2B705]">Role-Based Creator Workspace &amp; Governance</p>
        <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">Creator Dashboard</h1>
        <p className="text-sm text-[#9CA3AF]">
          Signed in as {isSignedIn ? `${userName} (${userEmail})` : 'Guest Studio Preview'}.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {['Artist', 'Music Producer', 'Songwriter', 'Video Director', 'Graphic Designer', 'Record Label', 'Administrator'].map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => setDashboardRole(role)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
              dashboardRole === role
                ? 'bg-[#F2B705] text-[#0A0B0E] border-[#F2B705] font-semibold'
                : 'bg-[#12141A] border-[#242834] text-[#9CA3AF]'
            }`}
          >
            {role}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-2">
          <Briefcase className="w-5 h-5 text-[#F2B705]" />
          <h2 className="text-base font-semibold text-[#F4F3EE]">{dashboardRole} Focus</h2>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Active workspace tailored for {dashboardRole} workflows: manage releases, studio gear lists, split sheets, and collaborations.
          </p>
        </div>

        <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-2">
          <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
          <h2 className="text-base font-semibold text-[#F4F3EE]">Membership Plans (ZAR)</h2>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Free Creator (R 0) · Creator Pro (R 149/mo) · Studio &amp; Label (R 499/mo). Payment gateway awaiting third-party checkout connector.
          </p>
        </div>

        <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-2">
          <ShieldCheck className="w-5 h-5 text-[#3B82F6]" />
          <h2 className="text-base font-semibold text-[#F4F3EE]">Security &amp; Audit Rules</h2>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            PII isolated in private subcollections; copyright takedowns, split locks, and RBAC verified by Firestore security rules.
          </p>
        </div>
      </div>
    </div>
  );
}
