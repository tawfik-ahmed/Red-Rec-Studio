import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, CheckCircle2 } from 'lucide-react';

export function TaskNotificationBell({
  notifications,
  unreadCount,
  onMarkAllRead,
  onMarkNotificationRead,
  onOpenNotification,
  t
}) {
  const [open, setOpen] = useState(false);
  const [readError, setReadError] = useState('');
  const [markingAll, setMarkingAll] = useState(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [position, setPosition] = useState({
    top: 0,
    left: 16,
    listMaxHeight: 288,
  });

  const openNotification = async (notification) => {
    setReadError('');
    try {
      await onMarkNotificationRead(notification);
    } catch (error) {
      console.error('Unable to mark task notification as read:', error);
      setReadError(t.notificationReadFailed);
      return;
    }
    setOpen(false);
    onOpenNotification(notification);
  };

  const markAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setReadError('');
    setMarkingAll(true);
    try {
      await onMarkAllRead();
    } catch (error) {
      console.error('Unable to mark task notifications as read:', error);
      setReadError(t.notificationReadFailed);
    } finally {
      setMarkingAll(false);
    }
  };

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;

    const updatePosition = () => {
      const rect = buttonRef.current.getBoundingClientRect();
      const isRtl = getComputedStyle(buttonRef.current).direction === 'rtl';
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const margin = 16;
      const menuWidth =
        menuRef.current?.getBoundingClientRect().width ||
        Math.min(352, viewportWidth - margin * 2);
      const maxLeft = Math.max(
        margin,
        viewportWidth - menuWidth - margin,
      );
      const preferredLeft = isRtl ? rect.left : rect.right - menuWidth;
      const top = rect.bottom + 8;
      const list = menuRef.current?.querySelector('[data-notification-list]');
      const menuHeight = menuRef.current?.getBoundingClientRect().height || 0;
      const listHeight = list?.getBoundingClientRect().height || 0;
      const fixedMenuHeight = menuHeight - listHeight;
      const listMaxHeight = Math.max(
        0,
        Math.min(
          288,
          window.innerHeight - top - margin - fixedMenuHeight,
        ),
      );
      setPosition({
        top,
        left: Math.max(margin, Math.min(preferredLeft, maxLeft)),
        listMaxHeight,
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, readError, notifications.length]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (
        buttonRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={t.taskNotifications}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="relative inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#D3CCC7]/25 bg-black/5 p-1 hover:border-[#EF0606] dark:bg-white/5 lg:h-auto lg:w-auto lg:p-2"
      >
        <Bell className="h-4 w-4 text-[#EF0606]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EF0606] px-1 text-[10px] font-black text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          style={{
            top: position.top,
            left: position.left,
          }}
          className="fixed z-[100] w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-[#D3CCC7]/20 bg-[#111111] p-2 shadow-2xl"
        >
          <div className="flex items-center justify-between px-2 py-1.5">
            <h2 className="text-sm font-black text-white">{t.taskNotifications}</h2>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                disabled={markingAll}
                className="text-[10px] font-bold text-[#EF0606] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {markingAll ? t.markingAllRead : t.markAllRead}
              </button>
            ) : notifications.length > 0 ? (
              <span className="text-[10px] opacity-60 text-white">{t.newTasks}</span>
            ) : null}
          </div>
          {readError && (
            <p role="alert" className="px-2 pb-2 text-xs text-[#EF0606]">
              {readError}
            </p>
          )}
          {notifications.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-white/60">
              {t.noTaskNotifications}
            </p>
          ) : (
            <div
              data-notification-list
              style={{ maxHeight: position.listMaxHeight }}
              className="space-y-1 overflow-y-auto"
            >
              {notifications.map((notification) => (
                <button
                  type="button"
                  key={notification.id}
                  onClick={() => openNotification(notification)}
                  className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-start transition ${
                    notification.read
                      ? 'border-white/10 bg-white/[0.035] hover:bg-white/[0.08]'
                      : 'border-[#EF0606]/45 bg-[#EF0606]/[0.12] hover:bg-[#EF0606]/[0.18]'
                  }`}
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10">
                    <CheckCircle2
                      className={`h-4 w-4 ${
                        notification.isDone
                          ? 'text-emerald-400'
                          : 'text-[#EF0606]'
                      }`}
                    />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-xs font-black ${
                      notification.read ? 'text-white/65' : 'text-white'
                    }`}>
                      {notification.taskType === 'redrec'
                        ? t.redRecMonthlyTasks
                        : notification.taskType === 'monthly'
                          ? t.monthlyTaskLabel
                          : t.newTaskAssigned}
                    </span>
                    <span className={`mt-1 block truncate text-xs ${
                      notification.read ? 'text-white/45' : 'text-white/75'
                    }`}>
                      {notification.title}
                    </span>
                    {notification.month && (
                      <span className="mt-1 block text-[10px] text-white/50">
                        {notification.month}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
