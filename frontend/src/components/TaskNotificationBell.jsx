import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, CheckCircle2 } from 'lucide-react';

export function TaskNotificationBell({
  notifications,
  unreadCount,
  onMarkNotificationRead,
  onOpenNotification,
  t
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [position, setPosition] = useState({ top: 0, left: 0, right: 0 });

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;

    const updatePosition = () => {
      const rect = buttonRef.current.getBoundingClientRect();
      const isRtl = getComputedStyle(buttonRef.current).direction === 'rtl';
      setPosition({
        top: rect.bottom + 8,
        left: isRtl ? rect.left : 0,
        right: isRtl ? 0 : window.innerWidth - rect.right
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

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
        className="relative inline-flex items-center justify-center rounded-full border border-[#D3CCC7]/25 bg-black/5 p-2 hover:border-[#EF0606] dark:bg-white/5"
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
            left: position.left || undefined,
            right: position.right || undefined
          }}
          className="fixed z-[100] w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-[#D3CCC7]/20 bg-[#111111] p-2 shadow-2xl"
        >
          <div className="flex items-center justify-between px-2 py-1.5">
            <h2 className="text-sm font-black text-white">{t.taskNotifications}</h2>
            {notifications.length > 0 && (
              <span className="text-[10px] opacity-60 text-white">{t.newTasks}</span>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-white/60">
              {t.noTaskNotifications}
            </p>
          ) : (
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {notifications.map((notification) => (
                <button
                  type="button"
                  key={notification.id}
                  onClick={() => {
                    setOpen(false);
                    onMarkNotificationRead(notification.taskId);
                    onOpenNotification(notification);
                  }}
                  className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-start transition ${
                    notification.read
                      ? 'border-white/10 bg-white/[0.035] hover:bg-white/[0.08]'
                      : 'border-[#EF0606]/45 bg-[#EF0606]/[0.12] hover:bg-[#EF0606]/[0.18]'
                  }`}
                >
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    notification.read
                      ? 'bg-white/10 text-white/55'
                      : 'bg-[#EF0606] text-white'
                  }`}>
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-xs font-black ${
                      notification.read ? 'text-white/65' : 'text-white'
                    }`}>
                      {t.newTaskAssigned}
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
