import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck, Layers, ShoppingBag, Trash2, TrendingUp } from 'lucide-react';
import { Badge, Card, DemoBanner } from '../components/ui/Primitives';
import { EmptyState } from '../components/ui/StateFeedback';
import { useApp } from '../context/AppContext';
import {
  listUserNotifications,
  markFirestoreNotificationRead,
} from '../services/collectiveService';
import type { FirestoreUserNotification } from '../types/mandisetu';

export function NotificationsScreen() {
  const {
    t,
    language,
    profile,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    navigate,
    resetAllDemoData,
  } = useApp();

  const [filter, setFilter] = useState<'all' | 'unread' | 'price'>('all');
  const [liveNotifications, setLiveNotifications] = useState<FirestoreUserNotification[]>([]);

  const loadLiveNotifications = useCallback(async () => {
    if (!profile.uid) return;
    try {
      const items = await listUserNotifications(profile.uid);
      setLiveNotifications(items);
    } catch {
      // ignore if offline
    }
  }, [profile.uid]);

  useEffect(() => {
    loadLiveNotifications();
  }, [loadLiveNotifications]);

  const handleMarkLiveRead = async (id: string) => {
    setLiveNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await markFirestoreNotificationRead(id).catch(() => undefined);
  };

  const visibleList = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'unread') return !n.read;
      if (filter === 'price') return n.category === 'price';
      return true;
    });
  }, [notifications, filter]);

  const liveUnread = liveNotifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-5 animate-fade-up max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24] flex items-center gap-2">
            <span>{t.notificationsUi.title}</span>
            {unreadCount + liveUnread > 0 && (
              <Badge tone="forest">{unreadCount + liveUnread} new</Badge>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">
            {t.notificationsUi.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#CFC9B8] text-xs font-bold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>{t.common.markAllRead}</span>
          </button>
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={clearNotifications}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#CFC9B8] text-xs font-bold text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Demo</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Firestore Notifications */}
      {liveNotifications.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#0B3B24]">
              Live Group &amp; Marketplace Alerts
            </h2>
            <Badge tone="emerald">FIRESTORE LIVE</Badge>
          </div>
          {liveNotifications.map((ln) => (
            <Card
              key={ln.id}
              padding="p-4"
              className={!ln.read ? 'border-emerald-600 bg-emerald-50/40' : ''}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[#11241A]">{ln.title}</span>
                    {!ln.read && <Badge tone="forest">Unread</Badge>}
                  </div>
                  <p className="text-xs text-[#354E40]">{ln.body}</p>
                  <div className="flex items-center gap-3 pt-1 text-xs">
                    {ln.targetScreen && (
                      <button
                        type="button"
                        onClick={() => {
                          handleMarkLiveRead(ln.id);
                          navigate(ln.targetScreen!);
                        }}
                        className="font-bold text-[#0B3B24] hover:underline cursor-pointer"
                      >
                        Open Workspace →
                      </button>
                    )}
                    {!ln.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkLiveRead(ln.id)}
                        className="font-semibold text-[#5A7264] cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-[#5A7264] shrink-0">
                  {new Date(ln.createdAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <DemoBanner />

      {/* Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: t.common.all },
          { id: 'unread', label: `${t.common.unread} (${unreadCount})` },
          { id: 'price', label: 'Price Alerts' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as typeof filter)}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
              filter === tab.id
                ? 'bg-[#0B3B24] text-white'
                : 'bg-white border border-[#D7D1C0] text-[#354E40]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleList.length === 0 ? (
        <EmptyState
          title="All caught up — no demo alerts here"
          description="You can restore sample demo notifications or clear filters."
          actionLabel={notifications.length === 0 ? t.common.resetDemo : t.common.clearFilters}
          onAction={() => {
            if (notifications.length === 0) resetAllDemoData();
            else setFilter('all');
          }}
        />
      ) : (
        <div className="space-y-3">
          {visibleList.map((n) => {
            const icon =
              n.category === 'price' ? (
                <TrendingUp className="h-4 w-4 text-emerald-700" />
              ) : n.category === 'buyer' ? (
                <ShoppingBag className="h-4 w-4 text-amber-700" />
              ) : n.category === 'pool' ? (
                <Layers className="h-4 w-4 text-[#0B3B24]" />
              ) : (
                <Bell className="h-4 w-4 text-[#0B3B24]" />
              );

            return (
              <Card
                key={n.id}
                padding="p-4"
                className={`transition-all ${
                  !n.read ? 'border-emerald-500/70 bg-emerald-50/35' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-white border border-[#DFD9C9] flex items-center justify-center shrink-0">
                    {icon}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[#11241A]">
                        {n.title[language]}
                      </h3>
                      <span className="text-[11px] font-semibold text-[#5A7264]">{n.timeAgo}</span>
                    </div>
                    <p className="text-xs text-[#354E40] leading-relaxed">{n.body[language]}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1.5">
                      {n.targetScreen && (
                        <button
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            navigate(n.targetScreen!);
                          }}
                          className="text-xs font-bold text-[#0B3B24] hover:underline cursor-pointer"
                        >
                          Open Workspace →
                        </button>
                      )}
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="text-xs font-semibold text-[#5A7264] hover:text-[#11241A] cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
