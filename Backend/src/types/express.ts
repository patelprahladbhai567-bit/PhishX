import 'express'
import { Request as ExpressRequest } from 'express'
export { Request, Response, NextFunction, Router } from 'express'

export interface IUserPayload {
  userId: string
  orgId: string
  role: 'ADMIN' | 'USER' | 'SUPER_ADMIN'
}

export interface AuthenticatedRequest extends ExpressRequest {
  user?: IUserPayload
  body: any
  query: any
  params: any
  headers: Record<string, string | string[] | undefined>
}

declare global {
  namespace Express {
    interface Request {
      user?: IUserPayload
      headers: Record<string, string | string[] | undefined>
    }
  }
  var process: NodeJS.Process
}

