import { CurrentUserPayload } from '../shared/application/caller/current-user';
import { IRolePermissions } from '../shared/application/caller/role-permissions';
import { VerifiedAccessTokenPayload } from '../shared/application/ports/jwt-payload.interface';

declare module 'express-serve-static-core' {
  interface Request {
    user?: CurrentUserPayload;
    userPermissions?: IRolePermissions;
    correlationId?: string;
  }
}

declare module 'socket.io' {
  interface Socket {
    user?: VerifiedAccessTokenPayload;
  }
}
