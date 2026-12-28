import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { MotionConfig } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Check,
  FolderKanban,
  Link2,
  LogOut,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ActionToast, type ToastAction } from './components/ActionToast';
import { ActivityView } from './components/ActivityView';
import { Avatar } from './components/Avatar';
import { BoardColumn } from './components/BoardColumn';
import { BoardProgressBar } from './components/BoardProgressBar';
import { BoardSettingsDrawer } from './components/BoardSettingsDrawer';
import { BoardSwitcherModal } from './components/BoardSwitcherModal';
import { BulkActionBar } from './components/BulkActionBar';
import { CalendarView } from './components/CalendarView';
import { CommandPalette } from './components/CommandPalette';
import { ExportMenu } from './components/ExportMenu';
import { FilterBar } from './components/FilterBar';
import { GuidedTour } from './components/GuidedTour';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { ListView } from './components/ListView';
import { MembersView } from './components/MembersView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ShareModal } from './components/ShareModal';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { TopBar, type AppView } from './components/TopBar';
import { WidgetPreviewView } from './components/WidgetPreviewView';
import {
  addTaskCommentInFirestore,
  commitReorderInFirestore,
  createBoardInFirestore,
  createTaskInFirestore,
  deleteBoardInFirestore,
  deleteTaskCommentInFirestore,
  deleteTaskInFirestore,
  fetchBoard,
  fetchBoardMember,
  joinOpenBoard,
  removeBoardMember,
  setTaskArchivedInFirestore,
  subscribeBoard,
  subscribeBoardActivity,
  subscribeBoardMembers,
  subscribeBoardTasks,
  subscribeTaskComments,
  subscribeUserBoardRefs,
  syncPrivateUserInfo,
  updateBoardSettings,
  updateTaskInFirestore,
} from './lib/boardService';
import {
  auth,
  googleProvider,
  isPermissionDeniedError,
  isQuotaExceededError,
  testConnection,
} from './lib/firebase';
import type {
  Board,
  BoardActivity,
  BoardMember,
  BoardRef,
  BoardTask,
  LinkAccess,
  SortMode,
  SubtaskItem,
  TaskCategory,
  TaskComment,
  TaskFilterState,
  TaskPriority,
  TaskStatus,
} from './types/board';
import { BOARD_COLUMNS, FIELD_LIMITS } from './types/board';
import { triggerBoardExport, type ExportFormat } from './utils/boardExport';
import {
  BOARD_THEMES,
  applyThemeToDocument,
  formatTaskClipboardText,
  isDarkTheme,
  persistTheme,
  readStoredTheme,
  shouldIgnoreGlobalShortcut,
  toggleDayNightTheme,
  type BoardTheme,
} from './utils/theme';
import type { CommandItem } from './utils/commandPalette';
import {
  buildPreviewShareUrl,
  createPreviewRoomId,
  createSimulatedTeammateUpdate,
  getPreviewRoomStorageKey,
  loadPreviewRoomSnapshot,
  PREVIEW_ROOM_PARAM,
  readPreviewRoomFromSearch,
  savePreviewRoomSnapshot,
  type PreviewSyncPayload,
} from './utils/previewSync';
import { hasSeenTour, markTourSeen } from './utils/tour';
import { getSignInErrorMessage } from './utils/authErrors';
import { getNextToggleStatus } from './utils/widget';
import {
  STATUS_LABELS,
  buildShareUrl,
  computeReorder,
  createSafeId,
  duplicateTaskDraft,
  filterTasks,
  getArchivedTasks,
  getBoardProgress,
  getNextPositionForColumn,
  getUniqueAssignees,
  groupTasksByStatus,
  hasActiveFilters,
  readBoardIdFromSearch,
  readViewStateFromSearch,
  sortTasks,
  validateBoardTitle,
} from './utils/boardLogic';
import {
  DEMO_BOARD_ID,
  createDemoActivity,
  createDemoBoard,
  createDemoComments,
  createDemoMembers,
  createDemoTasks,
} from './utils/demoData';

type BoardLoadStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'needs_join'
  | 'restricted'
  | 'not_found'
  | 'no_boards';

export default function App() {
  const initialViewState = useMemo(() => readViewStateFromSearch(window.location.search), []);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>(() => {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    if (
      viewParam === 'widget' ||
      viewParam === 'calendar' ||
      viewParam === 'list' ||
      viewParam === 'activity' ||
      viewParam === 'members'
    ) {
      return viewParam;
    }
    return 'board';
  });
  const [requestedBoardId, setRequestedBoardId] = useState<string | null>(() =>
    readBoardIdFromSearch(window.location.search)
  );
  const [dismissSharedSignInGate, setDismissSharedSignInGate] = useState(false);

  // Authenticated Firestore state
  const [boardRefs, setBoardRefs] = useState<BoardRef[]>([]);
  const [boardRefsLoaded, setBoardRefsLoaded] = useState(false);
  const [boardLoadStatus, setBoardLoadStatus] = useState<BoardLoadStatus>('idle');
  const [pendingJoinBoard, setPendingJoinBoard] = useState<Board | null>(null);
  const [joiningBoard, setJoiningBoard] = useState(false);

  const [cloudBoard, setCloudBoard] = useState<Board | null>(null);
  const [cloudMembers, setCloudMembers] = useState<BoardMember[]>([]);
  const [cloudTasks, setCloudTasks] = useState<BoardTask[]>([]);
  const [cloudActivity, setCloudActivity] = useState<BoardActivity[]>([]);
  const [cloudComments, setCloudComments] = useState<TaskComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);

  // First-board onboarding form
  const [firstBoardTitle, setFirstBoardTitle] = useState('Team Launch Board');
  const [firstBoardSeed, setFirstBoardSeed] = useState(true);
  const [creatingFirstBoard, setCreatingFirstBoard] = useState(false);

  // Unique preview room ID & local preview state (signed out only, synced across tabs!)
  const [previewRoomId, setPreviewRoomId] = useState<string>(
    () => readPreviewRoomFromSearch(window.location.search) ?? createPreviewRoomId()
  );
  const initialRoomSnapshot = useMemo(
    () => loadPreviewRoomSnapshot(previewRoomId),
    [previewRoomId]
  );
  const [previewBoard, setPreviewBoard] = useState<Board>(
    () => initialRoomSnapshot?.board ?? createDemoBoard()
  );
  const [previewMembers] = useState<BoardMember[]>(() => createDemoMembers());
  const [previewTasks, setPreviewTasks] = useState<BoardTask[]>(
    () => initialRoomSnapshot?.tasks ?? createDemoTasks()
  );
  const [previewComments, setPreviewComments] = useState<Record<string, TaskComment[]>>(() =>
    createDemoComments()
  );
  const [previewActivity, setPreviewActivity] = useState<BoardActivity[]>(
    () => initialRoomSnapshot?.activity ?? createDemoActivity()
  );
  const tabSenderIdRef = useRef<string>(createSafeId('tab'));
  const applyingRemoteSyncRef = useRef<boolean>(false);
  const simTickRef = useRef<number>(0);

  // UI controls (initialized from URL params!)
  const [filters, setFilters] = useState<TaskFilterState>(initialViewState.filters);
  const [sortMode, setSortMode] = useState<SortMode>(initialViewState.sortMode);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [boardsModalOpen, setBoardsModalOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const isDirectShortcut =
      (viewParam && viewParam !== 'board') || params.get('action') === 'new';
    return !hasSeenTour() && !isDirectShortcut;
  });
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [theme, setTheme] = useState<BoardTheme>(() => readStoredTheme());
  const [copiedTask, setCopiedTask] = useState<BoardTask | null>(null);
  const [focusedColumn, setFocusedColumn] = useState<TaskStatus | null>(null);
  const [composerSignals, setComposerSignals] = useState<Record<TaskStatus, number>>({
    todo: 0,
    in_progress: 0,
    done: 0,
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<ToastAction | null>(null);
  const [boardLinkCopied, setBoardLinkCopied] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Drag state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [dropTargetTaskId, setDropTargetTaskId] = useState<string | null>(null);
  const draggedTaskRef = useRef<string | null>(null);
  const previewChannelRef = useRef<BroadcastChannel | null>(null);
  const previewSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    persistTheme(theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Honor Android PWA launcher shortcut (?action=new)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'new') {
      setActiveView('board');
      setFocusedColumn('todo');
      setComposerSignals((prev) => ({ ...prev, todo: prev.todo + 1 }));
    }
  }, []);

  const isPreviewMode = !user;

  // Startup connection check & auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setBannerError(null);
      if (nextUser) {
        setAuthError(null);
        setDismissSharedSignInGate(false);
        void syncPrivateUserInfo(nextUser).catch((err) => {
          console.error('Could not sync private user info:', err);
        });
      } else {
        setBoardRefs([]);
        setBoardRefsLoaded(false);
        setCloudBoard(null);
        setCloudMembers([]);
        setCloudTasks([]);
        setCloudActivity([]);
        setCloudComments([]);
        setBoardLoadStatus('idle');
      }
    });
    return unsub;
  }, []);

  // Subscribe to user's board refs when authenticated
  const userUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !userUid) return;
    setBoardRefsLoaded(false);
    const unsub = subscribeUserBoardRefs(
      userUid,
      (refs) => {
        setBoardRefs(refs);
        setBoardRefsLoaded(true);
      },
      (err) => {
        console.error('Board refs error:', err);
        setBoardRefsLoaded(true);
        if (isQuotaExceededError(err)) {
          setBannerError('Daily Firestore quota reached. Usage resets at midnight Pacific.');
        }
      }
    );
    return unsub;
  }, [authReady, userUid]);

  // Keep URL query params synced with active board, filters, and sort mode
  const syncUrlParams = useCallback(
    (boardId: string | null, nextFilters: TaskFilterState, nextSort: SortMode) => {
      const url = new URL(window.location.href);
      if (boardId) {
        url.searchParams.set('board', boardId);
        url.searchParams.delete(PREVIEW_ROOM_PARAM);
      } else {
        url.searchParams.delete('board');
        url.searchParams.set(PREVIEW_ROOM_PARAM, previewRoomId);
      }

      if (nextFilters.search.trim()) url.searchParams.set('q', nextFilters.search.trim().slice(0, 80));
      else url.searchParams.delete('q');

      if (nextFilters.quickFilter !== 'all') url.searchParams.set('qf', nextFilters.quickFilter);
      else url.searchParams.delete('qf');

      if (nextFilters.category !== 'all') url.searchParams.set('cat', nextFilters.category);
      else url.searchParams.delete('cat');

      if (nextFilters.assignee !== 'all') url.searchParams.set('asg', nextFilters.assignee.slice(0, 80));
      else url.searchParams.delete('asg');

      if (nextSort !== 'manual') url.searchParams.set('sort', nextSort);
      else url.searchParams.delete('sort');

      window.history.replaceState({}, '', url.toString());
    },
    [previewRoomId]
  );

  useEffect(() => {
    syncUrlParams(isPreviewMode ? readBoardIdFromSearch(window.location.search) : requestedBoardId, filters, sortMode);
  }, [isPreviewMode, requestedBoardId, filters, sortMode, syncUrlParams]);

  // Cross-tab real-time sync for preview rooms (BroadcastChannel + localStorage fallback)
  useEffect(() => {
    if (!isPreviewMode) return;
    const channelName = `syncboard-room-${previewRoomId}`;
    const storageKey = getPreviewRoomStorageKey(previewRoomId);

    const applyIncoming = (payload: PreviewSyncPayload | null) => {
      if (!payload || payload.roomId !== previewRoomId) return;
      if (payload.senderId === tabSenderIdRef.current) return;
      applyingRemoteSyncRef.current = true;
      setPreviewBoard(payload.board);
      setPreviewTasks(payload.tasks);
      setPreviewActivity(payload.activity);
      if (payload.lastSummary) {
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
        setToastMessage(payload.lastSummary);
        toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
      }
      window.setTimeout(() => {
        applyingRemoteSyncRef.current = false;
      }, 0);
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(channelName);
      previewChannelRef.current = channel;
      channel.onmessage = (event: MessageEvent<PreviewSyncPayload>) => {
        applyIncoming(event.data);
      };
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey || !event.newValue) return;
      try {
        applyIncoming(JSON.parse(event.newValue) as PreviewSyncPayload);
      } catch {
        // Ignore malformed payloads
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      if (previewSaveTimerRef.current !== null) {
        window.clearTimeout(previewSaveTimerRef.current);
        previewSaveTimerRef.current = null;
      }
      channel?.close();
      if (previewChannelRef.current === channel) {
        previewChannelRef.current = null;
      }
      window.removeEventListener('storage', onStorage);
    };
  }, [isPreviewMode, previewRoomId]);

  useEffect(() => {
    if (!isPreviewMode) return;
    if (applyingRemoteSyncRef.current) return;
    const payload: PreviewSyncPayload = {
      roomId: previewRoomId,
      board: previewBoard,
      tasks: previewTasks,
      activity: previewActivity,
      updatedAt: Date.now(),
      senderId: tabSenderIdRef.current,
    };
    previewChannelRef.current?.postMessage(payload);
    if (previewSaveTimerRef.current !== null) {
      window.clearTimeout(previewSaveTimerRef.current);
    }
    previewSaveTimerRef.current = window.setTimeout(() => {
      previewSaveTimerRef.current = null;
      savePreviewRoomSnapshot(payload);
    }, 250);
  }, [isPreviewMode, previewRoomId, previewBoard, previewTasks, previewActivity]);

  // Select default board when authenticated and no explicit ?board= param is set
  useEffect(() => {
    if (!user || !boardRefsLoaded) return;
    if (requestedBoardId) return;
    if (boardRefs.length > 0) {
      setRequestedBoardId(boardRefs[0].boardId);
    } else {
      setBoardLoadStatus('no_boards');
      setCloudBoard(null);
    }
  }, [user, boardRefsLoaded, requestedBoardId, boardRefs]);

  // Load and subscribe to active board in Firestore
  useEffect(() => {
    if (!authReady || !user || !requestedBoardId) return;

    let cancelled = false;
    let unsubBoard: (() => void) | null = null;
    let unsubMembers: (() => void) | null = null;
    let unsubTasks: (() => void) | null = null;
    let unsubActivity: (() => void) | null = null;

    const cleanupSubs = () => {
      unsubBoard?.();
      unsubMembers?.();
      unsubTasks?.();
      unsubActivity?.();
      unsubBoard = null;
      unsubMembers = null;
      unsubTasks = null;
      unsubActivity = null;
    };

    const load = async () => {
      setBoardLoadStatus('loading');
      setPendingJoinBoard(null);
      setBannerError(null);
      try {
        const fetched = await fetchBoard(requestedBoardId);
        if (cancelled) return;
        if (!fetched) {
          setBoardLoadStatus('not_found');
          setCloudBoard(null);
          return;
        }

        const isOwner = fetched.ownerId === user.uid;
        let hasMembership = isOwner;
        if (!isOwner) {
          const memberDoc = await fetchBoardMember(fetched.id, user.uid);
          if (cancelled) return;
          hasMembership = Boolean(memberDoc);
        }

        if (!hasMembership) {
          if (fetched.linkAccess === 'open') {
            setPendingJoinBoard(fetched);
            setBoardLoadStatus('needs_join');
          } else {
            setBoardLoadStatus('restricted');
          }
          return;
        }

        setCloudBoard(fetched);
        setActivityLoading(true);

        unsubBoard = subscribeBoard(
          fetched.id,
          (b) => {
            if (!b) {
              setBoardLoadStatus('not_found');
              setCloudBoard(null);
            } else {
              setCloudBoard(b);
            }
          },
          (err) => {
            if (isQuotaExceededError(err)) {
              setBannerError('Daily Firestore quota reached. Usage resets at midnight Pacific.');
            } else if (isPermissionDeniedError(err)) {
              setBoardLoadStatus('restricted');
            }
          }
        );

        unsubMembers = subscribeBoardMembers(
          fetched.id,
          (members) => setCloudMembers(members),
          (err) => console.error('Members listener error:', err)
        );

        unsubTasks = subscribeBoardTasks(
          fetched.id,
          (tasks) => setCloudTasks(tasks),
          (err) => {
            if (isQuotaExceededError(err)) {
              setBannerError('Daily Firestore quota reached. Usage resets at midnight Pacific.');
            } else {
              setBannerError('Live task sync paused due to a permissions or network error.');
            }
          }
        );

        unsubActivity = subscribeBoardActivity(
          fetched.id,
          (items) => {
            setCloudActivity(items);
            setActivityLoading(false);
          },
          () => setActivityLoading(false)
        );

        setBoardLoadStatus('ready');
      } catch (err) {
        if (cancelled) return;
        if (isQuotaExceededError(err)) {
          setBannerError('Daily Firestore quota reached. Usage resets at midnight Pacific.');
        } else {
          setBannerError('Unable to load this board right now. Please try again.');
        }
        setBoardLoadStatus('restricted');
      }
    };

    void load();

    return () => {
      cancelled = true;
      cleanupSubs();
    };
  }, [authReady, user, requestedBoardId]);

  // Live comments listener only when a task drawer is open in cloud mode
  const cloudBoardId = cloudBoard?.id ?? null;
  useEffect(() => {
    if (isPreviewMode || !userUid || !cloudBoardId || !selectedTaskId) {
      setCloudComments([]);
      setCommentsLoading(false);
      return;
    }
    setCommentsLoading(true);
    const unsub = subscribeTaskComments(
      cloudBoardId,
      selectedTaskId,
      (items) => {
        setCloudComments(items);
        setCommentsLoading(false);
      },
      (err) => {
        console.error('Comments listener error:', err);
        setCommentsLoading(false);
      }
    );
    return unsub;
  }, [isPreviewMode, userUid, cloudBoardId, selectedTaskId]);

  const activeBoard = isPreviewMode ? previewBoard : cloudBoard;
  const activeMembers = isPreviewMode ? previewMembers : cloudMembers;
  const activeTasks = isPreviewMode ? previewTasks : cloudTasks;
  const activeActivity = isPreviewMode ? previewActivity : cloudActivity;
  const isOwner = isPreviewMode
    ? false
    : Boolean(user && activeBoard && activeBoard.ownerId === user.uid);

  const currentActorName = user
    ? user.displayName?.trim() || user.email?.split('@')[0] || 'Teammate'
    : 'Hannah Lin';

  const currentActorUid = user ? user.uid : 'demo_owner';

  const nonArchivedTasks = useMemo(
    () => activeTasks.filter((t) => !t.archived),
    [activeTasks]
  );
  const archivedTasks = useMemo(() => getArchivedTasks(activeTasks), [activeTasks]);
  const progress = useMemo(() => getBoardProgress(activeTasks), [activeTasks]);

  const filteredActiveTasks = useMemo(
    () => filterTasks(nonArchivedTasks, filters, currentActorUid, currentActorName),
    [nonArchivedTasks, filters, currentActorUid, currentActorName]
  );

  const groupedTasks = useMemo(
    () => groupTasksByStatus(filteredActiveTasks, sortMode),
    [filteredActiveTasks, sortMode]
  );

  const sortedListTasks = useMemo(
    () => sortTasks(filteredActiveTasks, sortMode),
    [filteredActiveTasks, sortMode]
  );

  const assignees = useMemo(() => getUniqueAssignees(activeTasks), [activeTasks]);
  const selectedTask = useMemo(
    () => activeTasks.find((t) => t.id === selectedTaskId) ?? null,
    [activeTasks, selectedTaskId]
  );
  const activeComments = selectedTask
    ? isPreviewMode
      ? previewComments[selectedTask.id] ?? []
      : cloudComments
    : [];

  const shareUrl = useMemo(() => {
    if (isPreviewMode) {
      return buildPreviewShareUrl(
        window.location.origin,
        window.location.pathname,
        previewRoomId,
        filters,
        sortMode
      );
    }
    const boardId = activeBoard?.id ?? DEMO_BOARD_ID;
    return buildShareUrl(window.location.origin, window.location.pathname, boardId, filters, sortMode);
  }, [isPreviewMode, previewRoomId, activeBoard?.id, filters, sortMode]);

  // Auth actions
  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setShareOpen(false);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      console.error('Google sign-in failed:', code, err);
      const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
      setAuthError(getSignInErrorMessage(code, hostname));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setRequestedBoardId(null);
      setActiveView('board');
      setSelectedTaskId(null);
    } catch {
      setBannerError('Could not sign out. Please refresh the page.');
    }
  };

  // Board management
  const handleCreateBoard = async (input: {
    title: string;
    description: string;
    linkAccess: LinkAccess;
    seedSamples: boolean;
  }) => {
    if (!user) return;
    const boardId = await createBoardInFirestore(user, input);
    setRequestedBoardId(boardId);
    setActiveView('board');
  };

  const handleCreateFirstBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateBoardTitle(firstBoardTitle);
    if (err) {
      setBannerError(err);
      return;
    }
    setCreatingFirstBoard(true);
    setBannerError(null);
    try {
      await handleCreateBoard({
        title: firstBoardTitle.trim(),
        description: 'Shared team tracker for upcoming tasks and status updates.',
        linkAccess: 'open',
        seedSamples: firstBoardSeed,
      });
    } catch {
      setBannerError('Could not create your board. Please try again.');
    } finally {
      setCreatingFirstBoard(false);
    }
  };

  const handleJoinPendingBoard = async () => {
    if (!user || !pendingJoinBoard) return;
    setJoiningBoard(true);
    setBannerError(null);
    try {
      await joinOpenBoard(user, pendingJoinBoard);
      const boardId = pendingJoinBoard.id;
      setPendingJoinBoard(null);
      setRequestedBoardId(null);
      window.setTimeout(() => {
        setRequestedBoardId(boardId);
      }, 0);
    } catch {
      setBannerError('Could not join this board. Link sharing may have been restricted.');
    } finally {
      setJoiningBoard(false);
    }
  };

  const handleSaveBoardSettings = async (updates: {
    title: string;
    description: string;
    wipLimit: number;
    linkAccess: LinkAccess;
  }) => {
    if (isPreviewMode) {
      setPreviewBoard((prev) => ({ ...prev, ...updates, updatedAt: Date.now() }));
      return;
    }
    if (!user || !cloudBoard || !isOwner) return;
    await updateBoardSettings(cloudBoard.id, user.uid, updates);
  };

  const handleDeleteBoard = async () => {
    if (isPreviewMode || !user || !cloudBoard || !isOwner) return;
    await deleteBoardInFirestore(cloudBoard.id, user.uid);
    setSelectedTaskId(null);
    setRequestedBoardId(null);
    setActiveView('board');
  };

  const handleExportBoard = (format: ExportFormat) => {
    if (!activeBoard) return;
    triggerBoardExport(activeBoard, activeTasks, format);
  };

  const handleUpdateLinkAccess = async (access: LinkAccess) => {
    if (isPreviewMode) {
      setPreviewBoard((prev) => ({ ...prev, linkAccess: access, updatedAt: Date.now() }));
      return;
    }
    if (!user || !cloudBoard || !isOwner) return;
    try {
      await updateBoardSettings(cloudBoard.id, user.uid, { linkAccess: access });
    } catch {
      setBannerError('Could not update sharing settings.');
    }
  };

  const handleRemoveMember = async (memberUid: string) => {
    if (isPreviewMode || !user || !cloudBoard) return;
    try {
      await removeBoardMember(cloudBoard.id, memberUid);
      if (memberUid === user.uid) {
        setRequestedBoardId(null);
      }
    } catch {
      setBannerError('Could not remove member from board.');
    }
  };

  // Activity helper for preview mode
  const pushPreviewActivity = (
    taskId: string,
    taskTitle: string,
    action: BoardActivity['action'],
    detail: string
  ) => {
    setPreviewActivity((prev) => [
      {
        id: createSafeId('act'),
        boardId: DEMO_BOARD_ID,
        taskId,
        taskTitle,
        actorUid: currentActorUid,
        actorName: currentActorName,
        action,
        detail,
        createdAt: Date.now(),
      },
      ...prev.slice(0, 39),
    ]);
  };

  // Task CRUD
  const handleCreateTask = async (input: {
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: TaskCategory;
    dueDate?: string;
  }) => {
    const position = getNextPositionForColumn(activeTasks, input.status);
    if (isPreviewMode) {
      const now = Date.now();
      const newTask: BoardTask = {
        id: createSafeId('tsk'),
        boardId: previewBoard.id,
        title: input.title,
        description: '',
        status: input.status,
        priority: input.priority,
        category: input.category,
        assigneeUid: currentActorUid,
        assigneeName: currentActorName,
        dueDate: input.dueDate ?? '',
        position,
        blocked: false,
        blockedReason: '',
        archived: false,
        subtasks: [],
        createdBy: currentActorUid,
        updatedBy: currentActorUid,
        updatedByName: currentActorName,
        createdAt: now,
        updatedAt: now,
      };
      setPreviewTasks((prev) => [...prev, newTask]);
      pushPreviewActivity(newTask.id, newTask.title, 'created', `Added to ${STATUS_LABELS[input.status]}`);
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await createTaskInFirestore(cloudBoard.id, user, {
        ...input,
        assigneeUid: '',
        assigneeName: '',
        dueDate: input.dueDate ?? '',
        description: '',
        position,
      });
    } catch (err) {
      setBannerError(
        isQuotaExceededError(err)
          ? 'Daily Firestore quota reached. Usage resets at midnight Pacific.'
          : 'Could not save task. Please check your connection and try again.'
      );
      throw err;
    }
  };

  const handleMoveTask = async (
    taskId: string,
    targetStatus: TaskStatus,
    targetIndex?: number
  ) => {
    const moving = activeTasks.find((t) => t.id === taskId);
    if (!moving) return;

    const { nextTasks, changedTasks } = computeReorder(
      activeTasks,
      taskId,
      targetStatus,
      targetIndex
    );
    if (changedTasks.length === 0) return;

    const prevSnapshot = { status: moving.status, position: moving.position };

    if (isPreviewMode) {
      setPreviewTasks(nextTasks);
      if (moving.status !== targetStatus) {
        pushPreviewActivity(
          moving.id,
          moving.title,
          'moved',
          `Moved from ${STATUS_LABELS[moving.status]} to ${STATUS_LABELS[targetStatus]}`
        );
        showToast(`Moved to ${STATUS_LABELS[targetStatus]}`, {
          label: 'Undo',
          onClick: () => {
            setPreviewTasks((prev) =>
              prev.map((item) =>
                item.id === moving.id
                  ? { ...item, status: prevSnapshot.status, position: prevSnapshot.position }
                  : item
              )
            );
            setToastMessage(null);
            setToastAction(null);
          },
        });
      }
      return;
    }

    if (!user || !cloudBoard) return;
    const rollback = cloudTasks;
    setCloudTasks(nextTasks);
    if (moving.status !== targetStatus) {
      showToast(`Moved to ${STATUS_LABELS[targetStatus]}`, {
        label: 'Undo',
        onClick: () => {
          void handleMoveTask(moving.id, prevSnapshot.status);
          setToastMessage(null);
          setToastAction(null);
        },
      });
    }
    try {
      await commitReorderInFirestore(
        cloudBoard.id,
        user,
        changedTasks,
        moving.title,
        moving.status,
        targetStatus,
        moving.id
      );
    } catch (err) {
      setCloudTasks(rollback);
      setToastMessage(null);
      setToastAction(null);
      setBannerError(
        isQuotaExceededError(err)
          ? 'Daily Firestore quota reached. Usage resets at midnight Pacific.'
          : 'Could not move task. Changes were reverted.'
      );
    }
  };

  const handleSaveTaskDetail = async (
    task: BoardTask,
    updates: {
      title: string;
      description: string;
      status: TaskStatus;
      priority: TaskPriority;
      category: TaskCategory;
      assigneeUid: string;
      assigneeName: string;
      dueDate: string;
      blocked: boolean;
      blockedReason: string;
      archived: boolean;
      subtasks: SubtaskItem[];
    }
  ) => {
    const nextPosition =
      updates.status !== task.status
        ? getNextPositionForColumn(activeTasks, updates.status)
        : task.position;

    if (isPreviewMode) {
      setPreviewTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? {
                ...item,
                ...updates,
                position: nextPosition,
                updatedBy: currentActorUid,
                updatedByName: currentActorName,
                updatedAt: Date.now(),
              }
            : item
        )
      );
      pushPreviewActivity(
        task.id,
        updates.title,
        updates.status !== task.status ? 'moved' : 'updated',
        updates.status !== task.status
          ? `Moved from ${STATUS_LABELS[task.status]} to ${STATUS_LABELS[updates.status]}`
          : updates.blocked
            ? 'Updated details (marked blocked)'
            : 'Updated task details'
      );
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await updateTaskInFirestore(cloudBoard.id, user, task.id, task.status, {
        ...updates,
        position: nextPosition,
      });
    } catch (err) {
      setBannerError(
        isQuotaExceededError(err)
          ? 'Daily Firestore quota reached. Usage resets at midnight Pacific.'
          : 'Could not save task changes. Please try again.'
      );
      throw err;
    }
  };

  const handleDuplicateTask = async (task: BoardTask) => {
    const position = getNextPositionForColumn(activeTasks, task.status);
    if (isPreviewMode) {
      const dup = duplicateTaskDraft(
        task,
        createSafeId('tsk'),
        currentActorUid,
        currentActorName,
        position
      );
      setPreviewTasks((prev) => [...prev, dup]);
      pushPreviewActivity(dup.id, dup.title, 'duplicated', `Copied into ${STATUS_LABELS[dup.status]}`);
      return;
    }

    if (!user || !cloudBoard) return;
    const draft = duplicateTaskDraft(
      task,
      createSafeId('tsk'),
      user.uid,
      currentActorName,
      position
    );
    await createTaskInFirestore(
      cloudBoard.id,
      user,
      {
        title: draft.title,
        description: draft.description,
        status: draft.status,
        priority: draft.priority,
        category: draft.category,
        assigneeUid: draft.assigneeUid,
        assigneeName: draft.assigneeName,
        dueDate: draft.dueDate,
        blocked: draft.blocked,
        blockedReason: draft.blockedReason,
        subtasks: draft.subtasks,
        position: draft.position,
      },
      'duplicated',
      `Copied into ${STATUS_LABELS[draft.status]}`
    );
  };

  const showToast = useCallback((message: string, action?: ToastAction | null) => {
    setToastMessage(message);
    setToastAction(action ?? null);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    const delay = action ? 6000 : 2400;
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      setToastAction(null);
    }, delay);
  }, []);

  const handleToggleDayNight = useCallback(() => {
    setTheme((prev) => {
      const next = toggleDayNightTheme(prev);
      const label = BOARD_THEMES.find((option) => option.id === next)?.name ?? next;
      showToast(`Switched to ${label}`);
      return next;
    });
  }, [showToast]);

  const handleInlineUpdateTask = async (
    task: BoardTask,
    patch: { title?: string; dueDate?: string }
  ) => {
    const prevTitle = task.title;
    const prevDueDate = task.dueDate;
    await handleSaveTaskDetail(task, {
      title: patch.title ?? task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      category: task.category,
      assigneeUid: task.assigneeUid,
      assigneeName: task.assigneeName,
      dueDate: patch.dueDate !== undefined ? patch.dueDate : task.dueDate,
      blocked: task.blocked,
      blockedReason: task.blockedReason,
      archived: task.archived,
      subtasks: task.subtasks ?? [],
    });
    if (patch.dueDate !== undefined && patch.dueDate !== prevDueDate) {
      showToast(
        patch.dueDate ? `Due date set to ${patch.dueDate}` : 'Cleared due date',
        {
          label: 'Undo',
          onClick: () => {
            void handleSaveTaskDetail(task, {
              title: prevTitle,
              description: task.description,
              status: task.status,
              priority: task.priority,
              category: task.category,
              assigneeUid: task.assigneeUid,
              assigneeName: task.assigneeName,
              dueDate: prevDueDate,
              blocked: task.blocked,
              blockedReason: task.blockedReason,
              archived: task.archived,
              subtasks: task.subtasks ?? [],
            });
            setToastMessage(null);
            setToastAction(null);
          },
        }
      );
    } else if (patch.title !== undefined && patch.title !== prevTitle) {
      showToast('Updated task title');
    }
  };

  const handleToggleSelectTask = useCallback((taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }, []);

  const handleToggleSelectAll = useCallback((ids: string[]) => {
    setSelectedTaskIds((prev) => {
      const allSelected = ids.length > 0 && ids.every((id) => prev.has(id));
      return allSelected ? new Set() : new Set(ids);
    });
  }, []);

  const handleBulkMove = async (targetStatus: TaskStatus) => {
    const ids = Array.from(selectedTaskIds);
    const snapshot = activeTasks.filter((t) => selectedTaskIds.has(t.id));
    if (snapshot.length === 0) return;

    setSelectedTaskIds(new Set());
    if (isPreviewMode) {
      setPreviewTasks((prev) =>
        prev.map((t) =>
          ids.includes(t.id)
            ? { ...t, status: targetStatus, updatedAt: Date.now() }
            : t
        )
      );
      showToast(`Moved ${snapshot.length} tasks to ${STATUS_LABELS[targetStatus]}`, {
        label: 'Undo',
        onClick: () => {
          const prevMap = new Map(snapshot.map((s) => [s.id, s]));
          setPreviewTasks((prev) =>
            prev.map((t) => {
              const old = prevMap.get(t.id);
              return old ? { ...t, status: old.status, position: old.position } : t;
            })
          );
          setToastMessage(null);
          setToastAction(null);
        },
      });
      return;
    }

    if (!user || !cloudBoard) return;
    await Promise.all(
      snapshot.map((task) =>
        task.status !== targetStatus
          ? handleMoveTask(task.id, targetStatus)
          : Promise.resolve()
      )
    );
    showToast(`Moved ${snapshot.length} tasks to ${STATUS_LABELS[targetStatus]}`);
  };

  const handleBulkAssign = async (assigneeUid: string, assigneeName: string) => {
    const snapshot = activeTasks.filter((t) => selectedTaskIds.has(t.id));
    if (snapshot.length === 0) return;
    setSelectedTaskIds(new Set());

    await Promise.all(
      snapshot.map((task) =>
        handleSaveTaskDetail(task, {
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          category: task.category,
          assigneeUid,
          assigneeName,
          dueDate: task.dueDate,
          blocked: task.blocked,
          blockedReason: task.blockedReason,
          archived: task.archived,
          subtasks: task.subtasks ?? [],
        })
      )
    );
    showToast(
      assigneeName
        ? `Assigned ${snapshot.length} tasks to ${assigneeName}`
        : `Unassigned ${snapshot.length} tasks`
    );
  };

  const handleBulkArchive = async () => {
    const snapshot = activeTasks.filter((t) => selectedTaskIds.has(t.id));
    if (snapshot.length === 0) return;
    const ids = new Set(snapshot.map((s) => s.id));
    setSelectedTaskIds(new Set());

    if (isPreviewMode) {
      setPreviewTasks((prev) =>
        prev.map((t) =>
          ids.has(t.id)
            ? { ...t, archived: true, status: 'done', updatedAt: Date.now() }
            : t
        )
      );
      showToast(`Archived ${snapshot.length} tasks`, {
        label: 'Undo',
        onClick: () => {
          const prevMap = new Map(snapshot.map((s) => [s.id, s]));
          setPreviewTasks((prev) =>
            prev.map((t) => {
              const old = prevMap.get(t.id);
              return old ? { ...t, archived: old.archived, status: old.status } : t;
            })
          );
          setToastMessage(null);
          setToastAction(null);
        },
      });
      return;
    }

    await Promise.all(snapshot.map((task) => handleToggleArchive(task, true)));
    showToast(`Archived ${snapshot.length} tasks`);
  };

  const commandPaletteItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: 'act-new-task',
        group: 'Actions',
        label: 'New task in To Do',
        shortcut: 'N',
        keywords: ['create', 'add', 'todo'],
        onSelect: () => {
          setActiveView('board');
          setFocusedColumn('todo');
          setComposerSignals((prev) => ({ ...prev, todo: prev.todo + 1 }));
        },
      },
      {
        id: 'act-day-night',
        group: 'Actions',
        label: isDarkTheme(theme) ? 'Switch to Neon Daylight mode' : 'Switch to Neon Pulse night mode',
        shortcut: 'D',
        keywords: ['light', 'dark', 'theme', 'day', 'night', 'neon'],
        onSelect: handleToggleDayNight,
      },
      {
        id: 'act-share',
        group: 'Actions',
        label: 'Share board link',
        shortcut: 'S',
        keywords: ['invite', 'url', 'link', 'team'],
        onSelect: () => setShareOpen(true),
      },
      {
        id: 'act-settings',
        group: 'Actions',
        label: 'Board settings & themes',
        shortcut: ',',
        keywords: ['preferences', 'export', 'theme'],
        onSelect: () => setSettingsOpen(true),
      },
      {
        id: 'act-export-json',
        group: 'Actions',
        label: 'Export board backup (JSON)',
        keywords: ['download', 'save', 'backup'],
        onSelect: () => handleExportBoard('json'),
      },
      {
        id: 'act-export-csv',
        group: 'Actions',
        label: 'Export tasks spreadsheet (CSV)',
        keywords: ['excel', 'sheets', 'download'],
        onSelect: () => handleExportBoard('csv'),
      },
      {
        id: 'act-tour',
        group: 'Actions',
        label: 'Start guided tour',
        keywords: ['help', 'guide', 'walkthrough', 'onboarding'],
        onSelect: () => {
          setActiveView('board');
          setTourStepIndex(0);
          setTourOpen(true);
        },
      },
      {
        id: 'act-shortcuts',
        group: 'Actions',
        label: 'Keyboard shortcuts',
        shortcut: '?',
        keywords: ['keys', 'hotkeys'],
        onSelect: () => setShortcutsOpen(true),
      },
      {
        id: 'view-board',
        group: 'Views',
        label: 'Board view',
        description: 'Three draggable columns',
        shortcut: 'B',
        onSelect: () => setActiveView('board'),
      },
      {
        id: 'view-list',
        group: 'Views',
        label: 'List view',
        description: 'Compact table with bulk select',
        shortcut: 'L',
        onSelect: () => setActiveView('list'),
      },
      {
        id: 'view-calendar',
        group: 'Views',
        label: 'Calendar view',
        description: 'Monthly schedule & due dates',
        shortcut: 'C',
        keywords: ['schedule', 'dates', 'month'],
        onSelect: () => setActiveView('calendar'),
      },
      {
        id: 'view-activity',
        group: 'Views',
        label: 'Activity view',
        description: 'Recent updates and changes',
        shortcut: 'A',
        onSelect: () => setActiveView('activity'),
      },
      {
        id: 'view-members',
        group: 'Views',
        label: 'Members view',
        description: 'Teammates and workload',
        shortcut: 'M',
        onSelect: () => setActiveView('members'),
      },
      {
        id: 'view-widget',
        group: 'Views',
        label: 'Widget preview & Android PWA',
        description: 'Interactive home-screen widget studio',
        shortcut: 'W',
        keywords: ['android', 'mobile', 'pwa'],
        onSelect: () => setActiveView('widget'),
      },
    ];

    for (const task of nonArchivedTasks) {
      items.push({
        id: `task-${task.id}`,
        group: 'Tasks',
        label: task.title,
        description: `${STATUS_LABELS[task.status]} · ${task.category}${task.dueDate ? ` · Due ${task.dueDate}` : ''}`,
        keywords: [task.assigneeName, task.priority, task.blocked ? 'blocked' : ''],
        onSelect: () => setSelectedTaskId(task.id),
      });
    }

    if (!isPreviewMode) {
      for (const ref of boardRefs) {
        items.push({
          id: `board-${ref.boardId}`,
          group: 'Boards',
          label: ref.title,
          description: ref.boardId === requestedBoardId ? 'Active board' : 'Switch board',
          onSelect: () => {
            setRequestedBoardId(ref.boardId);
            setActiveView('board');
          },
        });
      }
    }

    return items;
  }, [
    boardRefs,
    handleToggleDayNight,
    isPreviewMode,
    nonArchivedTasks,
    requestedBoardId,
    theme,
  ]);

  const handleCopyTask = useCallback(
    (task: BoardTask) => {
      setCopiedTask(task);
      const formatted = formatTaskClipboardText(task);
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(formatted).catch(() => {});
      }
      const shortTitle = task.title.length > 28 ? `${task.title.slice(0, 28)}…` : task.title;
      showToast(`Copied "${shortTitle}" — hover a column or press V to paste`);
    },
    [showToast]
  );

  const handlePasteTask = useCallback(
    async (targetStatus: TaskStatus) => {
      if (!copiedTask) {
        showToast('Copy a task card first before pasting');
        return;
      }
      const position = getNextPositionForColumn(activeTasks, targetStatus);
      if (isPreviewMode) {
        const pasted = duplicateTaskDraft(
          { ...copiedTask, status: targetStatus },
          createSafeId('tsk'),
          currentActorUid,
          currentActorName,
          position
        );
        setPreviewTasks((prev) => [...prev, pasted]);
        pushPreviewActivity(
          pasted.id,
          pasted.title,
          'duplicated',
          `Pasted into ${STATUS_LABELS[targetStatus]}`
        );
        showToast(`Pasted into ${STATUS_LABELS[targetStatus]}`);
        return;
      }

      if (!user || !cloudBoard) return;
      try {
        const draft = duplicateTaskDraft(
          { ...copiedTask, status: targetStatus },
          createSafeId('tsk'),
          user.uid,
          currentActorName,
          position
        );
        await createTaskInFirestore(
          cloudBoard.id,
          user,
          {
            title: draft.title,
            description: draft.description,
            status: targetStatus,
            priority: draft.priority,
            category: draft.category,
            assigneeUid: draft.assigneeUid,
            assigneeName: draft.assigneeName,
            dueDate: draft.dueDate,
            blocked: draft.blocked,
            blockedReason: draft.blockedReason,
            subtasks: draft.subtasks,
            position: draft.position,
          },
          'duplicated',
          `Pasted into ${STATUS_LABELS[targetStatus]}`
        );
        showToast(`Pasted into ${STATUS_LABELS[targetStatus]}`);
      } catch {
        setBannerError('Could not paste task. Please try again.');
      }
    },
    [copiedTask, activeTasks, isPreviewMode, currentActorUid, currentActorName, user, cloudBoard, showToast]
  );

  const handleDuplicateTaskWithToast = async (task: BoardTask) => {
    try {
      await handleDuplicateTask(task);
      showToast(`Duplicated into ${STATUS_LABELS[task.status]}`);
    } catch {
      setBannerError('Could not duplicate task. Please try again.');
    }
  };

  const handleCopyBoardLink = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setBoardLinkCopied(true);
    showToast('Shareable board link copied');
    window.setTimeout(() => setBoardLinkCopied(false), 1800);
  };

  const handleRegenerateShareLink = () => {
    const nextRoomId = createPreviewRoomId();
    setPreviewRoomId(nextRoomId);
    const payload: PreviewSyncPayload = {
      roomId: nextRoomId,
      board: previewBoard,
      tasks: previewTasks,
      activity: previewActivity,
      updatedAt: Date.now(),
      senderId: tabSenderIdRef.current,
    };
    savePreviewRoomSnapshot(payload);
    showToast(`Created new share room ${nextRoomId}`);
  };

  const handleSimulateTeammateUpdate = () => {
    if (!isPreviewMode) return;
    const result = createSimulatedTeammateUpdate(
      previewRoomId,
      previewTasks,
      simTickRef.current,
      Date.now()
    );
    simTickRef.current += 1;
    if (!result) {
      showToast('Add a task first to simulate teammate updates');
      return;
    }
    const nextActivity = [result.activityEntry, ...previewActivity.slice(0, 39)];
    setPreviewTasks(result.tasks);
    setPreviewActivity(nextActivity);
    showToast(result.summary);
    previewChannelRef.current?.postMessage({
      roomId: previewRoomId,
      board: previewBoard,
      tasks: result.tasks,
      activity: nextActivity,
      updatedAt: Date.now(),
      senderId: tabSenderIdRef.current,
      lastSummary: result.summary,
    } satisfies PreviewSyncPayload);
  };

  // Global keyboard shortcuts listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Open/close command palette with Ctrl/Cmd + K (even while focused in inputs)
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (shouldIgnoreGlobalShortcut(e.target)) return;

      const hasBlockingOverlay =
        shareOpen ||
        settingsOpen ||
        boardsModalOpen ||
        tourOpen ||
        commandPaletteOpen ||
        Boolean(selectedTaskId);

      // Toggle shortcuts modal with '?'
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (shortcutsOpen) return;
      if (hasBlockingOverlay) return;

      const lower = e.key.toLowerCase();

      if (e.key === '/') {
        e.preventDefault();
        if (activeView !== 'board' && activeView !== 'list') {
          setActiveView('board');
        }
        window.setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 20);
        return;
      }

      if (lower === 'n') {
        e.preventDefault();
        const targetCol: TaskStatus = focusedColumn ?? 'todo';
        setActiveView('board');
        setFocusedColumn(targetCol);
        setComposerSignals((prev) => ({ ...prev, [targetCol]: prev[targetCol] + 1 }));
        return;
      }

      if (lower === 'v') {
        e.preventDefault();
        const targetCol: TaskStatus = focusedColumn ?? 'todo';
        void handlePasteTask(targetCol);
        return;
      }

      if (lower === 'd') {
        e.preventDefault();
        handleToggleDayNight();
        return;
      }

      if (e.key === '1' || e.key === '2' || e.key === '3') {
        e.preventDefault();
        const colMap: Record<string, TaskStatus> = {
          '1': 'todo',
          '2': 'in_progress',
          '3': 'done',
        };
        const targetCol = colMap[e.key];
        setActiveView('board');
        setFocusedColumn(targetCol);
        window.setTimeout(() => {
          const el = document.querySelector(`[data-testid="column-${targetCol}"]`);
          el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }, 20);
        return;
      }

      if (lower === 'b') {
        setActiveView('board');
      } else if (lower === 'l') {
        setActiveView('list');
      } else if (lower === 'c') {
        setActiveView('calendar');
      } else if (lower === 'a') {
        setActiveView('activity');
      } else if (lower === 'm') {
        setActiveView('members');
      } else if (lower === 'w') {
        setActiveView('widget');
      } else if (lower === 's') {
        e.preventDefault();
        setShareOpen(true);
      } else if (e.key === ',') {
        e.preventDefault();
        setSettingsOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeView,
    boardsModalOpen,
    commandPaletteOpen,
    focusedColumn,
    handlePasteTask,
    handleToggleDayNight,
    selectedTaskId,
    settingsOpen,
    shareOpen,
    shortcutsOpen,
    tourOpen,
  ]);

  const handleToggleArchive = async (task: BoardTask, archived: boolean) => {
    const prevArchived = task.archived;
    const prevStatus = task.status;
    if (isPreviewMode) {
      setPreviewTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? {
                ...item,
                archived,
                status: archived ? 'done' : item.status,
                updatedBy: currentActorUid,
                updatedByName: currentActorName,
                updatedAt: Date.now(),
              }
            : item
        )
      );
      pushPreviewActivity(
        task.id,
        task.title,
        archived ? 'archived' : 'moved',
        archived ? `Archived from ${STATUS_LABELS[task.status]}` : `Restored to ${STATUS_LABELS[task.status]}`
      );
      showToast(archived ? 'Task archived' : 'Task restored', {
        label: 'Undo',
        onClick: () => {
          setPreviewTasks((prev) =>
            prev.map((item) =>
              item.id === task.id
                ? { ...item, archived: prevArchived, status: prevStatus }
                : item
            )
          );
          setToastMessage(null);
          setToastAction(null);
        },
      });
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await setTaskArchivedInFirestore(cloudBoard.id, user, task, archived);
      showToast(archived ? 'Task archived' : 'Task restored', {
        label: 'Undo',
        onClick: () => {
          void setTaskArchivedInFirestore(
            cloudBoard.id,
            user,
            { ...task, archived, status: archived ? 'done' : task.status },
            prevArchived
          );
          setToastMessage(null);
          setToastAction(null);
        },
      });
    } catch {
      setBannerError('Could not update archive status. Please try again.');
    }
  };

  const handleDeleteTask = async (task: BoardTask) => {
    const snapshot = { ...task };
    if (isPreviewMode) {
      setPreviewTasks((prev) => prev.filter((item) => item.id !== task.id));
      pushPreviewActivity(
        task.id,
        task.title,
        'deleted',
        `Removed from ${STATUS_LABELS[task.status]}`
      );
      showToast(`Deleted "${task.title.slice(0, 28)}"`, {
        label: 'Undo',
        onClick: () => {
          setPreviewTasks((prev) =>
            prev.some((i) => i.id === snapshot.id) ? prev : [...prev, snapshot]
          );
          setToastMessage(null);
          setToastAction(null);
        },
      });
      return;
    }

    if (!user || !cloudBoard) return;
    try {
      await deleteTaskInFirestore(cloudBoard.id, user, task);
      showToast(`Deleted "${task.title.slice(0, 28)}"`, {
        label: 'Undo',
        onClick: () => {
          void createTaskInFirestore(
            cloudBoard.id,
            user,
            {
              title: snapshot.title,
              description: snapshot.description,
              status: snapshot.status,
              priority: snapshot.priority,
              category: snapshot.category,
              assigneeUid: snapshot.assigneeUid,
              assigneeName: snapshot.assigneeName,
              dueDate: snapshot.dueDate,
              blocked: snapshot.blocked,
              blockedReason: snapshot.blockedReason,
              subtasks: snapshot.subtasks ?? [],
              position: snapshot.position,
            },
            'created',
            'Restored deleted task'
          );
          setToastMessage(null);
          setToastAction(null);
        },
      });
    } catch (err) {
      setBannerError('Could not delete task. Only the owner or task creator can delete it.');
      throw err;
    }
  };

  const handleAddComment = async (task: BoardTask, text: string) => {
    if (isPreviewMode) {
      const comment: TaskComment = {
        id: createSafeId('cmt'),
        boardId: previewBoard.id,
        taskId: task.id,
        authorUid: currentActorUid,
        authorName: currentActorName,
        authorPhotoURL: '',
        text,
        createdAt: Date.now(),
      };
      setPreviewComments((prev) => ({
        ...prev,
        [task.id]: [...(prev[task.id] ?? []), comment],
      }));
      pushPreviewActivity(task.id, task.title, 'commented', text.slice(0, 120));
      return;
    }

    if (!user || !cloudBoard) return;
    await addTaskCommentInFirestore(cloudBoard.id, user, task, text);
  };

  const handleDeleteComment = async (task: BoardTask, commentId: string) => {
    if (isPreviewMode) {
      setPreviewComments((prev) => ({
        ...prev,
        [task.id]: (prev[task.id] ?? []).filter((c) => c.id !== commentId),
      }));
      return;
    }
    if (!cloudBoard) return;
    try {
      await deleteTaskCommentInFirestore(cloudBoard.id, task.id, commentId);
    } catch {
      setBannerError('Could not delete comment.');
    }
  };

  // Drag-and-drop handlers
  const clearDragState = () => {
    draggedTaskRef.current = null;
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setDropTargetTaskId(null);
  };

  const handleCardDragStart = (taskId: string, e: DragEvent<HTMLElement>) => {
    draggedTaskRef.current = taskId;
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleCardDragOver = (targetTaskId: string, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (draggedTaskRef.current === targetTaskId) return;
    if (dropTargetTaskId !== targetTaskId) {
      setDropTargetTaskId(targetTaskId);
    }
  };

  const handleCardDrop = (
    targetTaskId: string,
    targetStatus: TaskStatus,
    e: DragEvent<HTMLElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const movingId = draggedTaskRef.current || e.dataTransfer.getData('text/plain');
    clearDragState();
    if (!movingId || movingId === targetTaskId) return;

    const fullColumn = groupTasksByStatus(nonArchivedTasks, 'manual')[targetStatus];
    const targetIdx = fullColumn.findIndex((t) => t.id === targetTaskId);
    void handleMoveTask(
      movingId,
      targetStatus,
      sortMode === 'manual' && targetIdx >= 0 ? targetIdx : undefined
    );
  };

  const handleColumnDragOver = (status: TaskStatus, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  };

  const handleColumnDragLeave = (status: TaskStatus) => {
    if (dragOverColumn === status) {
      setDragOverColumn(null);
    }
  };

  const handleColumnDrop = (status: TaskStatus, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    const movingId = draggedTaskRef.current || e.dataTransfer.getData('text/plain');
    clearDragState();
    if (!movingId) return;
    void handleMoveTask(movingId, status);
  };

  const showSignedOutSharedGate =
    authReady && !user && Boolean(requestedBoardId) && !dismissSharedSignInGate;

  const canDeleteSelected = selectedTask
    ? isPreviewMode || isOwner || selectedTask.createdBy === user?.uid
    : false;

  const isFilteredEmpty = hasActiveFilters(filters);

  return (
    <div className="rb-app-shell min-h-screen text-slate-900 flex flex-col">
      <TopBar
        activeView={activeView}
        isDarkMode={isDarkTheme(theme)}
        onSelectView={setActiveView}
        onToggleDayNight={handleToggleDayNight}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenTour={() => {
          setActiveView('board');
          setTourStepIndex(0);
          setTourOpen(true);
        }}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 pt-5 pb-24 md:pb-8">
        {/* Global error / auth feedback */}
        {(authError || bannerError) && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span className="flex-1">{authError ?? bannerError}</span>
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setBannerError(null);
              }}
              className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Signed-out banner inviting user to save & collaborate live */}
        {authReady && isPreviewMode && !showSignedOutSharedGate && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <p className="text-sm font-medium text-slate-900">Preview mode</p>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300">
                ·
              </span>
              <p className="text-xs text-slate-500">
                Drag cards, check off subtasks, and test filters. Sign in with Google to save changes and share a live link.
              </p>
            </div>
            <button
              type="button"
              disabled={signingIn}
              onClick={handleSignIn}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          </div>
        )}

        {/* Signed-out gate when opening a teammate's shared board link */}
        {showSignedOutSharedGate ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">
              Open shared project board
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Sign in with your Google account to view and update tasks alongside your teammates on this board.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleSignIn}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
                {!signingIn && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={() => setDismissSharedSignInGate(true)}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Explore preview board instead
              </button>
            </div>
          </section>
        ) : !isPreviewMode && boardLoadStatus === 'loading' ? (
          <div className="space-y-4">
            <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200/80" />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {[1, 2, 3].map((col) => (
                <div key={col} className="h-[460px] animate-pulse rounded-xl bg-slate-200/60" />
              ))}
            </div>
          </div>
        ) : !isPreviewMode && boardLoadStatus === 'needs_join' && pendingJoinBoard ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">
              Join “{pendingJoinBoard.title}”
            </h1>
            {pendingJoinBoard.description && (
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {pendingJoinBoard.description}
              </p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Joining lets you add tasks, comment, drag cards, and see teammate updates live.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={joiningBoard}
                onClick={handleJoinPendingBoard}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {joiningBoard ? 'Joining...' : 'Join board'}
              </button>
              <button
                type="button"
                onClick={() => setRequestedBoardId(null)}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Go to my boards
              </button>
            </div>
          </section>
        ) : !isPreviewMode && (boardLoadStatus === 'restricted' || boardLoadStatus === 'not_found') ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center">
            <h1 className="text-lg font-semibold text-slate-900">
              {boardLoadStatus === 'not_found' ? 'Board not found' : 'Access restricted'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {boardLoadStatus === 'not_found'
                ? 'This shared board link may be incorrect or the board was deleted.'
                : 'The board owner has restricted access to existing members only.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setRequestedBoardId(null);
                if (boardRefs.length === 0) setBoardLoadStatus('no_boards');
              }}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              {boardRefs.length > 0 ? 'Open my boards' : 'Create a new board'}
            </button>
          </section>
        ) : !isPreviewMode && boardLoadStatus === 'no_boards' ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-7">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <FolderKanban className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">Create your first board</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Set up three draggable columns (To Do, In Progress, Done) with checklists, comments, and a shareable team link.
            </p>
            <form onSubmit={handleCreateFirstBoard} className="mt-5 space-y-4">
              <div>
                <label htmlFor="first-board-name" className="block text-xs font-medium text-slate-700">
                  Board name
                </label>
                <input
                  id="first-board-name"
                  type="text"
                  maxLength={FIELD_LIMITS.boardTitleMax}
                  value={firstBoardTitle}
                  onChange={(e) => setFirstBoardTitle(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={firstBoardSeed}
                  onChange={(e) => setFirstBoardSeed(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                />
                Include sample tasks to start faster
              </label>
              <button
                type="submit"
                disabled={creatingFirstBoard}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {creatingFirstBoard ? 'Creating board...' : 'Create board'}
              </button>
            </form>
            <div className="mt-5 border-t border-slate-100 pt-4 flex items-center justify-between text-xs text-slate-500">
              <span className="truncate">{user?.displayName || user?.email}</span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </section>
        ) : activeBoard ? (
          <>
            {/* Workspace board header row */}
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="group/title flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 truncate">
                    {activeBoard.title}
                  </h1>
                  <button
                    type="button"
                    onClick={handleCopyBoardLink}
                    aria-label="Copy shareable board link"
                    title="Copy board link"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 opacity-0 transition-all hover:bg-slate-200/70 hover:text-slate-800 group-hover/title:opacity-100 focus-visible:opacity-100 cursor-pointer"
                  >
                    {boardLinkCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs text-slate-500 whitespace-nowrap">
                    {activeBoard.linkAccess === 'open' ? 'Shared link open' : 'Members only'}
                  </span>
                </div>
                {activeBoard.description && (
                  <p className="mt-1 max-w-2xl text-sm text-slate-600">
                    {activeBoard.description}
                  </p>
                )}
              </div>

              <div
                data-tour="board-actions"
                className="flex flex-wrap items-center gap-2.5 shrink-0"
              >
                {/* Team avatar row */}
                <div className="flex items-center gap-1.5 mr-1" aria-label="Board members">
                  {activeMembers.slice(0, 4).map((member) => (
                    <span key={member.uid} title={member.displayName} className="inline-flex">
                      <Avatar name={member.displayName} photoURL={member.photoURL} size="sm" />
                    </span>
                  ))}
                  {activeMembers.length > 4 && (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 font-mono text-[10px] font-medium text-slate-700">
                      +{activeMembers.length - 4}
                    </span>
                  )}
                </div>

                <ExportMenu
                  activeCount={nonArchivedTasks.length}
                  archivedCount={archivedTasks.length}
                  onExport={handleExportBoard}
                />

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Board settings"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  Settings
                </button>

                {!isPreviewMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => setBoardsModalOpen(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                      Boards
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      aria-label="Sign out"
                      title={`Signed in as ${currentActorName} — click to sign out`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign out
                    </button>
                  </>
                )}
              </div>
            </div>

            {(activeView === 'board' || activeView === 'list' || activeView === 'calendar') && (
              <div className="space-y-4">
                <BoardProgressBar
                  total={progress.total}
                  done={progress.done}
                  inProgress={progress.inProgress}
                  blocked={progress.blocked}
                  archived={progress.archived}
                  wipLimit={activeBoard.wipLimit}
                  completionPercent={progress.completionPercent}
                  onFilterBlocked={() =>
                    setFilters((prev) => ({
                      ...prev,
                      quickFilter: prev.quickFilter === 'blocked' ? 'all' : 'blocked',
                    }))
                  }
                />

                <FilterBar
                  filters={filters}
                  sortMode={sortMode}
                  onChange={setFilters}
                  onSortChange={setSortMode}
                  assignees={assignees}
                  visibleCount={filteredActiveTasks.length}
                  totalCount={nonArchivedTasks.length}
                  canFilterMine={Boolean(currentActorUid)}
                  searchInputRef={searchInputRef}
                />

                {activeView === 'board' ? (
                  <MotionConfig reducedMotion="user">
                    <div
                      data-tour="board-columns"
                      className="relative grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5 items-stretch"
                    >
                        {BOARD_COLUMNS.map((column, idx) => (
                          <BoardColumn
                            key={column.id}
                            column={column}
                            columnIndex={idx + 1}
                            tasks={groupedTasks[column.id]}
                            archivedTasks={column.id === 'done' ? archivedTasks : undefined}
                            wipLimit={column.id === 'in_progress' ? activeBoard.wipLimit : 0}
                            totalInColumn={column.id === 'in_progress' ? progress.inProgress : undefined}
                            isFilteredEmpty={isFilteredEmpty}
                            draggedTaskId={draggedTaskId}
                            isColumnDragOver={dragOverColumn === column.id}
                            dropTargetTaskId={dropTargetTaskId}
                            isFocused={focusedColumn === column.id}
                            selectedTaskIds={selectedTaskIds}
                            onToggleSelectTask={handleToggleSelectTask}
                            onInlineUpdateTask={handleInlineUpdateTask}
                            onFocusColumn={setFocusedColumn}
                            composerSignal={composerSignals[column.id]}
                            canPaste={Boolean(copiedTask)}
                            onPasteTask={(status) => void handlePasteTask(status)}
                            onCopyTask={handleCopyTask}
                            onDuplicateTask={(task) => void handleDuplicateTaskWithToast(task)}
                            onCardDragStart={handleCardDragStart}
                            onCardDragEnd={clearDragState}
                            onCardDragOver={handleCardDragOver}
                            onCardDrop={handleCardDrop}
                            onColumnDragOver={handleColumnDragOver}
                            onColumnDragLeave={handleColumnDragLeave}
                            onColumnDrop={handleColumnDrop}
                            onOpenDetail={(task) => setSelectedTaskId(task.id)}
                            onQuickMove={(id, status) => void handleMoveTask(id, status)}
                            onQuickArchive={(task) => void handleToggleArchive(task, true)}
                            onRestoreArchived={(task) => void handleToggleArchive(task, false)}
                            onCreateTask={handleCreateTask}
                          />
                        ))}
                    </div>
                  </MotionConfig>
                ) : activeView === 'list' ? (
                  <ListView
                    tasks={sortedListTasks}
                    archivedTasks={archivedTasks}
                    isFilteredEmpty={isFilteredEmpty}
                    selectedTaskIds={selectedTaskIds}
                    onToggleSelectTask={handleToggleSelectTask}
                    onToggleSelectAll={handleToggleSelectAll}
                    onOpenDetail={(task) => setSelectedTaskId(task.id)}
                    onChangeStatus={(id, status) => void handleMoveTask(id, status)}
                    onToggleArchive={(task, archived) => void handleToggleArchive(task, archived)}
                  />
                ) : (
                  <CalendarView
                    tasks={filteredActiveTasks}
                    onOpenDetail={(task) => setSelectedTaskId(task.id)}
                    onRescheduleTask={async (taskId, nextDueDate) => {
                      const task = activeTasks.find((t) => t.id === taskId);
                      if (!task) return;
                      await handleInlineUpdateTask(task, { dueDate: nextDueDate });
                    }}
                    onCreateTaskForDate={async (title, dueDate) => {
                      await handleCreateTask({
                        title,
                        status: 'todo',
                        priority: 'medium',
                        category: 'Product',
                        dueDate,
                      });
                      showToast(`Scheduled task for ${dueDate}`);
                    }}
                  />
                )}
              </div>
            )}

            {activeView === 'activity' && (
              <ActivityView items={activeActivity} loading={!isPreviewMode && activityLoading} />
            )}

            {activeView === 'members' && (
              <MembersView
                members={activeMembers}
                tasks={activeTasks}
                currentUserId={currentActorUid}
                isOwner={isOwner}
                isPreviewMode={isPreviewMode}
                onOpenShare={() => setShareOpen(true)}
                onRemoveMember={handleRemoveMember}
              />
            )}

            {activeView === 'widget' && (
              <WidgetPreviewView
                boardTitle={activeBoard.title}
                tasks={activeTasks}
                boardTheme={theme}
                onToggleComplete={async (task) => {
                  const nextStatus = getNextToggleStatus(task.status);
                  await handleMoveTask(task.id, nextStatus);
                  showToast(
                    nextStatus === 'done'
                      ? `Marked "${task.title}" done`
                      : `Reopened "${task.title}" to To Do`
                  );
                }}
                onQuickAddTask={async (title) => {
                  await handleCreateTask({
                    title,
                    status: 'todo',
                    priority: 'medium',
                    category: 'Product',
                  });
                  showToast('Added task to To Do');
                }}
                onJumpToBoard={(options) => {
                  setActiveView('board');
                  if (options?.filterBlocked) {
                    setFilters((prev) => ({ ...prev, quickFilter: 'blocked' }));
                  }
                  if (options?.openTaskId) {
                    setSelectedTaskId(options.openTaskId);
                  }
                }}
              />
            )}
          </>
        ) : null}
      </main>

      {/* Modals & Drawers */}
      <TaskDetailDrawer
        task={selectedTask}
        members={activeMembers}
        comments={activeComments}
        commentsLoading={!isPreviewMode && commentsLoading}
        currentUserId={currentActorUid}
        isOwner={isOwner}
        isPreviewMode={isPreviewMode}
        canDelete={canDeleteSelected}
        onClose={() => setSelectedTaskId(null)}
        onSave={handleSaveTaskDetail}
        onDuplicate={handleDuplicateTaskWithToast}
        onCopy={handleCopyTask}
        onToggleArchive={handleToggleArchive}
        onDelete={handleDeleteTask}
        onAddComment={handleAddComment}
        onDeleteComment={handleDeleteComment}
      />

      {activeBoard && (
        <>
          <ShareModal
            open={shareOpen}
            board={activeBoard}
            members={activeMembers}
            shareUrl={shareUrl}
            isPreviewMode={isPreviewMode}
            isOwner={isOwner}
            roomId={isPreviewMode ? previewRoomId : undefined}
            onClose={() => setShareOpen(false)}
            onUpdateLinkAccess={handleUpdateLinkAccess}
            onSignIn={handleSignIn}
            signingIn={signingIn}
            authError={authError}
            onRegenerateLink={isPreviewMode ? handleRegenerateShareLink : undefined}
            onSimulateTeammateUpdate={isPreviewMode ? handleSimulateTeammateUpdate : undefined}
          />
          <BoardSettingsDrawer
            open={settingsOpen}
            board={activeBoard}
            isOwner={isOwner}
            isPreviewMode={isPreviewMode}
            onClose={() => setSettingsOpen(false)}
            onSaveSettings={handleSaveBoardSettings}
            onDeleteBoard={handleDeleteBoard}
            onExportBoard={handleExportBoard}
            theme={theme}
            onChangeTheme={(next) => {
              setTheme(next);
              const label =
                BOARD_THEMES.find((option) => option.id === next)?.name ?? next;
              showToast(`Switched theme to ${label}`);
            }}
          />
        </>
      )}

      <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <GuidedTour
        open={tourOpen}
        stepIndex={tourStepIndex}
        onStepChange={setTourStepIndex}
        onClose={() => {
          setTourOpen(false);
          markTourSeen();
        }}
      />
      <CommandPalette
        open={commandPaletteOpen}
        items={commandPaletteItems}
        onClose={() => setCommandPaletteOpen(false)}
      />
      <BulkActionBar
        selectedCount={selectedTaskIds.size}
        members={activeMembers}
        onBulkMove={(status) => void handleBulkMove(status)}
        onBulkAssign={(uid, name) => void handleBulkAssign(uid, name)}
        onBulkArchive={() => void handleBulkArchive()}
        onClear={() => setSelectedTaskIds(new Set())}
      />
      <MobileBottomNav
        activeView={activeView}
        onSelectView={setActiveView}
        onQuickAdd={() => {
          setActiveView('board');
          setFocusedColumn('todo');
          setComposerSignals((prev) => ({ ...prev, todo: prev.todo + 1 }));
        }}
      />
      <ActionToast message={toastMessage} action={toastAction} />
      <OfflineIndicator />

      {!isPreviewMode && (
        <BoardSwitcherModal
          open={boardsModalOpen}
          boardRefs={boardRefs}
          activeBoardId={requestedBoardId}
          onClose={() => setBoardsModalOpen(false)}
          onSelectBoard={(boardId) => {
            setRequestedBoardId(boardId);
            setActiveView('board');
          }}
          onCreateBoard={handleCreateBoard}
        />
      )}
    </div>
  );
}
