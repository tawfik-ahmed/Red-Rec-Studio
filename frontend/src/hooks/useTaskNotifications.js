import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { queryKeys } from './useAppQueries';

function notificationKey(notification) {
  return `${notification.taskType || 'weekly'}:${notification.taskId}`;
}

export function useTaskNotifications(authUser) {
  const queryClient = useQueryClient();
  const [notifications, setNotifications] = useState([]);
  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  useEffect(() => {
    if (!authUser) {
      setNotifications([]);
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
              read: Boolean(notification.read)
            }))
          ];
          return merged.filter(
            (notification, index) =>
              merged.findIndex((item) =>
                notificationKey(item) === notificationKey(notification)
              ) === index
          );
        });
      })
      .catch((error) => {
        if (active) {
          console.error('Unable to load task notification history:', error);
        }
      });

    const socket = io('/task-notifications', {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true
    });

    const handleTaskAssigned = (payload) => {
      if (!payload?.taskId) return;
      if (payload.month) {
        queryClient
          .invalidateQueries({ queryKey: queryKeys.snapshot(payload.month) })
          .catch((error) =>
            console.error('Unable to refresh tasks after assignment:', error)
          );
      }
      setNotifications((current) => [
        {
          ...payload,
          id: `${payload.taskId}-${payload.assignedAt}`,
          read: false
        },
        ...current.filter(
          (notification) => notificationKey(notification) !== notificationKey(payload)
        )
      ]);
    };

    socket.on('task-assigned', handleTaskAssigned);
    socket.connect();

    return () => {
      active = false;
      socket.off('task-assigned', handleTaskAssigned);
      socket.disconnect();
    };
  }, [authUser?.id]);

  const markAllRead = useCallback(async () => {
    await window.redrecAPI.markAllTaskNotificationsRead();
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, read: true }))
    );
  }, []);

  const markNotificationRead = useCallback(async (notification) => {
    await window.redrecAPI.markTaskNotificationRead(
      notification.taskId,
      notification.taskType || 'weekly'
    );
    setNotifications((current) =>
      current.map((item) =>
        notificationKey(item) === notificationKey(notification)
          ? { ...item, read: true }
          : item
      )
    );
  }, []);

  return {
    notifications,
    unreadCount,
    markAllRead,
    markNotificationRead,
  };
}
