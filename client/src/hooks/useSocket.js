import { useEffect, useRef, useState, useCallback } from 'react';
import { createSocketConnection } from '../services/socket';

/**
 * Manages the authenticated Socket.IO connection for a given board room.
 * Automatically rejoins on reconnect and routes incoming board events to callbacks.
 */
export function useSocket({ token, roomId, handlers }) {
  const socketRef = useRef(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const [status, setStatus] = useState('connecting');

  useEffect(() => {
    if (!token || !roomId) return undefined;

    setStatus('connecting');
    const socket = createSocketConnection(token);
    socketRef.current = socket;

    socket.on('connect', () => {
      setStatus('connected');
      socket.emit('join-room', { roomId });
    });

    socket.io.on('reconnect_attempt', () => {
      setStatus('reconnecting');
    });

    socket.on('disconnect', () => {
      setStatus('reconnecting');
    });

    socket.on('connect_error', () => {
      setStatus('reconnecting');
    });

    const events = [
      'board-state',
      'draw-stroke',
      'element-added',
      'element-updated',
      'element-deleted',
      'cursor-moved',
      'presence-list',
      'user-joined',
      'user-left',
      'role-updated',
      'room-updated',
      'presentation-state',
      'error-message',
    ];

    events.forEach((eventName) => {
      socket.on(eventName, (payload) => {
        handlersRef.current?.[eventName]?.(payload);
      });
    });

    return () => {
      events.forEach((eventName) => socket.off(eventName));
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, roomId]);

  const emit = useCallback((event, payload) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit(event, payload);
    }
  }, []);

  return { status, emit };
}

