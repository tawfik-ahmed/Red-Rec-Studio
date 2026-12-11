import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

export function useTaskNotifications(authUser) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!authUser) {
      setNotifications([]);
      setUnreadCount(0);
      return undefined;
    }

    let active = true;
    window.redrecAPI.getTaskNotifications()
      .then((history) => {
        if (!active) return;
        setNotifications((current) => {
          const merged = [
            ...current,
            ...history.map((notification) => ({
              ...notification,
              read: true
            }))
          ];
          return merged.filter(
            (notification, index) =>
              merged.findIndex(
                (item) => item.taskId === notification.taskId
              ) === index
          );
        });
      })
      .catch(() => {
        if (active) setNotifications([]);
      });

    const socket = io('/task-notifications', {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true
    });

    const handleTaskAssigned = (payload) => {
      if (!payload?.taskId) return;
      setNotifications((current) => [
        {
          ...payload,
          id: `${payload.taskId}-${payload.assignedAt}`,
          read: false
        },
        ...current.filter(
          (notification) => notification.taskId !== payload.taskId
        )
      ]);
      setUnreadCount((count) => count + 1);
    };

    socket.on('task-assigned', handleTaskAssigned);
    socket.connect();

    return () => {
      active = false;
      socket.off('task-assigned', handleTaskAssigned);
      socket.disconnect();
    };
  }, [authUser?.id]);

  const markAllRead = useCallback(() => {
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, read: true }))
    );
    setUnreadCount(0);
  }, []);

  const markNotificationRead = useCallback((taskId) => {
    setNotifications((current) => {
      const target = current.find(
        (notification) => Number(notification.taskId) === Number(taskId)
      );
      if (target && !target.read) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
      return current.map((notification) =>
        Number(notification.taskId) === Number(taskId)
          ? { ...notification, read: true }
          : notification
      );
    });
  }, []);

  return {
    notifications,
    unreadCount,
    markAllRead,
    markNotificationRead,
  };
}
