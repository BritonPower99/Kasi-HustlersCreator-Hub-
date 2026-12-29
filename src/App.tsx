import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Award,
  Bot,
  Briefcase,
  Calendar,
  Clapperboard,
  Disc3,
  Flame,
  FolderKanban,
  Home,
  Image as ImageIcon,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  Music,
  Newspaper,
  PenTool,
  Scale,
  Shield,
  User as UserIcon,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  auth,
  clearWorkspaceAccessToken,
  connectGoogleWorkspace,
  db,
  getWorkspaceAccessToken,
  handleFirestoreError,
  OperationType,
  signOutAccount,
  testFirestoreConnection,
} from './firebase/client';
import {
  findArtistProfile,
  SEED_ARTIST_PROFILES,
  SEED_CREATOR_TOOLS,
  SEED_DAILY_UPDATES,
  SEED_TOOL_QUESTIONS,
  SEED_TRACKS,
  type CatalogTrack,
} from './data/seedCatalog';
import { studioAudio } from './utils/audioSynth';
import {
  buildAdaptiveSuggestions,
  createEmptyInterestProfile,
  getTopInterests,
  recordInterestSignal,
  type AdaptiveSuggestion,
  type InterestProfile,
  type InterestSignal,
} from './utils/adaptiveEngine';
import type { CreatorToolItem, DailyUpdateItem, ToolQuestionItem } from './utils/studioLogic';
import { AudioTransportBar } from './components/AudioTransportBar';
import { GlobalAiAssistant } from './components/GlobalAiAssistant';
import { HomeSection, type DepartmentId } from './components/HomeSection';
import { DailyFeedSection } from './components/DailyFeedSection';
import { CreatorWorkspaceSection } from './components/CreatorWorkspaceSection';
import { ArtistProfileSection } from './components/ArtistProfileSection';
import { StudioAgentsSection } from './components/StudioAgentsSection';
import { MusicStudioSection } from './components/MusicStudioSection';
import { VisualAndWritersSection } from './components/VisualAndWritersSection';
import { RightsAndBusinessSection } from './components/RightsAndBusinessSection';
import { WorkspaceHubSection } from './components/WorkspaceHubSection';

const ADAPTIVE_STORAGE_KEY = 'powerdev_adaptive_interests_v1';

function loadInitialInterestProfile(): InterestProfile {
  if (typeof window === 'undefined') return createEmptyInterestProfile();
  try {
    const raw = window.localStorage.getItem(ADAPTIVE_STORAGE_KEY);
    if (!raw) return createEmptyInterestProfile();
    const parsed = JSON.parse(raw) as Partial<InterestProfile>;
    if (!parsed || typeof parsed !== 'object') return createEmptyInterestProfile();
    return {
      genres: parsed.genres ?? {},
      toolCategories: parsed.toolCategories ?? {},
      cities: parsed.cities ?? {},
      departments: parsed.departments ?? {},
      tags: parsed.tags ?? {},
      recentSignals: Array.isArray(parsed.recentSignals) ? parsed.recentSignals : [],
      totalInteractions: Number(parsed.totalInteractions || 0),
      updatedAtMs: Number(parsed.updatedAtMs || Date.now()),
    };
  } catch {
    return createEmptyInterestProfile();
  }
}

const DEPARTMENT_GROUPS: Array<{
  heading: string;
  items: Array<{ id: DepartmentId; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    heading: 'Discover & Lifestyle',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'artist-profile', label: 'Artist Profiles', icon: UserIcon },
      { id: 'daily-feed', label: 'Daily BTS Feed', icon: Flame },
      { id: 'creator-gear', label: 'Creator Toolkit', icon: Wrench },
      { id: 'community', label: 'Artist Community', icon: Users },
      { id: 'news', label: 'Entertainment News', icon: Newspaper },
    ],
  },
  {
    heading: 'Production Studios',
    items: [
      { id: 'ai-agents', label: 'AI Agents', icon: Bot },
      { id: 'music-studio', label: 'AI Music Studio', icon: Music },
      { id: 'video-studio', label: 'Video Studio', icon: Clapperboard },
      { id: 'graphics-studio', label: 'Graphics & Design', icon: ImageIcon },
      { id: 'writers-room', label: 'AI Writers’ Room', icon: PenTool },
    ],
  },
  {
    heading: 'Rights & Business',
    items: [
      { id: 'distribution', label: 'Music Distribution', icon: Disc3 },
      { id: 'copyright', label: 'Copyright & Royalties', icon: Scale },
      { id: 'licensing', label: 'Licensing Marketplace', icon: Shield },
      { id: 'marketing', label: 'Marketing & Ads', icon: Megaphone },
      { id: 'academy', label: 'Learning Academy', icon: Award },
      { id: 'events', label: 'Events & Bookings', icon: Calendar },
      { id: 'marketplace', label: 'Marketplace', icon: Briefcase },
      { id: 'workspace', label: 'Google Workspace', icon: FolderKanban },
      { id: 'dashboard', label: 'Creator Dashboard', icon: Layers },
    ],
  },
];

export default function App() {
  const [activeDept, setActiveDept] = useState<DepartmentId>('home');
  const [previousDept, setPreviousDept] = useState<DepartmentId>('home');
  const [selectedArtistId, setSelectedArtistId] = useState<string>(SEED_ARTIST_PROFILES[0].id);
  const [gearSearchContext, setGearSearchContext] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [workspaceAuthBusy, setWorkspaceAuthBusy] = useState(false);
  const [workspaceAuthNotice, setWorkspaceAuthNotice] = useState('');

  const [tracks, setTracks] = useState<CatalogTrack[]>(SEED_TRACKS);
  const [dailyUpdates, setDailyUpdates] = useState<DailyUpdateItem[]>(SEED_DAILY_UPDATES);
  const [creatorTools, setCreatorTools] = useState<CreatorToolItem[]>(SEED_CREATOR_TOOLS);
  const [questionsByTool, setQuestionsByTool] = useState<Record<string, ToolQuestionItem[]>>(() => {
    const grouped: Record<string, ToolQuestionItem[]> = {};
    for (const q of SEED_TOOL_QUESTIONS) {
      grouped[q.toolId] = [...(grouped[q.toolId] ?? []), q];
    }
    return grouped;
  });

  const [currentTrack, setCurrentTrack] = useState<CatalogTrack | null>(SEED_TRACKS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [interestProfile, setInterestProfile] = useState<InterestProfile>(() =>
    loadInitialInterestProfile(),
  );
  const [adaptiveEnabled, setAdaptiveEnabled] = useState(true);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantSeedPrompt, setAssistantSeedPrompt] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(ADAPTIVE_STORAGE_KEY, JSON.stringify(interestProfile));
    } catch {
      // Ignore storage quota errors
    }
  }, [interestProfile]);

  const trackSignal = (signal: InterestSignal) => {
    if (!adaptiveEnabled) return;
    setInterestProfile((prev) => recordInterestSignal(prev, signal));
  };

  const topInterests = useMemo(() => getTopInterests(interestProfile, 6), [interestProfile]);

  const adaptiveSuggestions = useMemo(
    () =>
      buildAdaptiveSuggestions({
        profile: interestProfile,
        activeDept,
        tracks,
        tools: creatorTools,
        artists: SEED_ARTIST_PROFILES,
        dailyUpdates,
        limit: 5,
      }),
    [interestProfile, activeDept, tracks, creatorTools, dailyUpdates],
  );

  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setWorkspaceToken(getWorkspaceAccessToken());
      } else {
        clearWorkspaceAccessToken();
        setWorkspaceToken(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load persisted public daily updates & creator tools once auth state resolves
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    async function loadCommunityData() {
      try {
        const postsQ = query(
          collection(db, 'dailyUpdates'),
          where('visibility', '==', 'public'),
          orderBy('createdAt', 'desc'),
          limit(20),
        );
        const postsSnap = await getDocs(postsQ);
        if (!cancelled && !postsSnap.empty) {
          const remotePosts: DailyUpdateItem[] = postsSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              authorId: String(data.authorId || ''),
              authorName: String(data.authorName || 'Creator'),
              authorHandle: `@${String(data.authorName || 'creator').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
              authorCity: String(data.authorCity || 'Johannesburg'),
              postType: (data.postType as DailyUpdateItem['postType']) || 'lifestyle_note',
              caption: String(data.caption || ''),
              setupSummary: String(data.setupSummary || ''),
              mediaUrl: typeof data.mediaUrl === 'string' ? data.mediaUrl : undefined,
              tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
              likesCount: Number(data.likesCount || 0),
              commentsCount: 0,
              createdAtLabel: 'Synced',
            };
          });
          setDailyUpdates([...remotePosts, ...SEED_DAILY_UPDATES]);
        }
      } catch {
        // Keep seeded feed when offline or index pending
      }

      try {
        const toolsQ = query(
          collection(db, 'creatorTools'),
          where('visibility', '==', 'public'),
          orderBy('createdAt', 'desc'),
          limit(25),
        );
        const toolsSnap = await getDocs(toolsQ);
        if (!cancelled && !toolsSnap.empty) {
          const remoteTools: CreatorToolItem[] = toolsSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              authorId: String(data.authorId || ''),
              authorName: String(data.authorName || 'Creator'),
              name: String(data.name || ''),
              category: (data.category as CreatorToolItem['category']) || 'plugin',
              trackTitle: String(data.trackTitle || ''),
              description: String(data.description || ''),
              resourceUrl: String(data.resourceUrl || 'https://powerdev.co.za'),
              priceLabel: String(data.priceLabel || 'Standard'),
              tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
              savesCount: Number(data.savesCount || 0),
              createdAtLabel: 'Synced',
            };
          });
          setCreatorTools([...remoteTools, ...SEED_CREATOR_TOOLS]);

          // Load Q&A threads for synced remote creator tools (bounded per tool)
          for (const rt of remoteTools.slice(0, 8)) {
            try {
              const qSnap = await getDocs(
                query(
                  collection(db, 'creatorTools', rt.id, 'questions'),
                  where('visibility', '==', 'public'),
                  orderBy('createdAt', 'asc'),
                  limit(15),
                ),
              );
              if (!cancelled && !qSnap.empty) {
                const items: ToolQuestionItem[] = qSnap.docs.map((qd) => {
                  const qData = qd.data();
                  return {
                    id: qd.id,
                    toolId: rt.id,
                    authorId: String(qData.authorId || ''),
                    authorName: String(qData.authorName || 'Creator'),
                    question: String(qData.question || ''),
                    answer: typeof qData.answer === 'string' ? qData.answer : undefined,
                    answeredByName:
                      typeof qData.answeredByName === 'string' ? qData.answeredByName : undefined,
                    createdAtLabel: 'Synced',
                    answeredAtLabel: qData.answer ? 'Synced' : undefined,
                  };
                });
                setQuestionsByTool((prev) => ({ ...prev, [rt.id]: items }));
              }
            } catch {
              // Skip if subcollection index pending or offline
            }
          }
        }
      } catch {
        // Keep seeded gear stack
      }
    }

    void loadCommunityData();
    return () => {
      cancelled = true;
    };
  }, [authReady]);

  const syncUserProfile = async (signedUser: User) => {
    const safeHandle = (signedUser.email?.split('@')[0] || 'creator')
      .replace(/[^a-zA-Z0-9_.-]/g, '')
      .slice(0, 32);
    await setDoc(
      doc(db, 'users', signedUser.uid),
      {
        userId: signedUser.uid,
        displayName: (signedUser.displayName || 'Independent Creator').slice(0, 80),
        handle: safeHandle || 'creator',
        city: 'Soweto',
        creatorRole: 'Artist',
        bio: 'Independent South African creator on PowerDev Hub.',
        isPublic: true,
        verified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    await setDoc(
      doc(db, 'users', signedUser.uid, 'private', 'account'),
      {
        userId: signedUser.uid,
        email: signedUser.email || 'unknown@example.com',
        membershipTier: 'free',
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  };

  const handleSignIn = async (forceConsent = false) => {
    setAuthError('');
    setWorkspaceAuthNotice('');
    setWorkspaceAuthBusy(true);
    try {
      const { user: signedUser, accessToken } = await connectGoogleWorkspace(forceConsent);
      setWorkspaceToken(accessToken);
      if (!accessToken) {
        setWorkspaceAuthNotice(
          'Signed in, but Google did not return a Workspace access token. Please allow pop-ups and try again.',
        );
      }
      await syncUserProfile(signedUser);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(message);
      setWorkspaceAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setWorkspaceAuthBusy(false);
    }
  };

  const handlePlayTrack = (track: CatalogTrack) => {
    if (currentTrack?.id === track.id && isPlaying) {
      studioAudio.stop();
      setIsPlaying(false);
      return;
    }
    setCurrentTrack(track);
    setElapsedSec(0);
    setIsPlaying(true);
    trackSignal({
      type: 'play_track',
      label: `Played ${track.title}`,
      genres: [track.genre],
      cities: [track.city],
      department: activeDept,
    });

    if (track.audioUrl) {
      studioAudio.playUrl(
        track.audioUrl,
        (sec) => setElapsedSec(sec),
        () => setIsPlaying(false),
      );
    } else {
      studioAudio.startSynthLoop(
        track.bpm,
        [
          { id: 'vocals', label: 'Vocals', volume: 78, muted: false, solo: false },
          { id: 'drums', label: 'Drums', volume: 90, muted: false, solo: false },
          { id: 'bass', label: 'Bass', volume: 88, muted: false, solo: false },
          { id: 'melody', label: 'Melody', volume: 72, muted: false, solo: false },
          { id: 'instruments', label: 'Instruments', volume: 78, muted: false, solo: false },
          { id: 'effects', label: 'Effects', volume: 65, muted: false, solo: false },
          { id: 'mastering', label: 'Mastering', volume: 92, muted: false, solo: false },
        ],
        (_step, sec) => setElapsedSec(sec),
      );
    }
  };

  const handleCreateDailyPost = async (
    post: Omit<DailyUpdateItem, 'id' | 'likesCount' | 'commentsCount' | 'createdAtLabel'>,
  ) => {
    const newId = `bts-${Date.now()}`;
    const optimistic: DailyUpdateItem = {
      ...post,
      id: newId,
      authorId: user?.uid || 'guest-session',
      likesCount: 0,
      commentsCount: 0,
      createdAtLabel: 'Just now',
    };
    setDailyUpdates((prev) => [optimistic, ...prev]);

    if (user) {
      const path = 'dailyUpdates';
      try {
        const mediaSafe =
          post.mediaUrl && !post.mediaUrl.startsWith('data:') ? post.mediaUrl.slice(0, 500) : '';
        const docRef = await addDoc(collection(db, path), {
          authorId: user.uid,
          authorName: (user.displayName || post.authorName).slice(0, 80),
          authorCity: post.authorCity.slice(0, 60),
          postType: post.postType,
          caption: post.caption.slice(0, 800),
          setupSummary: post.setupSummary.slice(0, 240),
          ...(mediaSafe ? { mediaUrl: mediaSafe } : {}),
          tags: post.tags.slice(0, 6),
          visibility: 'public',
          likesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setDailyUpdates((prev) => prev.map((p) => (p.id === newId ? { ...p, id: docRef.id } : p)));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleLikePost = (postId: string) => {
    const likedPost = dailyUpdates.find((p) => p.id === postId);
    if (likedPost) {
      trackSignal({
        type: 'like_post',
        label: `Liked BTS by ${likedPost.authorName}`,
        cities: [likedPost.authorCity],
        tags: likedPost.tags,
        department: 'daily-feed',
      });
    }
    setDailyUpdates((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likesCount: p.likesCount + 1 } : p)),
    );
    if (user && !postId.startsWith('bts-')) {
      void updateDoc(doc(db, 'dailyUpdates', postId), {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleAddCreatorTool = async (
    tool: Omit<CreatorToolItem, 'id' | 'savesCount' | 'createdAtLabel'>,
  ) => {
    const newId = `tool-${Date.now()}`;
    const optimistic: CreatorToolItem = {
      ...tool,
      id: newId,
      authorId: user?.uid || 'guest-session',
      savesCount: 0,
      createdAtLabel: 'Just now',
    };
    setCreatorTools((prev) => [optimistic, ...prev]);
    trackSignal({
      type: 'tag_tool',
      label: `Tagged ${tool.name}`,
      toolCategories: [tool.category],
      tags: tool.tags,
      department: activeDept,
    });

    if (user) {
      const path = 'creatorTools';
      try {
        const docRef = await addDoc(collection(db, path), {
          authorId: user.uid,
          authorName: (user.displayName || tool.authorName).slice(0, 80),
          name: tool.name.slice(0, 100),
          category: tool.category,
          trackTitle: tool.trackTitle.slice(0, 120),
          description: tool.description.slice(0, 500),
          resourceUrl: tool.resourceUrl.slice(0, 400),
          priceLabel: tool.priceLabel.slice(0, 40),
          tags: tool.tags.slice(0, 6),
          visibility: 'public',
          savesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCreatorTools((prev) => prev.map((t) => (t.id === newId ? { ...t, id: docRef.id } : t)));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleSaveTool = (toolId: string) => {
    const saved = creatorTools.find((t) => t.id === toolId);
    if (saved) {
      trackSignal({
        type: 'save_tool',
        label: `Saved ${saved.name}`,
        toolCategories: [saved.category],
        tags: saved.tags,
        department: activeDept,
      });
    }
    setCreatorTools((prev) =>
      prev.map((t) => (t.id === toolId ? { ...t, savesCount: t.savesCount + 1 } : t)),
    );
    if (user && !toolId.startsWith('tool-')) {
      void updateDoc(doc(db, 'creatorTools', toolId), {
        savesCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleAskQuestion = async (toolId: string, question: string) => {
    const tempId = `q-${Date.now()}`;
    const displayName = (user?.displayName || 'Independent Creator').slice(0, 80);
    const optimistic: ToolQuestionItem = {
      id: tempId,
      toolId,
      authorId: user?.uid || 'guest-session',
      authorName: displayName,
      question: question.slice(0, 500),
      createdAtLabel: 'Just now',
    };
    setQuestionsByTool((prev) => ({
      ...prev,
      [toolId]: [...(prev[toolId] ?? []), optimistic],
    }));

    if (user && !toolId.startsWith('tool-')) {
      const path = `creatorTools/${toolId}/questions`;
      try {
        const docRef = await addDoc(collection(db, 'creatorTools', toolId, 'questions'), {
          toolId,
          authorId: user.uid,
          authorName: displayName,
          question: question.slice(0, 500),
          visibility: 'public',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setQuestionsByTool((prev) => ({
          ...prev,
          [toolId]: (prev[toolId] ?? []).map((q) => (q.id === tempId ? { ...q, id: docRef.id } : q)),
        }));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleAnswerQuestion = async (toolId: string, questionId: string, answer: string) => {
    const responder = (user?.displayName || 'Independent Creator').slice(0, 80);
    setQuestionsByTool((prev) => ({
      ...prev,
      [toolId]: (prev[toolId] ?? []).map((q) =>
        q.id === questionId
          ? {
              ...q,
              answer: answer.slice(0, 800),
              answeredByName: responder,
              answeredAtLabel: 'Just now',
            }
          : q,
      ),
    }));

    if (user && !toolId.startsWith('tool-') && !questionId.startsWith('q-')) {
      const path = `creatorTools/${toolId}/questions/${questionId}`;
      try {
        await updateDoc(doc(db, 'creatorTools', toolId, 'questions', questionId), {
          answer: answer.slice(0, 800),
          answeredByName: responder,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  };

  const handleSubmitRelease = async (payload: {
    title: string;
    releaseType: 'Single' | 'EP' | 'Album';
    isrc: string;
    upc: string;
    masterOwner: string;
    publisher: string;
    proAffiliation: 'SAMRO' | 'CAPASSO' | 'SAMPRA' | 'Independent';
  }) => {
    if (!user) return;
    const path = 'releases';
    try {
      await addDoc(collection(db, path), {
        authorId: user.uid,
        title: payload.title,
        releaseType: payload.releaseType,
        isrc: payload.isrc,
        upc: payload.upc,
        masterOwner: payload.masterOwner,
        publisher: payload.publisher,
        proAffiliation: payload.proAffiliation,
        status: 'draft',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const navigateTo = (dept: DepartmentId, contextQuery = '') => {
    if (dept !== activeDept && activeDept !== 'artist-profile') {
      setPreviousDept(activeDept);
    }
    setActiveDept(dept);
    if (dept === 'creator-gear') {
      setGearSearchContext(contextQuery);
    }
    trackSignal({
      type: contextQuery ? 'search_query' : 'visit_dept',
      label: contextQuery ? `Explored "${contextQuery}"` : `Opened ${dept.replace('-', ' ')}`,
      department: dept,
      text: contextQuery || undefined,
    });
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenArtistProfile = (artistNameOrId: string) => {
    const byId = SEED_ARTIST_PROFILES.find((a) => a.id === artistNameOrId);
    const resolved = byId || findArtistProfile(artistNameOrId);
    if (resolved) {
      if (activeDept !== 'artist-profile') {
        setPreviousDept(activeDept);
      }
      setSelectedArtistId(resolved.id);
      setActiveDept('artist-profile');
      trackSignal({
        type: 'view_artist',
        label: `Viewed ${resolved.name}`,
        genres: resolved.genres,
        cities: [resolved.city],
        department: 'artist-profile',
      });
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigateTo('creator-gear', artistNameOrId);
    }
  };

  const handleApplySuggestion = (suggestion: AdaptiveSuggestion) => {
    trackSignal({
      type: 'accept_suggestion',
      label: `Accepted: ${suggestion.title}`,
      department: suggestion.targetDept,
      text: `${suggestion.title} ${suggestion.subtitle}`,
    });
    if (suggestion.kind === 'track' && suggestion.targetId) {
      const target = tracks.find((t) => t.id === suggestion.targetId);
      if (target) {
        handlePlayTrack(target);
        return;
      }
    }
    if (suggestion.kind === 'artist' && suggestion.targetId) {
      handleOpenArtistProfile(suggestion.targetId);
      return;
    }
    navigateTo(suggestion.targetDept as DepartmentId, suggestion.targetQuery ?? '');
  };

  const handleOpenAssistant = (seedPrompt = '') => {
    setAssistantSeedPrompt(seedPrompt);
    setAssistantOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-[#F4F3EE] flex flex-col pb-20">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#0A0B0E]/95 backdrop-blur-md border-b border-[#1E222D] px-4 lg:px-6 h-14 lg:h-16 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle studio departments menu"
            className="lg:hidden p-2 rounded-lg bg-[#12141A] border border-[#242834] text-[#F4F3EE] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="font-display text-lg font-bold tracking-tight text-[#F4F3EE] whitespace-nowrap shrink-0"
          >
            PowerDev <span className="text-[#F2B705]">Hub</span>
          </a>
        </div>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-[#9CA3AF]">
          {[
            { id: 'home', label: 'Home' },
            { id: 'daily-feed', label: 'Daily Feed' },
            { id: 'creator-gear', label: 'Toolkit' },
            { id: 'ai-agents', label: 'AI Agents' },
            { id: 'music-studio', label: 'Music Studio' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id as DepartmentId)}
              className={`hover:text-[#F4F3EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                activeDept === item.id
                  ? 'text-[#F2B705] border-b border-[#F2B705]'
                  : 'text-[#9CA3AF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => {
                clearWorkspaceAccessToken();
                setWorkspaceToken(null);
                void signOutAccount();
              }}
              className="px-3.5 py-2 text-xs font-medium bg-[#161922] border border-[#242834] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="max-w-[120px] truncate">{user.displayName || 'Creator'}</span>
              <LogOut className="w-3.5 h-3.5 text-[#9CA3AF]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="px-4 py-2 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {authError && (
        <div role="alert" className="bg-[#E11D48]/15 border-b border-[#E11D48]/40 px-6 py-2 text-xs text-[#FDA4AF] text-center">
          {authError}
        </div>
      )}

      {/* Workspace Body: Left Department Rail + Main Viewport */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        <aside
          aria-label="Ecosystem departments"
          className={`${
            mobileMenuOpen ? 'fixed inset-y-16 left-0 z-30 block w-64 bg-[#0A0B0E]' : 'hidden'
          } lg:block lg:w-60 shrink-0 border-r border-[#1E222D] p-4 space-y-6 overflow-y-auto`}
        >
          {DEPARTMENT_GROUPS.map((group) => (
            <div key={group.heading} className="space-y-1.5">
              <p className="px-2.5 text-xs font-medium text-[#6B7280]">{group.heading}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeDept === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#161922] text-[#F2B705] border border-[#242834]'
                          : 'text-[#A5A9B6] hover:text-[#F4F3EE] hover:bg-[#12141A]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-8">
          {activeDept === 'home' && (
            <HomeSection
              tracks={tracks}
              dailyUpdates={dailyUpdates}
              creatorTools={creatorTools}
              currentTrackId={currentTrack?.id ?? null}
              isPlaying={isPlaying}
              userName={user?.displayName || 'Independent Creator'}
              onPlayTrack={handlePlayTrack}
              onNavigate={navigateTo}
              onOpenArtistProfile={handleOpenArtistProfile}
              onAddTool={handleAddCreatorTool}
              onSaveTool={handleSaveTool}
              adaptiveSuggestions={adaptiveSuggestions}
              topInterests={topInterests}
              onApplySuggestion={handleApplySuggestion}
              onOpenAssistant={handleOpenAssistant}
            />
          )}

          {activeDept === 'ai-agents' && (
            <StudioAgentsSection
              onNavigateToolkit={() => navigateTo('creator-gear', '')}
              onOpenMainAssistant={handleOpenAssistant}
              topInterests={topInterests}
              totalSignals={interestProfile.totalInteractions}
            />
          )}

          {activeDept === 'artist-profile' && (
            <ArtistProfileSection
              artistId={selectedArtistId}
              tracks={tracks}
              dailyUpdates={dailyUpdates}
              tools={creatorTools}
              questionsByTool={questionsByTool}
              currentTrackId={currentTrack?.id ?? null}
              isPlaying={isPlaying}
              userName={user?.displayName || 'Independent Creator'}
              isSignedIn={Boolean(user)}
              onSelectArtist={setSelectedArtistId}
              onBack={() => navigateTo(previousDept)}
              onPlayTrack={handlePlayTrack}
              onAddTool={handleAddCreatorTool}
              onSaveTool={handleSaveTool}
              onAskQuestion={handleAskQuestion}
              onAnswerQuestion={handleAnswerQuestion}
              onDiscoverAllGear={() => navigateTo('creator-gear', '')}
            />
          )}

          {activeDept === 'daily-feed' && (
            <DailyFeedSection
              posts={dailyUpdates}
              userName={user?.displayName || 'Independent Creator'}
              isSignedIn={Boolean(user)}
              onCreatePost={handleCreateDailyPost}
              onLikePost={handleLikePost}
              onOpenArtistProfile={handleOpenArtistProfile}
            />
          )}

          {activeDept === 'creator-gear' && (
            <CreatorWorkspaceSection
              key={gearSearchContext || 'all'}
              tools={creatorTools}
              questionsByTool={questionsByTool}
              trackTitles={tracks.map((t) => t.title)}
              initialSearchQuery={gearSearchContext}
              userName={user?.displayName || 'Independent Creator'}
              isSignedIn={Boolean(user)}
              onAddTool={handleAddCreatorTool}
              onSaveTool={handleSaveTool}
              onAskQuestion={handleAskQuestion}
              onAnswerQuestion={handleAnswerQuestion}
              onOpenArtistProfile={handleOpenArtistProfile}
            />
          )}

          {activeDept === 'music-studio' && (
            <MusicStudioSection
              userName={user?.displayName || 'Independent Creator'}
              onSaveGeneratedTrack={(newTrack) => {
                const fullTrack: CatalogTrack = {
                  ...newTrack,
                  id: `trk-${Date.now()}`,
                  plays: 1,
                  likes: 1,
                  usedGearCount: 0,
                };
                setTracks((prev) => [fullTrack, ...prev]);
                handlePlayTrack(fullTrack);
              }}
            />
          )}

          {(activeDept === 'video-studio' ||
            activeDept === 'graphics-studio' ||
            activeDept === 'writers-room') && (
            <VisualAndWritersSection mode={activeDept} />
          )}

          {activeDept === 'workspace' && (
            <WorkspaceHubSection
              user={user}
              accessToken={workspaceToken}
              isAuthBusy={workspaceAuthBusy}
              authNotice={workspaceAuthNotice}
              onConnectGoogle={handleSignIn}
              onTokenExpired={() => {
                clearWorkspaceAccessToken();
                setWorkspaceToken(null);
              }}
            />
          )}

          {(activeDept === 'community' ||
            activeDept === 'distribution' ||
            activeDept === 'copyright' ||
            activeDept === 'licensing' ||
            activeDept === 'marketing' ||
            activeDept === 'academy' ||
            activeDept === 'events' ||
            activeDept === 'marketplace' ||
            activeDept === 'news' ||
            activeDept === 'dashboard') && (
            <RightsAndBusinessSection
              section={activeDept}
              userName={user?.displayName || 'Independent Creator'}
              userEmail={user?.email || ''}
              isSignedIn={Boolean(user)}
              onSubmitRelease={handleSubmitRelease}
            />
          )}
        </main>
      </div>

      <footer className="border-t border-[#1E222D] py-6 px-6 text-center text-xs text-[#6B7280]">
        PowerDev Music &amp; Entertainment Hub &copy; {new Date().getFullYear()} · Create. Produce. Protect. Publish. Promote. Profit.
      </footer>

      <GlobalAiAssistant
        isOpen={assistantOpen}
        onToggleOpen={setAssistantOpen}
        activeDept={activeDept}
        currentTrackTitle={currentTrack?.title ?? null}
        profile={interestProfile}
        topInterests={topInterests}
        suggestions={adaptiveSuggestions}
        adaptiveEnabled={adaptiveEnabled}
        onToggleAdaptive={() => setAdaptiveEnabled((v) => !v)}
        onResetProfile={() => setInterestProfile(createEmptyInterestProfile())}
        onApplySuggestion={handleApplySuggestion}
        onLogPrompt={(text) =>
          trackSignal({
            type: 'agent_prompt',
            label: `Asked: ${text.slice(0, 42)}`,
            department: activeDept,
            text,
          })
        }
        seedPrompt={assistantSeedPrompt}
        onClearSeedPrompt={() => setAssistantSeedPrompt('')}
      />

      <AudioTransportBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        elapsedSec={elapsedSec}
        onTogglePlay={() => {
          if (currentTrack) handlePlayTrack(currentTrack);
        }}
        onStop={() => {
          studioAudio.stop();
          setIsPlaying(false);
          setElapsedSec(0);
        }}
        onOpenGearStack={(trackTitle) => navigateTo('creator-gear', trackTitle)}
        onOpenStudio={() => navigateTo('music-studio')}
      />
    </div>
  );
}
