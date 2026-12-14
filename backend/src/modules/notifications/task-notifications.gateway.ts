import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';

const SESSION_COOKIE_NAME = 'redrec_session';

function getSessionCookie(cookieHeader?: string): string {
  if (!cookieHeader) return '';
  for (const cookie of cookieHeader.split(';')) {
    const separator = cookie.indexOf('=');
    if (separator < 0) continue;
    if (cookie.slice(0, separator).trim() === SESSION_COOKIE_NAME) {
      return cookie.slice(separator + 1).trim();
    }
  }
  return '';
}

export interface TaskAssignedPayload {
  taskId: number;
  taskType: 'weekly' | 'single' | 'extra' | 'monthly' | 'redrec';
  title: string;
  month: string;
  assignedAt: string;
  isDone?: boolean;
}

@WebSocketGateway({
  namespace: '/task-notifications',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class TaskNotificationsGateway implements OnGatewayConnection {
  @WebSocketServer()
  server: Server;

  constructor(private readonly authService: AuthService) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = getSessionCookie(client.handshake.headers.cookie);
      const user = await this.authService.getUserFromToken(token);
      if (!user) {
        client.disconnect(true);
        return;
      }
      await client.join(`user:${user.id}`);
    } catch {
      client.disconnect(true);
    }
  }

  emitTaskAssigned(userId: string, payload: TaskAssignedPayload): void {
    this.server?.to(`user:${userId}`).emit('task-assigned', payload);
  }
}
